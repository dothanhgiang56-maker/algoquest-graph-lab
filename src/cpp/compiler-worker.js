// This classic worker is appended to the library's self-contained browser bundle.
// Only virtual WASI files are visible to the compiler and the compiled program.
let toolchain;
function unpack(base64) {
  return Uint8Array.fromBase64
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
async function initialize(baseUrl, packed) {
  if (packed) {
    // The standalone HTML serves the exact same files from memory.
    self.fetch = async (input) => {
      const url = new URL(
        typeof input === "string" || input instanceof URL ? input : input.url,
      );
      const path = url.href.startsWith(baseUrl)
        ? url.href.slice(baseUrl.length)
        : "";
      if (!Object.hasOwn(packed, path))
        throw new Error("Missing embedded compiler asset: " + path);
      return new Response(unpack(packed[path]));
    };
  }
  const chain = await clangWasmToolchain.createToolchain({ baseUrl });
  const headers =
    "algorithm array bit bitset cmath cstdint cstdio cstdlib deque functional iomanip iostream limits map numeric optional queue ranges set span stack string tuple unordered_map unordered_set utility vector".split(
      " ",
    );
  chain.addFile(
    "algoquest/bits/stdc++.h",
    new TextEncoder().encode(
      "#pragma once\n" + headers.map((h) => "#include <" + h + ">").join("\n"),
    ),
  );
  return chain;
}
self.onmessage = async ({ data }) => {
  try {
    if (!toolchain) toolchain = initialize(data.baseUrl, data.packed);
    const chain = await toolchain;
    self.postMessage({ phase: "Compiling" });
    // Each judge compilation owns this worker. Bound the submitted module's
    // linear memory at link time, including its initial data and future growth.
    if (data.judge) {
      const run = chain.runtime.run.bind(chain.runtime);
      chain.runtime.run = (module, out, ...args) => {
        if (args[0] === "wasm-ld") args.push("--max-memory=67108864");
        return run(module, out, ...args);
      };
    }
    const standard = data.standard === "c++23" ? "c++23" : "c++26";
    const { result, raw, error } = await chain.captureCompilerOutput(() =>
      chain.runtime.compileArtifact(data.source, {
        language: "CPP",
        fileName: "main.cpp",
        compileArgs: [
          ...clangWasmToolchain.CLANG_DRIVER_DEFAULT_ARGS,
          "-Ialgoquest",
          "-std=" + standard,
          "-O0",
          "-pedantic-errors",
        ],
      }),
    );
    const diagnostics = clangWasmToolchain
      .compilerDiagnostics(raw)
      .join("\n")
      .slice(0, 65536);
    if (error) {
      self.postMessage({
        done: true,
        failed: true,
        diagnostics: diagnostics || error.message,
      });
      return;
    }
    if (data.judge) {
      self.postMessage({ done: true, bytes: result.bytes }, [
        result.bytes.buffer,
      ]);
      return;
    }
    self.postMessage({ phase: "Running" });
    let remaining = data.stdin,
      output = "";
    function append(chunk) {
      if (output.length + chunk.length > 65536)
        throw new Error("Output exceeded 64 KiB.");
      output += chunk;
    }
    try {
      const { exitCode } = await chain.execute(result, {
        args: [],
        stdin: () => {
          const input = remaining;
          remaining = "";
          return input || null;
        },
        stdout: append,
        stderr: append,
      });
      self.postMessage({ done: true, exitCode, output, diagnostics });
    } catch (error) {
      self.postMessage({
        done: true,
        runtimeError: error.message,
        output,
        diagnostics,
      });
    }
  } catch (error) {
    toolchain = null;
    self.postMessage({
      done: true,
      failed: true,
      diagnostics: error.message || String(error),
    });
  }
};
