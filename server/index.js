import { connectDatabase } from "./db/index.js";
import { validateConfig, config } from "./config.js";
import { createApp } from "./app.js";
validateConfig();
const { db, pool } = connectDatabase();
const server = createApp(db).listen(config.port, "127.0.0.1", () => console.log("AlgoQuest API listening on http://127.0.0.1:" + config.port));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(() => pool.end().then(() => process.exit(0))));

