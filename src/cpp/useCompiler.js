import { useEffect, useRef, useState } from "react";

export function launchWorker() {
  const embedded = document.getElementById("compiler-assets");
  if (!embedded) {
    const baseUrl = new URL("./compiler/", document.baseURI).href;
    return { worker: new Worker(new URL("worker.js", baseUrl)), baseUrl };
  }
  const { "worker.js": script, ...packed } = JSON.parse(embedded.textContent);
  const bytes = Uint8Array.from(atob(script), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "text/javascript" }),
  );
  try {
    return {
      worker: new Worker(url),
      baseUrl: "https://algoquest-assets.invalid/",
      packed,
      url,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function useCompiler() {
  const session = useRef(null),
    timer = useRef(null);
  const [phase, setPhase] = useState(""),
    [result, setResult] = useState(null);
  function release() {
    clearTimeout(timer.current);
    session.current?.worker.terminate();
    if (session.current?.url) URL.revokeObjectURL(session.current.url);
    session.current = null;
  }
  useEffect(() => release, []);
  function stop() {
    release();
    setPhase("");
    setResult({ stopped: true });
  }
  function compile(source, stdin, standard) {
    setResult(null);
    if (!source.trim()) {
      setResult({
        failed: true,
        diagnostics: "Enter a C++ program with a main function.",
      });
      return;
    }
    setPhase("Loading compiler");
    try {
      const current = (session.current ??= launchWorker());
      function fail(message) {
        if (session.current !== current) return;
        release();
        setPhase("");
        setResult({ failed: true, diagnostics: message });
      }
      function deadline(ms, message) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => fail(message), ms);
      }
      current.worker.onerror = (event) => {
        event.preventDefault();
        fail(event.message || "The compiler worker stopped.");
      };
      current.worker.onmessage = ({ data }) => {
        if (session.current !== current) return;
        if (data.done) {
          clearTimeout(timer.current);
          setPhase("");
          setResult(data);
        } else {
          setPhase(data.phase);
          if (data.phase === "Running")
            deadline(8000, "Execution stopped after 8 seconds.");
        }
      };
      deadline(120000, "Compilation stopped after 120 seconds.");
      current.worker.postMessage({
        source,
        stdin,
        standard,
        baseUrl: current.baseUrl,
        packed: current.packed,
      });
      // The worker retains its virtual filesystem between compilations.
      delete current.packed;
    } catch (error) {
      release();
      setPhase("");
      setResult({ failed: true, diagnostics: error.message });
    }
  }
  return { phase, result, compile, stop, clear: () => setResult(null) };
}
