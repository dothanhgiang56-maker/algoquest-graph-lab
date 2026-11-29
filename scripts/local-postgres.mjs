import { existsSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
const bin = process.env.PG_BIN || (existsSync("/opt/homebrew/opt/postgresql@17/bin") ? "/opt/homebrew/opt/postgresql@17/bin" : "");
const command = (name, args, quiet = false) => {
  const result = spawnSync(bin ? join(bin, name) : name, args, { stdio: quiet ? "ignore" : "inherit" });
  if (result.error || result.status !== 0) throw new Error(name + " failed. Install PostgreSQL 17 or use Docker Compose.");
};
const data = resolve(".local/postgres"), root = resolve(".local");
mkdirSync(root, { recursive: true, mode: 0o700 });
if (process.argv.includes("stop")) { command("pg_ctl", ["-D", data, "-m", "fast", "stop"]); process.exit(0); }
if (!process.env.POSTGRES_PASSWORD || process.env.NODE_ENV === "production") throw new Error("Run npm run setup:local first. Local development only.");
if (!existsSync(join(data, "PG_VERSION"))) {
  const pwfile = join(root, "init-password");
  writeFileSync(pwfile, process.env.POSTGRES_PASSWORD, { mode: 0o600 });
  try { command("initdb", ["-D", data, "-U", process.env.POSTGRES_USER, "--encoding=UTF8", "--locale=C", "--auth=scram-sha-256", "--pwfile=" + pwfile]); }
  finally { unlinkSync(pwfile); }
}
const status = spawnSync(bin ? join(bin, "pg_ctl") : "pg_ctl", ["-D", data, "status"], { stdio: "ignore" });
if (status.status !== 0) command("pg_ctl", ["-D", data, "-l", join(root, "postgres.log"), "-o",
  "-h 127.0.0.1 -p " + Number(process.env.POSTGRES_PORT || 54329) + " -k /tmp", "start"]);
const url = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw new Error("Local database URLs only.");
const name = url.pathname.slice(1);
if (!/^algoquest_[a-z0-9_]+$/.test(name)) throw new Error("Use an algoquest_ database name.");
url.pathname = "/postgres";
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  if (!(await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [name])).rowCount)
    await client.query('CREATE DATABASE "' + name + '"');
  console.log("Local PostgreSQL ready on port " + process.env.POSTGRES_PORT);
} finally { await client.end(); }

