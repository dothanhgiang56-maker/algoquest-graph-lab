import { fork } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import { suites, compareOutput } from "../../src/judge/suites.js";
export function childRequest(file, message, ms, signal) {
  return new Promise((resolve, reject) => {
    const modulePath = fileURLToPath(new URL(file, import.meta.url));
    const childPath = existsSync(modulePath) ? modulePath : resolvePath(process.cwd(), "server/judge", file);
    const child = fork(childPath, [], {
      execArgv: ["--max-old-space-size=512"], serialization: "advanced",
      env: { PATH: process.env.PATH, LANG: "C.UTF-8" }, stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    let finished = false;
    const finish = (fn, value) => {
      if (finished) return;
      finished = true; clearTimeout(timer); signal?.removeEventListener("abort", abort); child.kill("SIGKILL"); fn(value);
    };
    const timer = setTimeout(() => finish(reject, new Error(file.startsWith("compile") ? "Compilation timed out." : "Time limit exceeded (2 seconds).")), ms);
    const abort = () => finish(reject, new Error("Cancelled"));
    signal?.addEventListener("abort", abort, { once: true });
    child.once("message", result => finish(resolve, result));
    child.once("error", () => finish(reject, new Error("Judge process unavailable.")));
    child.once("exit", () => finish(reject, new Error("Judge process stopped unexpectedly.")));
    if (signal?.aborted) abort(); else child.send(message);
  });
}
export async function evaluateSubmission(submission, signal) {
  const suite = submission.questId ? suites[submission.questId] : null;
  if (submission.questId && !suite) throw new Error("Unknown quest.");
  let compiled;
  try { compiled = await childRequest("compile-child.js", { source: submission.sourceCode, standard: submission.standard }, 120000, signal); }
  catch (error) {
    if (signal?.aborted) throw error;
    if (error.message === "Compilation timed out.") compiled = { compileError: error.message };
    else throw error;
  }
  if (compiled.systemError) throw new Error(compiled.systemError);
  const rows = [];
  for (const [, input, expected] of suite?.cases || [["Practice", submission.stdin || "", null]]) {
    if (signal?.aborted) throw new Error("Cancelled");
    let row = { actual: null, reason: "Compilation failed." };
    if (compiled.bytes) {
      try {
        row = await childRequest("case-child.js", { bytes: compiled.bytes, input }, 2000, signal);
        row.runtimeError = !!row.reason;
        if (expected !== null && !row.reason) row.reason = compareOutput(row.actual, expected);
      } catch (error) {
        if (signal?.aborted) throw error;
        row = { actual: null, reason: error.message, runtimeError: true };
      }
    }
    rows.push(row);
  }
  const status = compiled.compileError ? "Compilation Error"
    : rows.some(r => r.reason?.startsWith("Time limit")) ? "Time Limit Exceeded"
    : rows.some(r => r.runtimeError) ? "Runtime Error"
    : rows.some(r => r.reason) ? "Wrong Answer" : suite ? "Accepted" : "Completed";
  return { status, report: {
    version: suite?.version || 1, source: submission.sourceCode, rows, compileError: compiled.compileError || "", time: new Date().toISOString(),
    ...(suite ? {} : { output: rows[0].actual || "", diagnostics: compiled.compileError || compiled.diagnostics || "",
      failed: !!compiled.compileError, runtimeError: rows[0].runtimeError ? rows[0].reason : "", exitCode: status === "Completed" ? 0 : null }),
  } };
}
