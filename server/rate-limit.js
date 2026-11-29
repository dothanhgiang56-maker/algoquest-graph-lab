import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { rateLimits } from "./db/schema.js";
import { HttpError } from "./validation.js";

export const digest = (value) => createHash("sha256").update(value).digest("hex");

export async function rateLimit(db, key, max, windowMs) {
  const expiresAt = new Date(Date.now() + windowMs);
  const [row] = await db.insert(rateLimits).values({
    key: digest(key), attempts: 1, expiresAt,
  }).onConflictDoUpdate({
    target: rateLimits.key,
    set: {
      attempts: sql`CASE WHEN ${rateLimits.expiresAt} <= now() THEN 1 ELSE ${rateLimits.attempts} + 1 END`,
      expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= now() THEN ${expiresAt.toISOString()}::timestamptz ELSE ${rateLimits.expiresAt} END`,
    },
  }).returning();
  if (row.attempts > max) throw new HttpError(429, "Too many submissions. Please try again later.");
}
