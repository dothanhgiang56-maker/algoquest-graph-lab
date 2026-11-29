import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import pg from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq, sql } from "drizzle-orm";
import { connectDatabase } from "../db/index.js";
import { createApp } from "../app.js";
import { seedDemo, DEMO_PASSWORD } from "../db/seed.js";
import { config } from "../config.js";
import * as s from "../db/schema.js";
import { hashPassword, verifyPassword, digest } from "../auth.js";
import { heartbeat, processNext } from "../judge/worker.js";
import { evaluateSubmission } from "../judge/engine.js";
import { getProfile } from "../progress.js";
import { challenges, accountAchievements, evaluateAccountAchievements } from "../catalog.js";

const binary = "#include <iostream>\nusing namespace std; int main(){int n,x,a[1000];cin>>n>>x;for(int i=0;i<n;i++)cin>>a[i];for(int i=0;i<n;i++)if(a[i]==x){cout<<i;return 0;}cout<<-1;}";
test("PostgreSQL integration: real HTTP, auth, judge and transactional progress", { timeout: 180000 }, async t => {
  const local = new URL(process.env.DATABASE_URL);
  assert.ok(["localhost", "127.0.0.1"].includes(local.hostname), "Integration tests only use local PostgreSQL.");
  assert.notEqual(process.env.NODE_ENV, "production");
  const name = "algoquest_test_" + Date.now();
  local.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: local.href }); await admin.connect();
  await admin.query('CREATE DATABASE "' + name + '"');
  local.pathname = "/" + name;
  const { db, pool } = connectDatabase(local.href);
  let server, base;
  async function start(options) {
    server = createApp(db, options).listen(0, "127.0.0.1"); await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
  }
  const close = () => new Promise(resolve => server.close(resolve));
  async function request(path, body, cookie, method = body === undefined ? "GET" : "POST", extraHeaders = {}) {
    const response = await fetch(base + "/api" + path, {
      method, headers: { Origin: config.origin, ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(cookie ? { Cookie: cookie } : {}), ...extraHeaders },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0], headers: response.headers };
  }
  let alice, bob, aliceCookie, bobCookie;
  const registration = (username, email = username + "@example.test") => ({
    username, email, password: "A-Strong-Local-Password!26", confirmPassword: "A-Strong-Local-Password!26",
    day: "29", month: "2", year: "2000", phoneNumber: "+84 901 234 567",
  });
  try {
    await t.test("migrations apply twice and seed creates consistent, idempotent demo relationships", async () => {
      await migrate(db, { migrationsFolder: "server/db/migrations" });
      await migrate(db, { migrationsFolder: "server/db/migrations" });
      await seedDemo(db);
      const snapshot = async () => (await db.execute(sql`SELECT
        (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM submissions) AS submissions,
        (SELECT count(*) FROM quest_completions) AS completions, (SELECT sum(amount) FROM xp_transactions) AS xp,
        (SELECT count(*) FROM user_achievements) AS achievements`)).rows[0];
      const before = await snapshot(); await seedDemo(db); assert.deepEqual(await snapshot(), before);
      assert.equal(Number(before.users), 3);
      const rows = await db.select().from(s.users);
      for (const user of rows) {
        assert.match(user.passwordHash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
        assert.ok(await verifyPassword(user.passwordHash, DEMO_PASSWORD));
        assert.notEqual(user.passwordHash, DEMO_PASSWORD);
        const profile = await getProfile(db, user, true);
        const xp = (await db.execute(sql`SELECT coalesce(sum(amount),0)::int AS xp FROM xp_transactions WHERE user_id=${user.id}`)).rows[0].xp;
        assert.equal(profile.progress.xp, xp);
        assert.equal(profile.progress.level, 1 + Math.floor(xp / 100));
        assert.equal(profile.stats.accepted, profile.stats.completed);
      }
      assert.equal((await db.select().from(s.quests)).length, 19);
      assert.equal((await db.select().from(s.achievements)).length, 16);
      await assert.rejects(db.insert(s.userAchievements).values({ userId: randomUUID(), achievementId: "solved-1" }), e => e.cause?.code === "23503");
      await start();
    });
    await t.test("registration validates fields, uniqueness, password confirmation, phone and dates", async () => {
      // Browser regression: localhost is the same local app as configured 127.0.0.1.
      const a = await request("/auth/register", registration("test_alice"), undefined, "POST", { Origin: config.origin.replace("127.0.0.1", "localhost"), "Sec-Fetch-Site": "same-origin" });
      assert.equal(a.status, 201); alice = a.data.user; aliceCookie = a.cookie;
      assert.deepEqual(Object.keys(alice).sort(), ["id", "username"]);
      assert.match(a.headers.get("set-cookie"), /HttpOnly/); assert.match(a.headers.get("set-cookie"), /SameSite=Lax/);
      const b = await request("/auth/register", registration("test_bob")); assert.equal(b.status, 201); bob = b.data.user; bobCookie = b.cookie;
      assert.equal((await request("/auth/register", registration("TEST_ALICE", "other@example.test"))).status, 409);
      assert.equal((await request("/auth/register", registration("other_user", "TEST_ALICE@EXAMPLE.TEST"))).status, 409);
      for (const invalid of [
        { phoneNumber: "abc123" }, { day: "30", month: "2" }, { year: "2999" }, { confirmPassword: "different" }, { password: "short", confirmPassword: "short" },
      ]) assert.equal((await request("/auth/register", { ...registration("invalid_user"), ...invalid })).status, 400);
      const [user] = await db.select().from(s.users).where(eq(s.users.id, alice.id));
      assert.equal(user.phoneNumber, "+84901234567");
      assert.equal(user.dateOfBirth, "2000-02-29");
      assert.ok(await verifyPassword(user.passwordHash, registration("").password));
    });
    await t.test("login is username-only; incorrect and nonexistent credentials share an error; tokens are hashed", async () => {
      const wrong = await request("/auth/login", { username: alice.username, password: "wrong-password" });
      const absent = await request("/auth/login", { username: "missing_user", password: "wrong-password" });
      assert.equal(wrong.status, 401); assert.deepEqual(absent.data, wrong.data);
      const valid = await request("/auth/login", { username: "TEST_ALICE", password: registration("").password }, aliceCookie, "POST", { Origin: config.origin.replace("127.0.0.1", "localhost"), "Sec-Fetch-Site": "same-origin" });
      assert.equal(valid.status, 200); const old = aliceCookie; aliceCookie = valid.cookie;
      assert.notEqual(old, aliceCookie);
      assert.equal((await request("/auth/me", undefined, old)).data.user, null);
      const [session] = await db.select().from(s.sessions).where(eq(s.sessions.tokenHash, digest(aliceCookie.split("=")[1])));
      assert.ok(session); assert.notEqual(session.tokenHash, aliceCookie.split("=")[1]);
      assert.ok(session.expiresAt.getTime() > Date.now());
      assert.equal((await request("/auth/me", undefined, aliceCookie)).data.user.id, alice.id);
    });
    await t.test("private profile ownership, CSRF defenses and explicit public privacy", async () => {
      assert.equal((await request("/profile")).status, 401);
      const profile = await request("/profile", undefined, aliceCookie);
      assert.equal(profile.data.username, alice.username); assert.equal(profile.data.account.email, "test_alice@example.test");
      assert.ok(!JSON.stringify(profile.data).includes("password"));
      assert.equal((await request("/profiles/" + alice.username)).status, 404);
      const a = registration("");
      const edit = { email: "alice_new@example.test", phoneNumber: a.phoneNumber, day: a.day, month: a.month, year: a.year, publicProfile: true, currentPassword: a.password };
      assert.equal((await request("/profile", { ...edit, userId: bob.id }, aliceCookie, "PATCH")).status, 400);
      assert.equal((await request("/profile", { ...edit, currentPassword: "wrong" }, aliceCookie, "PATCH")).status, 400);
      assert.equal((await request("/profile", edit, aliceCookie, "PATCH", { Origin: "https://attacker.example" })).status, 403);
      assert.equal((await request("/profile", edit, aliceCookie, "PATCH", { Origin: "null" })).status, 403);
      for (const Origin of ["http://localhost:5174", "https://localhost:5173", "http://localhost.attacker.test:5173"]) {
        assert.equal((await request("/profile", edit, aliceCookie, "PATCH", { Origin, Host: "localhost:5173", "X-Forwarded-Host": "localhost:5173" })).status, 403);
      }
      assert.equal((await request("/profile", edit, aliceCookie, "PATCH", { "Sec-Fetch-Site": "cross-site" })).status, 403);
      assert.equal((await request("/profile", edit, aliceCookie, "PATCH", { "Content-Type": "text/plain" })).status, 415);
      assert.equal((await request("/profile", edit, aliceCookie, "PATCH")).status, 200);
      const pub = await request("/profiles/" + alice.username);
      assert.equal(pub.status, 200); assert.ok(!pub.data.account); assert.ok(!pub.data.recent);
      assert.ok(!JSON.stringify(pub.data).includes("alice_new@example.test"));
      assert.ok(!JSON.stringify(pub.data).includes("+84901234567")); assert.ok(!JSON.stringify(pub.data).includes("2000-02-29"));
      assert.equal((await request("/profile", undefined, bobCookie)).data.username, bob.username);
      assert.equal((await request("/profile/" + alice.id, undefined, bobCookie)).status, 404);
      assert.equal((await request("/profile", { ...edit, publicProfile: false }, aliceCookie, "PATCH")).status, 200);
      assert.equal((await request("/profiles/" + alice.username)).status, 404);
    });
    await t.test("untrusted results cannot award XP; worker executes C++; concurrent duplicates award once", async () => {
      assert.equal((await request("/submissions", { questId: "binary-find", source: binary, requestId: randomUUID() })).status, 401);
      await heartbeat(db);
      assert.equal((await request("/submissions", { questId: "binary-find", source: binary, requestId: randomUUID(), status: "Accepted", xp: 999 }, aliceCookie)).status, 400);
      const body = { questId: "binary-find", source: binary, requestId: randomUUID() };
      const one = await request("/submissions", body, aliceCookie);
      assert.equal(one.status, 202);
      const retry = await request("/submissions", body, aliceCookie); assert.equal(retry.data.id, one.data.id);
      assert.equal((await request("/submissions", { ...body, source: "different" }, aliceCookie)).status, 409);
      const two = await request("/submissions", { ...body, requestId: randomUUID() }, aliceCookie);
      assert.equal((await request("/submissions/" + one.data.id, undefined, bobCookie)).status, 404);
      await Promise.all([processNext(db), processNext(db)]);
      for (const id of [one.data.id, two.data.id]) {
        const result = await request("/submissions/" + id, undefined, aliceCookie);
        assert.equal(result.data.status, "Accepted"); assert.equal(result.data.report.rows.length, 5);
        assert.ok(result.data.report.rows.every(r => r.reason === ""));
      }
      const progress = await request("/progress", undefined, aliceCookie);
      assert.equal(progress.data.xp, 50); assert.equal(progress.data.level, 1);
      assert.equal(Object.keys(progress.data.completed).length, 1);
      assert.equal(Object.keys(progress.data.achievements).length, 2);
      const [xp] = await db.select().from(s.xpTransactions).where(eq(s.xpTransactions.userId, alice.id)); assert.equal(xp.amount, 50);
      const profile = (await request("/profile", undefined, aliceCookie)).data;
      assert.equal(profile.stats.total, 2); assert.equal(profile.stats.accepted, 2); assert.equal(profile.stats.completed, 1);
      assert.equal(profile.stats.successRate, 100);
      const redemption = await Promise.all([request("/rewards/redeem", { itemId: "avatar" }, aliceCookie), request("/rewards/redeem", { itemId: "avatar" }, aliceCookie)]);
      assert.ok(redemption.every(r => r.status === 200));
      const after = (await request("/progress", undefined, aliceCookie)).data;
      assert.equal(after.bytes, 0); assert.deepEqual(after.owned, ["avatar"]);
      assert.equal((await request("/progress", { xp: 99999 }, aliceCookie, "PATCH")).status, 404);
    });
    await t.test("wrong answers are persisted without rewards; queued cancellation and practice isolation", async () => {
      await heartbeat(db);
      const wrong = await request("/submissions", { questId: "dfs-traversal", source: "#include <iostream>\nint main(){std::cout<<999;}", requestId: randomUUID() }, aliceCookie);
      await processNext(db);
      assert.equal((await request("/submissions/" + wrong.data.id, undefined, aliceCookie)).data.status, "Wrong Answer");
      const cancelled = await request("/submissions", { questId: "binary-find", source: binary, requestId: randomUUID() }, aliceCookie);
      await request("/submissions/" + cancelled.data.id + "/cancel", {}, aliceCookie);
      assert.equal(await processNext(db), false);
      assert.equal((await request("/submissions/" + cancelled.data.id, undefined, aliceCookie)).data.status, "Cancelled");
      const practice = await request("/practice", { source: "#include <iostream>\nint main(){int n;std::cin>>n;std::cout<<n*2;}", stdin: "21", standard: "c++23", requestId: randomUUID() }, aliceCookie);
      await processNext(db);
      const result = (await request("/submissions/" + practice.data.id, undefined, aliceCookie)).data;
      assert.equal(result.status, "Completed"); assert.equal(result.report.output, "42");
      const profile = (await request("/profile", undefined, aliceCookie)).data;
      assert.equal(profile.progress.xp, 50); assert.equal(profile.stats.wrongAnswers, 1);
      assert.equal(profile.stats.total, 4); assert.equal(profile.stats.successRate, 67);
    });
    await t.test("real compiler failures, timeouts, output limits and WASI filesystem isolation", async () => {
      const evaluate = sourceCode => evaluateSubmission({ sourceCode, questId: null, stdin: "", standard: "c++26" });
      assert.equal((await evaluate("int main( {")).status, "Compilation Error");
      assert.equal((await evaluate("int main(){for(;;){}}")).status, "Time Limit Exceeded");
      assert.equal((await evaluate("#include <iostream>\nint main(){for(int i=0;i<10000;i++)std::cout<<'x';}")).status, "Runtime Error");
      const isolated = await evaluate('#include <cstdio>\n#include <cstdlib>\nint main(){std::printf("%d %d",std::fopen("/etc/passwd","r")==nullptr,std::getenv("DATABASE_URL")==nullptr);}');
      assert.equal(isolated.status, "Completed"); assert.equal(isolated.report.output, "1 1");
      const memory = await evaluate('#include <cstdlib>\nint main(){volatile char* p=(char*)std::malloc(100*1024*1024);return p?0:7;}');
      assert.equal(memory.status, "Runtime Error");
      const commonVla = await evaluate('#include <iostream>\nint main(){volatile int n=1;long long a[n];a[0]=42;std::cout<<a[0];}');
      assert.equal(commonVla.status, "Completed");
      assert.equal(commonVla.report.output, "42");
    });
    await t.test("database and session persist across API restart; session expiration and logout revoke access", async () => {
      await close(); await start();
      assert.equal((await request("/auth/me", undefined, aliceCookie)).data.user.id, alice.id);
      assert.equal((await request("/progress", undefined, aliceCookie)).data.xp, 50);
      await db.update(s.sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.sessions.tokenHash, digest(aliceCookie.split("=")[1])));
      assert.equal((await request("/profile", undefined, aliceCookie)).status, 401);
      const login = await request("/auth/login", { username: alice.username, password: registration("").password });
      aliceCookie = login.cookie;
      assert.equal(login.status, 200);
      const logout = await request("/auth/logout", {}, aliceCookie); assert.equal(logout.status, 200);
      assert.equal((await request("/auth/me", undefined, aliceCookie)).data.user, null);
      assert.equal((await request("/profile", undefined, aliceCookie)).status, 401);
    });
    await t.test("persistent rate limits and unavailable judge fail safely", async () => {
      await db.delete(s.rateLimits);
      for (let i = 0; i < 10; i++) assert.equal((await request("/auth/login", { username: "rate_test", password: "incorrect-password" })).status, 401);
      assert.equal((await request("/auth/login", { username: "rate_test", password: "incorrect-password" })).status, 429);
      await close(); await start();
      assert.equal((await request("/auth/login", { username: "rate_test", password: "incorrect-password" })).status, 429);
      await db.delete(s.workerHealth);
      assert.equal((await request("/submissions", { questId: "binary-find", source: binary, requestId: randomUUID() }, bobCookie)).status, 503);
    });
    await t.test("inline judge compiles on demand without a persistent worker", async () => {
      await close(); await start({ judgeMode: "inline" });
      const health = await request("/health");
      assert.deepEqual(health.data, { ok: true, judgeReady: true, judgeMode: "inline" });
      const result = await request("/submissions", {
        questId: "binary-find", source: binary, requestId: randomUUID(),
      }, bobCookie);
      assert.equal(result.status, 200);
      assert.equal(result.data.status, "Accepted");
      const stored = await request("/submissions/" + result.data.id, undefined, bobCookie);
      assert.equal(stored.data.status, "Accepted");
      assert.equal(stored.data.report.rows.length, 5);
      const progress = await request("/progress", undefined, bobCookie);
      assert.equal(progress.data.xp, 50);
      assert.equal(Object.keys(progress.data.completed).length, 1);
      await close(); await start();
    });
    await t.test("account achievements keep 50/100 milestones locked until enough distinct quests exist", () => {
      const completed = Object.fromEntries(challenges.map(q => [q.id, "2026-01-01T00:00:00.000Z"]));
      const unlocked = evaluateAccountAchievements(completed, challenges);
      assert.ok(unlocked["algorithm-master"]); assert.ok(unlocked["solved-10"]);
      assert.ok(!unlocked["solved-50"]); assert.ok(!unlocked["solved-100"]);
      assert.equal(accountAchievements.length, 16);
    });
  } finally {
    if (server?.listening) await close();
    await pool.end();
    await admin.query('DROP DATABASE "' + name + '"');
    await admin.end();
  }
});
