import CaseWorker from "./case-worker.js?worker&inline";
import { launchWorker } from "../cpp/useCompiler";
import { suites, compareOutput } from "./suites";

// Termination also interrupts a tight loop inside WebAssembly.
function request(worker, message, ms, timeoutMessage, signal) {
  return new Promise((resolve, reject) => {
    function finish(callback, value) {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
      callback(value);
    }
    const abort = () =>
      finish(reject, new DOMException("Cancelled", "AbortError"));
    const timer = setTimeout(
      () => finish(reject, new Error(timeoutMessage)),
      ms,
    );
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }
    worker.onerror = (e) => {
      e.preventDefault();
      finish(reject, new Error(e.message || "Worker stopped."));
    };
    worker.onmessage = ({ data }) => {
      if (!data.phase) finish(resolve, data);
    };
    try {
      worker.postMessage(message);
    } catch (error) {
      finish(reject, error);
    }
  });
}

export async function judge(id, source, signal, onProgress) {
  const suite = suites[id],
    rows = [];
  onProgress("Compiling C++26…");
  const { worker, baseUrl, packed, url } = launchWorker();
  let module,
    compileError = "";
  try {
    const result = await request(
      worker,
      { baseUrl, packed, source, standard: "c++26", judge: true },
      120000,
      "Compilation timed out.",
      signal,
    );
    if (result.failed) throw new Error(result.diagnostics);
    module = await WebAssembly.compile(result.bytes);
  } catch (error) {
    if (signal.aborted) throw error;
    compileError = error.message.slice(0, 8000);
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
  for (const [index, [, input, expected]] of suite.cases.entries()) {
    signal.throwIfAborted();
    let row = { actual: null, reason: "Compilation failed." };
    if (module) {
      onProgress(`Running test ${index + 1} of ${suite.cases.length}…`);
      try {
        row = await request(
          new CaseWorker(),
          { module, input },
          2000,
          "Time limit exceeded (2 seconds).",
          signal,
        );
        row.reason ||= compareOutput(row.actual, expected);
      } catch (error) {
        if (signal.aborted) throw error;
        row = { actual: null, reason: error.message };
      }
    }
    rows.push(row);
  }
  return {
    version: suite.version,
    source,
    rows,
    compileError,
    time: new Date().toISOString(),
  };
}
