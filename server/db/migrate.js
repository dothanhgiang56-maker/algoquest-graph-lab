import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { connectDatabase } from "./index.js";
const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!url) throw new Error("Set DIRECT_DATABASE_URL or DATABASE_URL.");
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1", "[::1]", "postgres"].includes(host) && process.env.RUN_PRODUCTION_MIGRATIONS !== "approved")
  throw new Error("Remote migrations require an explicit RUN_PRODUCTION_MIGRATIONS=approved.");
const { db, pool } = connectDatabase(url);
try {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("./migrations", import.meta.url)) });
  console.log("PostgreSQL migrations applied.");
} finally { await pool.end(); }

