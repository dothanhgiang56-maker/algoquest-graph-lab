import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";
import { eq, and, gt, sql } from "drizzle-orm";
import { sessions, users, rateLimits } from "./db/schema.js";
import { config } from "./config.js";
import { HttpError } from "./validation.js";
export const hashPassword = password => argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
export const verifyPassword = (hash, password) => argon2.verify(hash, password);
export const digest = token => createHash("sha256").update(token).digest("hex");
let dummy;
export async function verifyLoginHash(hash, password) {
  dummy ||= hashPassword(randomBytes(32).toString("hex"));
  return verifyPassword(hash || await dummy, password);
}
export function cookieToken(req) {
  const match = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(config.cookieName + "="));
  const token = match?.slice(config.cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
export function setSessionCookie(res, token, expiresAt) {
  res.cookie(config.cookieName, token, { httpOnly: true, secure: config.production, sameSite: "lax", path: "/", expires: expiresAt });
}
export async function createSession(db, userId, req, res) {
  const token = randomBytes(32).toString("hex"), expiresAt = new Date(Date.now() + config.sessionMs);
  const old = cookieToken(req);
  await db.transaction(async tx => {
    if (old) await tx.delete(sessions).where(eq(sessions.tokenHash, digest(old)));
    await tx.insert(sessions).values({ userId, tokenHash: digest(token), expiresAt });
  });
  setSessionCookie(res, token, expiresAt);
}
export async function currentUser(db, req) {
  const token = cookieToken(req);
  if (!token) return null;
  const [row] = await db.select({ user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expiresAt, new Date()))).limit(1);
  return row?.user || null;
}
export async function requireUser(db, req) {
  const user = await currentUser(db, req);
  if (!user) throw new HttpError(401, "Please log in to continue.");
  return user;
}
export const publicIdentity = user => user ? { id: user.id, username: user.username } : null;
export async function rateLimit(db, key, max, windowMs) {
  const [row] = await db.insert(rateLimits).values({
    key: digest(key), attempts: 1, expiresAt: new Date(Date.now() + windowMs),
  }).onConflictDoUpdate({
    target: rateLimits.key, set: {
      attempts: sql`CASE WHEN ${rateLimits.expiresAt} <= now() THEN 1 ELSE ${rateLimits.attempts} + 1 END`,
      expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= now() THEN ${new Date(Date.now() + windowMs).toISOString()}::timestamptz ELSE ${rateLimits.expiresAt} END`,
    },
  }).returning();
  if (row.attempts > max) throw new HttpError(429, "Too many attempts. Please try again later.");
}
