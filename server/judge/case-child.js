import { WASI, OpenFile, File, ConsoleStdout, wasi as defs } from "@bjorn3/browser_wasi_shim";
class InputFile extends OpenFile {
  fd_allocate() { return defs.ERRNO_BADF; }
  fd_filestat_set_size() { return defs.ERRNO_BADF; }
}
process.once("message", async ({ bytes, input, simulator }) => {
  let actual = "", stderr = "", used = 0, reason = "";
  const out = new TextDecoder(), err = new TextDecoder();
  const traceDecoder = new TextDecoder();
  let trace = "", traceBytes = 0;
  const sink = (decoder, append) => new ConsoleStdout(bytes => {
    used += bytes.length;
    if (used > 4096) throw new Error("Output limit exceeded (4 KiB).");
    append(decoder.decode(bytes, { stream: true }));
  });
  try {
    const wasi = new WASI(["solution"], [], [
      new InputFile(new File(new TextEncoder().encode(input + "\n"), { readonly: true })),
      sink(out, s => actual += s), sink(err, s => stderr += s),
      // This stream only accepts trace output and has its own independent bound.
      ...(simulator ? [new ConsoleStdout(bytes => {
        traceBytes += bytes.length;
        if (traceBytes > 131072) throw new Error("Simulator trace output limit exceeded (128 KiB).");
        trace += traceDecoder.decode(bytes, { stream: true });
      })] : []),
    ]);
    // No preopened directories, host filesystem, environment variables or sockets.
    const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi.wasiImport });
    const code = wasi.start(instance);
    if (code !== 0) reason = "Program exited with status " + code + ".";
  } catch (error) { reason = String(error.message || "Runtime error.").slice(0, 1000); }
  process.send({ actual: actual + out.decode(), stderr: stderr + err.decode(), reason,
    ...(simulator ? { trace: trace + traceDecoder.decode() } : {}) });
});

