import {
  WASI,
  OpenFile,
  File,
  ConsoleStdout,
  wasi as defs,
} from "@bjorn3/browser_wasi_shim";

class InputFile extends OpenFile {
  fd_allocate() {
    return defs.ERRNO_BADF;
  }
  fd_filestat_set_size() {
    return defs.ERRNO_BADF;
  }
}

self.onmessage = async ({ data }) => {
  let used = 0,
    actual = "",
    stderr = "";
  const stdoutDecoder = new TextDecoder(),
    stderrDecoder = new TextDecoder();
  function sink(decoder, append) {
    return new ConsoleStdout((bytes) => {
      used += bytes.length;
      if (used > 4096) throw new Error("Output limit exceeded (4 KiB).");
      append(decoder.decode(bytes, { stream: true }));
    });
  }
  let reason = "";
  try {
    const stdin = new InputFile(
      new File(new TextEncoder().encode(data.input + "\n"), { readonly: true }),
    );
    const wasi = new WASI(
      ["solution"],
      [],
      [
        stdin,
        sink(stdoutDecoder, (s) => {
          actual += s;
        }),
        sink(stderrDecoder, (s) => {
          stderr += s;
        }),
      ],
    );
    const instance = await WebAssembly.instantiate(data.module, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    const exit = wasi.start(instance);
    if (exit !== 0) reason = "Program exited with status " + exit + ".";
  } catch (error) {
    reason = error.message || "Runtime error.";
  }
  self.postMessage({
    actual: actual + stdoutDecoder.decode(),
    stderr: stderr + stderrDecoder.decode(),
    reason,
  });
};
