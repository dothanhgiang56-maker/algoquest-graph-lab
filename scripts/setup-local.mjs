import { existsSync, writeFileSync, chmodSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env")) console.log(".env already exists; preserved.");
else {
  const password = randomBytes(24).toString("hex");
  const url = "postgresql://algoquest:" + password + "@127.0.0.1:54329/algoquest_local";
  writeFileSync(".env", ["POSTGRES_USER=algoquest", "POSTGRES_PASSWORD=" + password, "POSTGRES_DB=algoquest_local", "POSTGRES_PORT=54329",
    "DATABASE_URL=" + url, "DIRECT_DATABASE_URL=" + url, "APP_ORIGIN=http://127.0.0.1:5173", "API_PORT=3001", "NODE_ENV=development", ""].join("\n"), { mode: 0o600 });
  chmodSync(".env", 0o600);
  console.log("Created private .env with a random local database password.");
}

