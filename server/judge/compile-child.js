import { readFile } from "node:fs/promises";
import { createToolchain, CLANG_DRIVER_DEFAULT_ARGS, compilerDiagnostics } from "@live-codes/clang-wasm/toolchain";
process.once("message", async ({ source, standard, simulator }) => {
  try {
    const chain = await createToolchain();
    const headers = "algorithm array bit bitset cmath cstdint cstdio cstdlib deque functional iomanip iostream limits map numeric optional queue ranges set span stack string tuple unordered_map unordered_set utility vector".split(" ");
    chain.addFile("algoquest/bits/stdc++.h", new TextEncoder().encode("#pragma once\n" + headers.map(h => "#include <" + h + ">").join("\n")));
    if (simulator) chain.addFile("algoquest/algoquest_simulator.hpp",
      await readFile(new URL("algoquest_simulator.hpp", import.meta.url)));
    const run = chain.runtime.run.bind(chain.runtime);
    chain.runtime.run = (module, out, ...args) => {
      if (args[0] === "wasm-ld") args.push("--max-memory=67108864");
      return run(module, out, ...args);
    };
    const { result, raw, error } = await chain.captureCompilerOutput(() => chain.runtime.compileArtifact(source, {
      language: "CPP", fileName: "main.cpp",
      compileArgs: [...CLANG_DRIVER_DEFAULT_ARGS, "-Ialgoquest", "-std=" + (standard === "c++23" ? "c++23" : "c++26"), "-O0", "-pedantic-errors"],
    }));
    const diagnostics = compilerDiagnostics(raw).join("\n").slice(0, 8000);
    process.send(error ? { compileError: diagnostics || error.message } : { bytes: result.bytes, diagnostics });
  } catch { process.send({ systemError: "The compiler could not start." }); }
});

