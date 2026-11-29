import { connectDatabase } from "../server/db/index.js";
import { validateConfig } from "../server/config.js";
import { createApp } from "../server/app.js";
import { attachDatabasePool } from "@vercel/functions";
validateConfig();
const { db, pool } = connectDatabase();
if (process.env.VERCEL) attachDatabasePool(pool);
export default createApp(db);

