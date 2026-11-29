import { useEffect, useRef, useState } from "react";
import { submitCode } from "../account/api.js";
export function useCompiler() {
  const running = useRef(null);
  const [phase, setPhase] = useState(""), [result, setResult] = useState(null);
  useEffect(() => () => running.current?.abort(), []);
  function stop() { running.current?.abort(); running.current = null; setPhase(""); setResult({ stopped: true }); }
  async function compile(source, stdin, standard) {
    if (running.current) return;
    if (!source.trim() || source.length > 16000) { setResult({ failed: true, diagnostics: "Enter a C++ program up to 16,000 characters." }); return; }
    const controller = new AbortController(); running.current = controller; setResult(null);
    try {
      const report = await submitCode("/practice", { source, stdin, standard }, controller.signal, setPhase);
      if (!controller.signal.aborted) setResult(report);
    } catch (error) { if (!controller.signal.aborted) setResult({ failed: true, diagnostics: error.message }); }
    finally { if (running.current === controller) { running.current = null; setPhase(""); } }
  }
  return { phase, result, compile, stop, clear: () => setResult(null) };
}
