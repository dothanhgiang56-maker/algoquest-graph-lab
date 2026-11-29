import { randomUUID } from "node:crypto";
import { eq, sql, lt } from "drizzle-orm";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { connectDatabase } from "../db/index.js";
import * as s from "../db/schema.js";
import { evaluateSubmission } from "./engine.js";
import { finishSubmission } from "../progress.js";

export async function heartbeat(db) {
  await db.insert(s.workerHealth).values({ id: "judge", seenAt: new Date() })
    .onConflictDoUpdate({ target: s.workerHealth.id, set: { seenAt: new Date() } });
}
export async function processNext(db, signal) {
  const job = await db.transaction(async tx => {
    const [queued] = await tx.select().from(s.submissions).where(eq(s.submissions.status, "Queued"))
      .orderBy(s.submissions.submittedAt).limit(1).for("update", { skipLocked: true });
    if (!queued) return null;
    const [claimed] = await tx.update(s.submissions).set({ status: "Running", startedAt: new Date(), workerToken: randomUUID() })
      .where(eq(s.submissions.id, queued.id)).returning();
    return claimed;
  });
  if (!job) return false;
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal?.addEventListener("abort", stop, { once: true });
  // Cancellation remains effective across API processes and browser disconnections.
  const check = setInterval(async () => {
    try {
      const [row] = await db.select({ status: s.submissions.status, token: s.submissions.workerToken }).from(s.submissions).where(eq(s.submissions.id, job.id));
      if (!row || row.status !== "Running" || row.token !== job.workerToken) controller.abort();
    } catch { controller.abort(); }
  }, 500);
  try {
    const { status, report } = await evaluateSubmission(job, controller.signal);
    await finishSubmission(db, job, status, report);
  } catch {
    await finishSubmission(db, job, "System Error", { message: "The judge was interrupted. Please resubmit; no XP was changed." });
  } finally {
    clearInterval(check); signal?.removeEventListener("abort", stop);
  }
  return true;
}
export async function runWorker(db, signal) {
  let lastCleanup = 0;
  while (!signal.aborted) {
    await heartbeat(db);
    if (Date.now() - lastCleanup > 60000) {
      // A lease outlives the bounded compiler + all test cases. Fencing tokens reject late results.
      await db.execute(sql`UPDATE submissions SET status='Queued', worker_token=NULL, started_at=NULL
        WHERE status='Running' AND started_at < now() - interval '5 minutes'`);
      await db.delete(s.sessions).where(lt(s.sessions.expiresAt, new Date()));
      await db.delete(s.rateLimits).where(lt(s.rateLimits.expiresAt, new Date()));
      lastCleanup = Date.now();
    }
    if (!await processNext(db, signal)) await delay(500, undefined, { signal }).catch(() => {});
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const { db, pool } = connectDatabase();
  const controller = new AbortController();
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => controller.abort());
  const timer = setInterval(() => heartbeat(db).catch(() => console.error("Judge heartbeat unavailable.")), 5000);
  console.log("AlgoQuest isolated WASM judge ready.");
  try { await runWorker(db, controller.signal); }
  finally { clearInterval(timer); await pool.end(); }
}
