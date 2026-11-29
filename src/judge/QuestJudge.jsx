import React, { useEffect, useRef, useState } from "react";
import { submitCode, waitSubmission } from "../account/api.js";
import { useAccount } from "../account/AccountContext.jsx";
import { suites } from "./suites";
import "./judge.css";

const starter =
  "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Read the input and print your answer.\n}\n";

export default function QuestJudge({ id, attempt, onResult }) {
  const account = useAccount();
  const suite = suites[id];
  const report =
    attempt?.version === suite.version &&
    Array.isArray(attempt.rows) &&
    attempt.rows.length === suite.cases.length
      ? attempt
      : null;
  const draftKey = "algoquest:quest-source:" + (account.user?.id || "guest") + ":" + id;
  const [source, setSource] = useState(() => {
    try {
      return sessionStorage.getItem(draftKey) ?? attempt?.source ?? starter;
    } catch {
      return attempt?.source ?? starter;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, source);
    } catch {}
  }, [draftKey, source]);
  const [status, setStatus] = useState(""),
    [error, setError] = useState("");
  const running = useRef(null);
  useEffect(
    () => () => {
      running.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!account.user || running.current || !attempt?.submissionId || !["Queued", "Running"].includes(attempt.status)) return;
    const controller = new AbortController();
    running.current = controller;
    waitSubmission(attempt.submissionId, controller.signal, setStatus)
      .then(result => { if (!controller.signal.aborted) return onResult(result); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (running.current === controller) { running.current = null; setStatus(""); } });
    return () => controller.abort();
  }, [attempt?.submissionId, account.user?.id]);
  async function submit() {
    if (running.current || !source.trim()) return;
    const controller = new AbortController();
    running.current = controller;
    setError("");
    try {
      const result = await submitCode("/submissions", { questId: id, source }, controller.signal, setStatus, account.refreshProgress);
      if (!controller.signal.aborted) await onResult(result);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (running.current === controller) {
        running.current = null;
        if (!controller.signal.aborted) setStatus("");
      }
    }
  }
  const passed = report?.rows.filter((row) => !row.reason).length ?? 0;
  return (
    <section className="judge">
      <h3>Your solution</h3>
      {!account.user && <p className="account-notice"><a href="#login">Log in</a> to submit and save your progress. You can explore every simulator without an account.</p>}
      <p>{suite.format}</p>
      <p className="judge-limits">
        Pass all {suite.cases.length} tests · 2 s and 64 MiB per test
      </p>
      <label htmlFor="quest-source">C++26 solution</label>
      <textarea
        id="quest-source"
        className="source-editor"
        value={source}
        maxLength={16000}
        readOnly={!!status}
        spellCheck={false}
        onChange={(e) => setSource(e.target.value)}
      />
      <button
        className="primary"
        disabled={!!status || !source.trim() || !account.user}
        onClick={submit}
      >
        Submit solution
      </button>
      <span className="judge-status" role="status">
        {status}
      </span>
      {status && (
        <button
          className="subtle"
          onClick={() => {
            running.current?.abort();
            running.current = null;
            setStatus("");
          }}
        >
          Cancel run
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {report && (
        <div className="judge-summary" aria-live="polite">
          <strong className={passed === suite.cases.length ? "pass" : "fail"}>
            Last submission ·{" "}
            {report.status || (passed === suite.cases.length ? "Accepted" : "Failed")}
          </strong>
          <p>
            {suite.cases.length} tests · {passed} passed ·{" "}
            {suite.cases.length - passed} failed ·{" "}
            {Math.round((100 * passed) / suite.cases.length)}%
          </p>
          {report.compileError && (
            <pre aria-label="Compilation diagnostics">
              {report.compileError}
            </pre>
          )}
        </div>
      )}
      {suite.cases.map(([title, input, expected], i) => {
        const row = report?.rows[i];
        return (
          <details key={title}>
            <summary>
              {title}
              <span className={row ? (row.reason ? "fail" : "pass") : ""}>
                {row ? (row.reason ? "FAIL" : "PASS") : "Not run"}
              </span>
            </summary>
            <dl>
              <dt>Input</dt>
              <dd>
                <pre>{input}</pre>
              </dd>
              <dt>Expected output</dt>
              <dd>
                <pre>{expected}</pre>
              </dd>
              <dt>Actual output</dt>
              <dd>
                <pre>
                  {row
                    ? row.actual === null
                      ? "Unavailable"
                      : row.actual || "(empty)"
                    : "Awaiting submission"}
                </pre>
              </dd>
            </dl>
            {row?.reason && <p className="fail">{row.reason}</p>}
            {row?.stderr && <pre aria-label="Standard error">{row.stderr}</pre>}
          </details>
        );
      })}
    </section>
  );
}
