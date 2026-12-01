import { traceSource } from "./run.js";

export function traceInWorker(source, stdin, language) {
  return new Promise((resolve, reject) => {
    let worker;
    const offlineFallback = () => setTimeout(() => {
      try { resolve(traceSource(source, stdin, language)); }
      catch (error) { reject(error); }
    }, 0);
    try {
      worker = new Worker(new URL("./trace-worker.js", import.meta.url), { type: "module" });
    } catch {
      offlineFallback();
      return;
    }
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error("Simulation took too long. Try a smaller input or check the loop condition."));
    }, 5000);
    const finish = (callback, value) => {
      clearTimeout(timer);
      worker.terminate();
      callback(value);
    };
    worker.onmessage = ({ data }) => {
      if (data.ok) finish(resolve, data.program);
      else {
        const error = new Error(data.error.message);
        error.line = data.error.line;
        finish(reject, error);
      }
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      offlineFallback();
    };
    worker.postMessage({ source, stdin, language });
  });
}
