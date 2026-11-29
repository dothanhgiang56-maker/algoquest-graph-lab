const keyStorage = "algoquest:browser-key:v1";
let browserKeyPromise;

function readBrowserKey() {
  let saved;
  try { saved = localStorage.getItem(keyStorage); } catch {}
  if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  try { localStorage.setItem(keyStorage, key); } catch {}
  return key;
}

function browserKey() {
  browserKeyPromise ||= navigator.locks
    ? navigator.locks.request(keyStorage, readBrowserKey)
    : Promise.resolve(readBrowserKey());
  return browserKeyPromise;
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const response = await fetch("/api" + path, {
    method, credentials: "omit", signal,
    headers: {
      "X-AlgoQuest-Browser": await browserKey(),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let value;
  try { value = await response.json(); }
  catch { throw new Error("The judge server is unavailable. Please start the local application server."); }
  if (!response.ok) {
    const error = new Error(value.error || "The request failed.");
    error.status = response.status;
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
        return { ...result.report, source: result.source, submissionId: result.id, status: result.status, submittedAt: result.submittedAt };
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
export async function submitCode(path, body, signal, onProgress) {
  onProgress("Sending your solution…");
  // Let the short enqueue request finish so an interrupted caller can still cancel the resulting job.
  const result = await api(path, { method: "POST", body: { ...body, requestId: crypto.randomUUID() } });
  return waitSubmission(result.id, signal, onProgress);
}

