import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { connectDatabase } from "./index.js";
import * as s from "./schema.js";
import { seedCatalog, challenges } from "../catalog.js";
import { hashPassword } from "../auth.js";
import { awardCompletion } from "../progress.js";
import { suites } from "../../src/judge/suites.js";
export const DEMO_PASSWORD = "AlgoQuest-Demo!2026";
export async function seedDemo(db) {
  await seedCatalog(db);
  const demos = [["demo_user", 3], ["algorithm_master", 12], ["beginner_01", 1]];
  for (const [username, count] of demos) {
    await db.transaction(async tx => {
      const [created] = await tx.insert(s.users).values({
        username, email: username + "@example.test", phoneNumber: "+12025550100",
        dateOfBirth: "2000-01-15", passwordHash: await hashPassword(DEMO_PASSWORD),
      }).onConflictDoNothing().returning();
      // Idempotent and does not overwrite an existing person's credentials or progress.
      if (!created) return;
      await tx.insert(s.userProgress).values({ userId: created.id });
      const order = [...challenges.filter(q => ["binary-find", "dfs-traversal", "bfs-traversal", "dijkstra-distance"].includes(q.id)),
        ...challenges.filter(q => !["binary-find", "dfs-traversal", "bfs-traversal", "dijkstra-distance"].includes(q.id))];
      for (const q of order.slice(0, count)) {
        const [sub] = await tx.insert(s.submissions).values({ userId: created.id, questId: q.id,
          sourceCode: "// Demo history fixture: no submitted solution.", status: "Accepted", idempotencyKey: randomUUID(),
          finishedAt: new Date(), report: { seeded: true, version: suites[q.id].version, rows: suites[q.id].cases.map(c => ({ actual: c[2], reason: "" })) },
        }).returning();
        await awardCompletion(tx, sub);
      }
      for (let i = 0; i < count % 4 + 1; i++) await tx.insert(s.submissions).values({
        userId: created.id, questId: "binary-find", sourceCode: "// Demo wrong-answer fixture.",
        status: "Wrong Answer", idempotencyKey: randomUUID(), finishedAt: new Date(), report: { seeded: true },
      });
    });
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  const demo = process.argv.includes("--demo");
  if (demo && (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "[::1]", "postgres"].includes(new URL(url).hostname)))
    throw new Error("Demo seeding is allowed only on a local development database.");
  const { db, pool } = connectDatabase(url);
  try {
    if (demo) await seedDemo(db); else await seedCatalog(db);
    console.log(demo ? "Local demo users and catalog seeded." : "Quest and achievement catalog seeded (no users).");
  } finally { await pool.end(); }
}
