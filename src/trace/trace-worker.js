import { traceSource } from "./run.js";

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ ok: true, program: traceSource(data.source, data.stdin, data.language) });
  } catch (error) {
    self.postMessage({
      ok: false,
      error: {
        message: error instanceof RangeError
          ? "Program nesting is too deep. Simplify the expression or block."
          : error.message,
        line: error.line || null,
      },
    });
  }
};
