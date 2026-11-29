import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import pg from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq, sql } from "drizzle-orm";
import { connectDatabase } from "../db/index.js";
import { createApp } from "../app.js";
import { seedDemo } from "../db/seed.js";
import { config } from "../config.js";
import * as s from "../db/schema.js";
import { digest } from "../rate-limit.js";
import { heartbeat, processNext } from "../judge/worker.js";
import { evaluateSubmission } from "../judge/engine.js";
import { challenges, accountAchievements, evaluateAccountAchievements } from "../catalog.js";

const binary = "#include <iostream>\nint main(){int n,x,v;std::cin>>n>>x;for(int i=0;i<n;i++){std::cin>>v;if(v==x){std::cout<<i;return 0;}}std::cout<<-1;}";
const quest = () => ({ questId: "binary-find", source: binary, requestId: randomUUID() });
const practice = () => ({
  source: "#include <iostream>\nint main(){int n;std::cin>>n;std::cout<<n*2;}",
  stdin: "21", standard: "c++23", requestId: randomUUID(),
});

test("PostgreSQL integration: browser-owned submissions without accounts", { timeout: 180000 }, async t => {
  const local = new URL(process.env.DATABASE_URL);
  assert.ok(["localhost", "127.0.0.1"].includes(local.hostname), "Integration tests require local PostgreSQL.");
  assert.notEqual(process.env.NODE_ENV, "production");
  const name = "algoquest_test_" + Date.now();
  local.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: local.href });
  await admin.connect();
  await admin.query('CREATE DATABASE "' + name + '"');
  local.pathname = "/" + name;
  const { db, pool } = connectDatabase(local.href);
  const alice = randomBytes(32).toString("hex");
  const bob = randomBytes(32).toString("hex");
  let server, base, finishedId;
  async function start() {
    server = createApp(db).listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
  }
  const close = () => new Promise(resolve => server.close(resolve));
  async function request(path, body, key, extraHeaders = {}) {
    const response = await fetch(base + "/api" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: config.origin,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(key ? { "X-AlgoQuest-Browser": key } : {}),
        ...extraHeaders,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  }
  try {
    await migrate(db, { migrationsFolder: "server/db/migrations" });
    await migrate(db, { migrationsFolder: "server/db/migrations" });
    await seedDemo(db);
    const [legacy] = await db.select().from(s.submissions).where(eq(s.submissions.status, "Accepted")).limit(1);
    assert.ok(legacy.userId);
    assert.equal(legacy.browserKey, null);
    await start();

    await t.test("old login and public profile endpoints are gone", async () => {
      for (const path of ["/auth/login", "/auth/register", "/auth/logout"])
        assert.equal((await request(path, {})).status, 404);
      for (const path of ["/auth/me", "/profile", "/profiles/demo_user"])
        assert.equal((await request(path)).status, 404);
      assert.equal((await request("/submissions/" + legacy.id, undefined, alice)).status, 404);
    });

    await t.test("new browsers can submit C++; requests and results stay private", async () => {
      await heartbeat(db);
      assert.equal((await request("/submissions", quest())).status, 400);
      assert.equal((await request("/submissions", quest(), alice, { Origin: "https://elsewhere.test" })).status, 403);
      assert.equal((await request("/submissions", { ...quest(), status: "Accepted" }, alice)).status, 400);
      const body = quest();
      const [one, retry] = await Promise.all([
        request("/submissions", body, alice),
        request("/submissions", body, alice),
      ]);
      assert.deepEqual([one.status, retry.status].sort(), [200, 202]);
      assert.equal(one.data.id, retry.data.id);
      finishedId = one.data.id;
      assert.equal(one.headers.get("set-cookie"), null);
      assert.equal((await request("/submissions", { ...body, source: "different" }, alice)).status, 409);
      assert.equal((await request("/submissions/" + finishedId, undefined, bob)).status, 404);
      await request("/submissions/" + finishedId + "/cancel", {}, bob);
      assert.equal((await request("/submissions/" + finishedId, undefined, alice)).data.status, "Queued");

      assert.equal(await processNext(db), true);
      const result = await request("/submissions/" + finishedId, undefined, alice);
      assert.equal(result.headers.get("cache-control"), "no-store");
      assert.equal(result.data.status, "Accepted");
      assert.equal(result.data.report.rows.length, 5);
      assert.ok(result.data.report.rows.every(row => row.reason === ""));
      const [row] = await db.select().from(s.submissions).where(eq(s.submissions.id, finishedId));
      assert.equal(row.userId, null);
      assert.equal(row.browserKey, digest(alice));
      const [credit] = await db.select().from(s.completions).where(eq(s.completions.submissionId, finishedId));
      assert.equal(credit, undefined);
      const ownHistory = (await request("/submission-history", undefined, alice)).data;
      assert.deepEqual(ownHistory.stats, { total: 1, accepted: 1, wrongAnswers: 0, judged: 1 });
      assert.equal(ownHistory.recent[0].id, finishedId);
      assert.deepEqual((await request("/submission-history", undefined, bob)).data.recent, []);
    });

    await t.test("anonymous practice remains separate from quest history and can be cancelled", async () => {
      const run = await request("/practice", practice(), bob);
      assert.equal(run.status, 202);
      const cancelled = await request("/submissions", quest(), bob);
      await request("/submissions/" + cancelled.data.id + "/cancel", {}, bob);
      assert.equal(await processNext(db), true);
      assert.equal(await processNext(db), false);
      assert.equal((await request("/submissions/" + cancelled.data.id, undefined, bob)).data.status, "Cancelled");
      const result = (await request("/submissions/" + run.data.id, undefined, bob)).data;
      assert.equal(result.status, "Completed");
      assert.equal(result.report.output, "42");
      assert.deepEqual((await request("/submission-history", undefined, bob)).data.recent.map(row => row.id), [cancelled.data.id]);
    });

    await t.test("pending-job and IP quotas apply without login", async () => {
      await heartbeat(db);
      const attempts = await Promise.all(Array.from({ length: 4 }, () => request("/practice", practice(), alice)));
      assert.deepEqual(attempts.map(row => row.status).sort(), [202, 202, 202, 429]);
      for (const job of attempts.filter(row => row.status === 202))
        await request("/submissions/" + job.data.id + "/cancel", {}, alice);
      const ipKey = digest("submit-ip:127.0.0.1");
      await db.update(s.rateLimits).set({ attempts: 60 }).where(eq(s.rateLimits.key, ipKey));
      assert.equal((await request("/practice", practice(), randomBytes(32).toString("hex"))).status, 429);
      await db.delete(s.rateLimits).where(eq(s.rateLimits.key, ipKey));
      const browserLimit = digest("submit-browser:" + digest(alice));
      await db.update(s.rateLimits).set({ attempts: 20 }).where(eq(s.rateLimits.key, browserLimit));
      await close();
      await start();
      assert.equal((await request("/practice", practice(), alice)).status, 429);
      assert.equal((await request("/submissions/" + finishedId, undefined, alice)).data.status, "Accepted");
      await db.delete(s.workerHealth);
      assert.equal((await request("/practice", practice(), bob)).status, 503);
    });

    await t.test("real compiler failures, timeouts, output limits and WASI filesystem isolation", async () => {
      const evaluate = sourceCode => evaluateSubmission({ sourceCode, questId: null, stdin: "", standard: "c++26" });
      assert.equal((await evaluate("int main( {")).status, "Compilation Error");
      assert.equal((await evaluate("int main(){for(;;){}}")).status, "Time Limit Exceeded");
      assert.equal((await evaluate("#include <iostream>\nint main(){for(int i=0;i<10000;i++)std::cout<<'x';}")).status, "Runtime Error");
      const isolated = await evaluate('#include <cstdio>\n#include <cstdlib>\nint main(){std::printf("%d %d",std::fopen("/etc/passwd","r")==nullptr,std::getenv("DATABASE_URL")==nullptr);}');
      assert.equal(isolated.status, "Completed");
      assert.equal(isolated.report.output, "1 1");
      const memory = await evaluate('#include <cstdlib>\nint main(){volatile char* p=(char*)std::malloc(100*1024*1024);return p?0:7;}');
      assert.equal(memory.status, "Runtime Error");
    });

    await t.test("legacy progress and the full achievement catalog are retained", async () => {
      const [totals] = (await db.execute(sql`SELECT count(*)::int AS users, sum(total_xp)::int AS xp FROM user_progress`)).rows;
      assert.equal(totals.users, 3);
      assert.equal(totals.xp, 1025);
      const completed = Object.fromEntries(challenges.map(q => [q.id, "2026-01-01T00:00:00.000Z"]));
      const unlocked = evaluateAccountAchievements(completed, challenges);
      assert.ok(unlocked["algorithm-master"]);
      assert.ok(unlocked["solved-10"]);
      assert.ok(!unlocked["solved-50"]);
      assert.ok(!unlocked["solved-100"]);
      assert.equal(accountAchievements.length, 16);
    });
  } finally {
    if (server?.listening) await close();
    await pool.end();
    await admin.query('DROP DATABASE "' + name + '"');
    await admin.end();
  }
});

