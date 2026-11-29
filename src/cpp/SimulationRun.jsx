import React, { useEffect, useRef, useState } from "react";
import { submitCode } from "../account/api.js";

export function useSimulationRun() {
  const request = useRef(null);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);

  useEffect(() => () => request.current?.abort(), []);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setPhase("");
    setError("");
    setReport(null);
  }

  async function run(source, stdin, decode, onFrames) {
    if (request.current) return;
    if (!source.trim() || source.length > 16000) {
      setError("Enter a C++ program up to 16,000 characters.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setError("");
    setReport(null);
    try {
      const result = await submitCode("/practice", { source, stdin, standard: "c++26" }, signal, (status) => {
        if (!signal.aborted) setPhase(status.startsWith("Compiling") ? "Compiling and running C++…" : status);
      });
      if (signal.aborted) return;
      setReport(result);
      if (result.failed) throw new Error("C++ compilation failed. See the compiler diagnostics below.");
      if (result.runtimeError) throw new Error(result.runtimeError);
      onFrames(decode(result.rows?.[0]?.trace), result);
    } catch (failure) {
      if (!signal.aborted) setError(failure.message);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPhase("");
      }
    }
  }

  function showResult(result) {
    setError("");
    setReport(result);
  }

  return { run, cancel, showResult, phase, error, report };
}

export function SimulationOutput({ execution }) {
  const { error, report } = execution;
  const stderr = report?.rows?.[0]?.stderr;
  return (
    <>
      {error && <p className="trace-error" role="alert">{error}</p>}
      {(report?.output || report?.diagnostics || stderr) && (
        <details className="compiler-result" open={!!error}>
          <summary>C++ program output and diagnostics</summary>
          {report.output && <pre aria-label="Compiled program output">{report.output}</pre>}
          {stderr && <pre aria-label="Compiled program standard error">{stderr}</pre>}
          {report.diagnostics && <pre aria-label="Compiler diagnostics">{report.diagnostics}</pre>}
        </details>
      )}
    </>
  );
}
