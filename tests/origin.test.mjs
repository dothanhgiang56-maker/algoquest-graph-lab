import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { allowedOrigins, isApplicationRequest } from "../server/request-origin.js";
const local = { origin: "http://127.0.0.1:5173", production: false };
test("local requests allow only the configured loopback aliases and port", () => {
  assert.deepEqual([...allowedOrigins(local)].sort(), [
    "http://127.0.0.1:5173", "http://localhost:5173", "http://[::1]:5173",
  ].sort());
  for (const origin of allowedOrigins(local))
    assert.equal(isApplicationRequest({ origin, "sec-fetch-site": "same-origin" }, local), true);
  for (const origin of [undefined, "null", "", "http://localhost:5174", "http://127.0.0.1:4173",
    "https://localhost:5173", "http://localhost.attacker.test:5173", "http://127.0.0.2:5173",
    "http://localhost:5173/", "http://user@localhost:5173", "http://attacker.test:5173"]) {
    assert.equal(isApplicationRequest({ origin, host: "localhost:5173", "x-forwarded-host": "localhost:5173" }, local), false, String(origin));
  }
  assert.equal(isApplicationRequest({ origin: local.origin, "sec-fetch-site": "cross-site" }, local), false);
});
test("production keeps an exact HTTPS origin; no local aliases or sibling domains", () => {
  const prod = { origin: "https://learn.example.test", production: true };
  assert.deepEqual([...allowedOrigins(prod)], [prod.origin]);
  assert.equal(isApplicationRequest({ origin: prod.origin }, prod), true);
  for (const origin of [local.origin, "http://localhost:5173", "https://sub.learn.example.test", "http://learn.example.test", "https://learn.example.test:8443", "null"])
    assert.equal(isApplicationRequest({ origin }, prod), false);
  const externalDev = { origin: "https://dev.example.test", production: false };
  assert.deepEqual([...allowedOrigins(externalDev)], [externalDev.origin]);
});
test("production session cookies keep the Secure, HttpOnly, host-only protection", () => {
  const probe = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import {setSessionCookie} from './server/auth.js';
    setSessionCookie({cookie(name, token, options){ console.log(JSON.stringify({name,options})); }}, 'test-token', new Date('2030-01-01'));
  `], { encoding: "utf8", env: { ...process.env, NODE_ENV: "production" } });
  assert.equal(probe.status, 0, probe.stderr);
  const { name, options } = JSON.parse(probe.stdout);
  assert.equal(name, "__Host-algoquest_session");
  assert.equal(options.secure, true);
  assert.equal(options.httpOnly, true);
  assert.equal(options.sameSite, "lax");
  assert.equal(options.path, "/");
  assert.equal(options.domain, undefined);
});
