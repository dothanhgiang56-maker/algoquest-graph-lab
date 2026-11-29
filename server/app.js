import express from "express";
import { eq, and, sql, lt, inArray } from "drizzle-orm";
import * as s from "./db/schema.js";
import { config } from "./config.js";
import { isApplicationRequest } from "./request-origin.js";
import { hashPassword, verifyPassword, verifyLoginHash, publicIdentity, createSession, currentUser, requireUser, cookieToken, digest, setSessionCookie, rateLimit } from "./auth.js";
import { HttpError, accountFields, onlyFields, uuid } from "./validation.js";
import { getProgress, getProfile, redeem } from "./progress.js";
import { suites } from "../src/judge/suites.js";
import { runInlineSubmission } from "./judge/inline.js";

export function createApp(db, { judgeMode = config.judgeMode } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (!isApplicationRequest(req.headers, config))
        return res.status(403).json({ error: config.production
          ? "This request must come from the application."
          : "This page address is not allowed. Open " + config.origin + " and try again." });
      if (!req.is("application/json")) return res.status(415).json({ error: "Use application/json." });
    }
    next();
  });
  app.use(express.json({ limit: "96kb" }));
  // Trust Vercel's platform-provided IP only on Vercel. Ignore arbitrary X-Forwarded-For elsewhere.
  const clientIP = req => process.env.VERCEL ? String(req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim() : req.socket.remoteAddress;
  app.get("/api/health", async (_req, res) => {
    await db.execute(sql`SELECT 1`);
    let judgeReady = judgeMode === "inline";
    if (!judgeReady) {
      const [worker] = await db.select().from(s.workerHealth).where(eq(s.workerHealth.id, "judge"));
      judgeReady = !!worker && Date.now() - worker.seenAt.getTime() < 30000;
    }
    res.json({ ok: true, judgeReady, judgeMode });
  });
  app.get("/api/auth/me", async (req, res) => res.json({ user: publicIdentity(await currentUser(db, req)) }));
  app.post("/api/auth/register", async (req, res) => {
    await rateLimit(db, "register:" + clientIP(req), 10, 3600000);
    onlyFields(req.body, ["username", "password", "confirmPassword", "day", "month", "year", "phoneNumber", "email"]);
    const fields = accountFields(req.body, true);
    const passwordHash = await hashPassword(req.body.password);
    const user = await db.transaction(async tx => {
      const [u] = await tx.insert(s.users).values({ ...fields, passwordHash }).returning();
      await tx.insert(s.userProgress).values({ userId: u.id });
      return u;
    });
    await createSession(db, user.id, req, res);
    res.status(201).json({ user: publicIdentity(user) });
  });
  app.post("/api/auth/login", async (req, res) => {
    await rateLimit(db, "login-ip:" + clientIP(req), 40, 900000);
    onlyFields(req.body, ["username", "password"]);
    const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
    if (!/^[a-z0-9_]{3,24}$/.test(username) || typeof req.body.password !== "string" || req.body.password.length > 128)
      throw new HttpError(401, "Incorrect username or password.");
    await rateLimit(db, "login-user:" + username, 10, 900000);
    const [user] = await db.select().from(s.users).where(eq(s.users.username, username)).limit(1);
    const valid = await verifyLoginHash(user?.passwordHash, req.body.password);
    if (!user || !valid) throw new HttpError(401, "Incorrect username or password.");
    await createSession(db, user.id, req, res);
    res.json({ user: publicIdentity(user) });
  });
  app.post("/api/auth/logout", async (req, res) => {
    onlyFields(req.body, []);
    const token = cookieToken(req);
    if (token) await db.delete(s.sessions).where(eq(s.sessions.tokenHash, digest(token)));
    setSessionCookie(res, "", new Date(0));
    res.json({ ok: true });
  });
  app.get("/api/progress", async (req, res) => res.json(await getProgress(db, (await requireUser(db, req)).id)));
  app.get("/api/profile", async (req, res) => res.json(await getProfile(db, await requireUser(db, req), true)));
  app.patch("/api/profile", async (req, res) => {
    const user = await requireUser(db, req);
    await rateLimit(db, "profile:" + user.id, 10, 900000);
    onlyFields(req.body, ["email", "phoneNumber", "day", "month", "year", "publicProfile", "currentPassword"]);
    const fields = accountFields(req.body);
    if (typeof req.body.publicProfile !== "boolean") throw new HttpError(400, "Choose a profile privacy setting.");
    if (typeof req.body.currentPassword !== "string" || req.body.currentPassword.length > 128 || !await verifyPassword(user.passwordHash, req.body.currentPassword))
      throw new HttpError(400, "Your current password is incorrect.");
    const [updated] = await db.update(s.users).set({ ...fields, publicProfile: req.body.publicProfile, updatedAt: new Date() }).where(eq(s.users.id, user.id)).returning();
    res.json(await getProfile(db, updated, true));
  });
  app.get("/api/profiles/:username", async (req, res) => {
    const [user] = await db.select().from(s.users).where(and(eq(s.users.username, req.params.username.toLowerCase()), eq(s.users.publicProfile, true))).limit(1);
    if (!user) throw new HttpError(404, "This public profile is unavailable.");
    res.json(await getProfile(db, user, false));
  });
  async function enqueue(req, res, practice) {
    const user = await requireUser(db, req);
    onlyFields(req.body, practice ? ["source", "stdin", "standard", "requestId"] : ["questId", "source", "requestId"]);
    const { source, requestId } = req.body;
    if (typeof source !== "string" || !source.trim() || source.length > 16000 || !uuid(requestId))
      throw new HttpError(400, "Enter a C++ solution up to 16,000 characters and a valid request ID.");
    const questId = practice ? null : req.body.questId;
    if (!practice && (!Object.hasOwn(suites, questId) || typeof questId !== "string")) throw new HttpError(404, "Quest not found.");
    if (!practice) {
      const [catalogQuest] = await db.select({ id: s.quests.id }).from(s.quests).where(eq(s.quests.id, questId)).limit(1);
      if (!catalogQuest) throw new HttpError(503, "The quest catalog is not initialized. Please contact the site owner.");
    }
    if (practice && (typeof req.body.stdin !== "string" || req.body.stdin.length > 8000 || !["c++23", "c++26"].includes(req.body.standard)))
      throw new HttpError(400, "Check the input and C++ standard.");
    const [existing] = await db.select().from(s.submissions).where(and(eq(s.submissions.userId, user.id), eq(s.submissions.idempotencyKey, requestId)));
    if (existing) {
      if (existing.sourceCode !== source || existing.questId !== questId || (practice && (existing.stdin !== req.body.stdin || existing.standard !== req.body.standard)))
        throw new HttpError(409, "This request ID belongs to a different submission.");
      const result = judgeMode === "inline" && existing.status === "Queued"
        ? await runInlineSubmission(db, existing) : existing;
      return res.json({ id: result.id, status: result.status });
    }
    if (judgeMode === "worker") {
      const [worker] = await db.select().from(s.workerHealth).where(eq(s.workerHealth.id, "judge"));
      if (!worker || Date.now() - worker.seenAt.getTime() > 30000) throw new HttpError(503, "The judge is offline. Your draft is safe; please try again when it is available.");
    }
    await rateLimit(db, "submit:" + user.id, 20, 600000);
    const row = await db.transaction(async tx => {
      await tx.select().from(s.userProgress).where(eq(s.userProgress.userId, user.id)).for("update");
      const [count] = await tx.select({ n: sql`count(*)::int` }).from(s.submissions).where(and(eq(s.submissions.userId, user.id), inArray(s.submissions.status, ["Queued", "Running"])));
      if (count.n >= 3) throw new HttpError(429, "Wait for your current submissions to finish.");
      const [created] = await tx.insert(s.submissions).values({
        userId: user.id, questId, sourceCode: source, idempotencyKey: requestId,
        ...(practice ? { stdin: req.body.stdin, standard: req.body.standard } : {}),
      }).onConflictDoNothing().returning();
      const selected = created || (await tx.select().from(s.submissions).where(and(eq(s.submissions.userId, user.id), eq(s.submissions.idempotencyKey, requestId))))[0];
      if (selected.sourceCode !== source || selected.questId !== questId || (practice && (selected.stdin !== req.body.stdin || selected.standard !== req.body.standard)))
        throw new HttpError(409, "This request ID belongs to a different submission.");
      return selected;
    });
    const result = judgeMode === "inline" ? await runInlineSubmission(db, row) : row;
    res.status(judgeMode === "inline" ? 200 : 202).json({ id: result.id, status: result.status });
  }
  app.post("/api/submissions", (req, res) => enqueue(req, res, false));
  app.post("/api/practice", (req, res) => enqueue(req, res, true));
  app.get("/api/submissions/:id", async (req, res) => {
    const user = await requireUser(db, req);
    if (!uuid(req.params.id)) throw new HttpError(404, "Submission not found.");
    const [row] = await db.select().from(s.submissions).where(and(eq(s.submissions.id, req.params.id), eq(s.submissions.userId, user.id)));
    if (!row) throw new HttpError(404, "Submission not found.");
    res.json({ id: row.id, questId: row.questId, source: row.sourceCode, status: row.status, report: row.report, submittedAt: row.submittedAt });
  });
  app.post("/api/submissions/:id/cancel", async (req, res) => {
    const user = await requireUser(db, req);
    onlyFields(req.body, []);
    if (!uuid(req.params.id)) throw new HttpError(404, "Submission not found.");
    await db.update(s.submissions).set({ status: "Cancelled", workerToken: null, finishedAt: new Date() })
      .where(and(eq(s.submissions.id, req.params.id), eq(s.submissions.userId, user.id), inArray(s.submissions.status, ["Queued", "Running"])));
    res.json({ ok: true });
  });
  app.post("/api/rewards/redeem", async (req, res) => {
    const user = await requireUser(db, req);
    onlyFields(req.body, ["itemId"]);
    if (typeof req.body.itemId !== "string") throw new HttpError(400, "Choose a collectible.");
    await redeem(db, user.id, req.body.itemId);
    res.json(await getProgress(db, user.id));
  });
  app.use((_req, res) => res.status(404).json({ error: "API route not found." }));
  app.use((error, _req, res, _next) => {
    const code = error.code || error.cause?.code;
    if (code === "23505") return res.status(409).json({ error: "That username or email is already in use." });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message, fields: error.fields });
    // Do not log bodies, SQL parameters, PII, cookies or connection URLs.
    console.error("API request failed.", code || error.name);
    res.status(500).json({ error: "The request could not be completed. Please try again." });
  });
  return app;
}
