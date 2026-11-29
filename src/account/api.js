export async function api(path, { method = "GET", body, signal } = {}) {
  const response = await fetch("/api" + path, {
    method, credentials: "same-origin", signal,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let value;
  try { value = await response.json(); }
  catch { throw new Error("The account server is unavailable. Please start the local application server."); }
  if (!response.ok) {
    const error = new Error(value.error || "The request failed.");
    error.status = response.status; error.fields = value.fields || {};
    if (response.status === 401) window.dispatchEvent(new Event("algoquest:session-expired"));
    throw error;
  }
  return value;
}
export async function waitSubmission(id, signal, onProgress = () => {}) {
  try {
    while (true) {
      signal?.throwIfAborted();
      const result = await api("/submissions/" + id, { signal });
      onProgress(result.status === "Queued" ? "Waiting for the judge…" : "Compiling and running tests…");
      if (!["Queued", "Running"].includes(result.status)) {
        if (result.status === "System Error" || result.status === "Cancelled")
          throw new Error(result.report?.message || "Submission cancelled.");
        return { ...result.report, source: result.source, submissionId: result.id, status: result.status };
      }
      await new Promise((resolve, reject) => {
        const finish = () => { signal?.removeEventListener("abort", abort); resolve(); };
        const timer = setTimeout(finish, 700);
        const abort = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); reject(new DOMException("Cancelled", "AbortError")); };
        signal?.addEventListener("abort", abort, { once: true });
      });
    }
  } catch (error) {
    if (signal?.aborted) api("/submissions/" + id + "/cancel", { method: "POST", body: {} }).catch(() => {});
    throw error;
  }
}
export async function submitCode(path, body, signal, onProgress, onQueued) {
  onProgress("Sending your solution…");
  // Let the short enqueue request finish so an interrupted caller can still cancel the resulting job.
  const result = await api(path, { method: "POST", body: { ...body, requestId: crypto.randomUUID() } });
  await onQueued?.();
  return waitSubmission(result.id, signal, onProgress);
}
