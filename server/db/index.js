import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";
import { config } from "../config.js";
export function connectDatabase(url = config.databaseUrl) {
  if (!url) throw new Error("DATABASE_URL is required.");
  const pool = new pg.Pool({
    connectionString: url, max: Number(process.env.DB_POOL_MAX || 3),
    idleTimeoutMillis: 10000, connectionTimeoutMillis: 5000,
    statement_timeout: 15000, application_name: "algoquest",
  });
  pool.on("error", () => console.error("Database connection interrupted."));
  return { db: drizzle(pool, { schema }), pool };
}

