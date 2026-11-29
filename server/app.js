import express from "express";
import { eq, and, sql, inArray } from "drizzle-orm";
import * as s from "./db/schema.js";
import { config } from "./config.js";
import { digest, rateLimit } from "./rate-limit.js";
import { HttpError, onlyFields, uuid } from "./validation.js";
import { getSubmissionHistory } from "./progress.js";
import { suites } from "../src/judge/suites.js";

const active = ["Queued", "Running"];

function browserKey(req) {
  const key = req.get("X-AlgoQuest-Browser");
  if (!key || !/^[a-f0-9]{64}$/.test(key))
    throw new HttpError(400, "The browser could not identify its submissions. Reload and try again.");
  return digest(key);
}

export function createApp(db) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (req.headers.origin !== config.origin || req.headers["sec-fetch-site"] === "cross-site")
        return res.status(403).json({ error: "This request must come from the application." });
      if (!req.is("application/json")) return res.status(415).json({ error: "Use application/json." });
    }
    next();
  });
  app.use(express.json({ limit: "96kb" }));
  // Trust Vercel's platform-provided IP only on Vercel.
  const clientIP = req => process.env.VERCEL
    ? String(req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim()
    : req.socket.remoteAddress;
  app.get("/api/health", async (_req, res) => {
    await db.execute(sql`SELECT 1`);
    const [worker] = await db.select().from(s.workerHealth).where(eq(s.workerHealth.id, "judge"));
    res.json({ ok: true, judgeReady: !!worker && Date.now() - worker.seenAt.getTime() < 30000 });
  });

  async function enqueue(req, res, practice) {
    const owner = browserKey(req);
    onlyFields(req.body, practice ? ["source", "stdin", "standard", "requestId"] : ["questId", "source", "requestId"]);
    const { source, requestId, stdin, standard } = req.body;
    if (typeof source !== "string" || !source.trim() || source.length > 16000 || !uuid(requestId))
      throw new HttpError(400, "Enter a C++ solution up to 16,000 characters and a valid request ID.");
    const questId = practice ? null : req.body.questId;
    if (!practice && (typeof questId !== "string" || !Object.hasOwn(suites, questId))) throw new HttpError(404, "Quest not found.");
    if (practice && (typeof stdin !== "string" || stdin.length > 8000 || !["c++23", "c++26"].includes(standard)))
      throw new HttpError(400, "Check the input and C++ standard.");

    const result = await db.transaction(async tx => {
      // Serialize retries and the pending-job limit across API processes for this browser.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${owner}, 0))`);
      const [existing] = await tx.select().from(s.submissions).where(and(eq(s.submissions.browserKey, owner), eq(s.submissions.idempotencyKey, requestId)));
      if (existing) {
        if (existing.sourceCode !== source || existing.questId !== questId || (practice && (existing.stdin !== stdin || existing.standard !== standard)))
          throw new HttpError(409, "This request ID belongs to a different submission.");
        return { row: existing, created: false };
      }
      const [worker] = await tx.select().from(s.workerHealth).where(eq(s.workerHealth.id, "judge"));
      if (!worker || Date.now() - worker.seenAt.getTime() > 30000) throw new HttpError(503, "The judge is offline. Your draft is safe; please try again when it is available.");
      const [count] = await tx.select({ n: sql`count(*)::int` }).from(s.submissions)
        .where(and(eq(s.submissions.browserKey, owner), inArray(s.submissions.status, active)));
      if (count.n >= 3) throw new HttpError(429, "Wait for your current submissions to finish.");
      await rateLimit(tx, "submit-ip:" + clientIP(req), 60, 600000);
      await rateLimit(tx, "submit-browser:" + owner, 20, 600000);
      const [row] = await tx.insert(s.submissions).values({
        browserKey: owner, questId, sourceCode: source, idempotencyKey: requestId,
        ...(practice ? { stdin, standard } : {}),
      }).returning();
      return { row, created: true };
    });
    res.status(result.created ? 202 : 200).json({ id: result.row.id, status: result.row.status });
  }

  app.post("/api/submissions", (req, res) => enqueue(req, res, false));
  app.post("/api/practice", (req, res) => enqueue(req, res, true));
  app.get("/api/submission-history", async (req, res) => res.json(await getSubmissionHistory(db, browserKey(req))));
  app.get("/api/submissions/:id", async (req, res) => {
    const owner = browserKey(req);
    if (!uuid(req.params.id)) throw new HttpError(404, "Submission not found.");
    const [row] = await db.select().from(s.submissions).where(and(eq(s.submissions.id, req.params.id), eq(s.submissions.browserKey, owner)));
    if (!row) throw new HttpError(404, "Submission not found.");
    res.json({ id: row.id, questId: row.questId, source: row.sourceCode, status: row.status, report: row.report, submittedAt: row.submittedAt });
  });
  app.post("/api/submissions/:id/cancel", async (req, res) => {
    const owner = browserKey(req);
    onlyFields(req.body, []);
    if (!uuid(req.params.id)) throw new HttpError(404, "Submission not found.");
    await db.update(s.submissions).set({ status: "Cancelled", workerToken: null, finishedAt: new Date() })
      .where(and(eq(s.submissions.id, req.params.id), eq(s.submissions.browserKey, owner), inArray(s.submissions.status, active)));
    res.json({ ok: true });
  });
  app.use((_req, res) => res.status(404).json({ error: "API route not found." }));
  app.use((error, _req, res, _next) => {
    const code = error.code || error.cause?.code;
    if (error.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    // Keep submitted programs and browser keys out of server logs.
    console.error("API request failed.", code || error.name);
    res.status(500).json({ error: "The request could not be completed. Please try again." });
  });
  return app;
}

