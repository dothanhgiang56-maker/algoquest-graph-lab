import test from "node:test";
import assert from "node:assert/strict";
import { learningSuites, learningQuests } from "../src/learning/quests.js";
import { compareOutput, suites } from "../src/judge/suites.js";
import {
  achievements,
  evaluateAchievements,
} from "../src/learning/achievements.js";
import { algorithms } from "../src/algorithms.js";
import { parseRoute, pageHref } from "../src/navigation.js";
import { binarySearchFrames, parseSearchInput } from "../src/binary-search.js";
import { challenges, changeProgress, readProgress, KEY } from "../src/model.js";

function reference(id, input) {
  const tokens = input.trim().split(/\s+/);
  let at = 0;
  const next = () => Number(tokens[at++]);
  if (id === "binary-find") {
    const n = next(),
      target = next();
    return String(
      tokens
        .slice(at, at + n)
        .map(Number)
        .indexOf(target),
    );
  }
  if (id === "bfs-grid") {
    const h = next(),
      w = next(),
      grid = tokens.slice(at, (at += h)),
      sr = next(),
      sc = next(),
      tr = next(),
      tc = next();
    const queue = [[sr, sc, 0]],
      seen = new Set([sr + "," + sc]);
    while (queue.length) {
      const [r, c, d] = queue.shift();
      if (r === tr && c === tc) return String(d);
      for (const [dr, dc] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nr = r + dr,
          nc = c + dc,
          key = nr + "," + nc;
        if (
          nr >= 0 &&
          nr < h &&
          nc >= 0 &&
          nc < w &&
          grid[nr][nc] !== "#" &&
          !seen.has(key)
        ) {
          seen.add(key);
          queue.push([nr, nc, d + 1]);
        }
      }
    }
    return "-1";
  }
  const n = next(),
    m = next(),
    weighted = id.startsWith("dijkstra");
  const adjacency = Array.from({ length: n }, () => []),
    dist = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
    );
  for (let i = 0; i < m; i++) {
    const u = next(),
      v = next(),
      w = weighted ? next() : 1;
    adjacency[u].push(v);
    adjacency[v].push(u);
    dist[u][v] = dist[v][u] = w;
  }
  const weights = dist.map((row) => [...row]);
  adjacency.forEach((a) => a.sort((a, b) => a - b));
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        dist[i][j] = Math.min(dist[i][j], dist[i][k] + dist[k][j]);
  if (id === "dfs-components") {
    const remaining = new Set(Array.from({ length: n }, (_, i) => i));
    let count = 0;
    while (remaining.size) {
      const root = remaining.values().next().value;
      for (const v of remaining)
        if (dist[root][v] < Infinity) remaining.delete(v);
      count++;
    }
    return String(count);
  }
  if (id === "dfs-cycle") {
    let components = 0;
    const roots = [];
    for (let i = 0; i < n; i++)
      if (!roots.some((r) => dist[r][i] < Infinity)) {
        roots.push(i);
        components++;
      }
    return String(Number(m > n - components));
  }
  const s = next(),
    argument = at < tokens.length ? next() : null;
  if (id === "dfs-reachable")
    return String(Number(dist[s][argument] < Infinity));
  if (id === "bfs-distance" || id === "dijkstra-distance")
    return String(dist[s][argument] === Infinity ? -1 : dist[s][argument]);
  if (id === "dijkstra-all")
    return dist[s].map((x) => (x === Infinity ? -1 : x)).join(" ");
  if (id === "dijkstra-unreachable")
    return String(dist[s].filter((d) => d === Infinity).length);
  if (id === "dijkstra-queries")
    return tokens
      .slice(at, at + argument)
      .map((v) => (dist[s][Number(v)] === Infinity ? -1 : dist[s][Number(v)]))
      .join(" ");
  const order = [],
    seen = new Set(),
    previous = {};
  if (id.startsWith("dfs")) {
    function visit(u) {
      seen.add(u);
      order.push(u);
      for (const v of adjacency[u]) if (!seen.has(v)) visit(v);
    }
    visit(s);
  } else if (id.startsWith("bfs")) {
    const queue = [s];
    seen.add(s);
    while (queue.length) {
      const u = queue.shift();
      order.push(u);
      for (const v of adjacency[u])
        if (!seen.has(v)) {
          seen.add(v);
          previous[v] = u;
          queue.push(v);
        }
    }
  } else {
    const tentative = Array(n).fill(Infinity);
    tentative[s] = 0;
    while (seen.size < n) {
      let u = -1;
      for (let v = 0; v < n; v++)
        if (!seen.has(v) && (u === -1 || tentative[v] < tentative[u])) u = v;
      if (u === -1 || tentative[u] === Infinity) break;
      seen.add(u);
      for (const v of adjacency[u])
        if (!seen.has(v) && tentative[u] + weights[u][v] < tentative[v]) {
          tentative[v] = tentative[u] + weights[u][v];
          previous[v] = u;
        }
    }
  }
  if (id.endsWith("traversal")) return order.join(" ");
  if (id.endsWith("order")) return String(order[argument - 1] ?? -1);
  if (!seen.has(argument)) return "-1";
  const path = [argument];
  while (path[0] !== s) path.unshift(previous[path[0]]);
  return path.join(" ");
}

test("all new quest outputs agree with independent traversal and shortest-path references", () => {
  for (const [id, suite] of Object.entries(learningSuites))
    for (const [name, input, expected] of suite.cases)
      assert.equal(
        compareOutput(reference(id, input), expected),
        "",
        id + ": " + name,
      );
});
test("every algorithm and quest has a working route, suite and complete problem metadata", () => {
  for (const a of algorithms) {
    assert.equal(parseRoute(pageHref("Simulator", a.id)).algorithm, a.id);
    assert.ok(challenges.some((q) => q.algorithm === a.id));
  }
  for (const q of challenges) {
    assert.ok(suites[q.id]?.cases.length >= 3);
    for (const k of [
      "title",
      "description",
      "task",
      "inputFormat",
      "outputFormat",
      "constraints",
      "sampleInput",
      "sampleOutput",
      "hint",
      "behavior",
    ])
      assert.equal(typeof q[k], "string", q.id + ": " + k);
  }
  for (const algorithm of ["dfs", "bfs", "dijkstra"])
    assert.equal(
      learningQuests.filter((q) => q.algorithm === algorithm).length,
      5,
    );
  assert.equal(parseRoute("#simulator").algorithm, "prefix-sum");
  assert.equal(parseRoute("#simulator?algorithm=bfs").algorithm, "bfs");
  assert.equal(parseRoute("#simulator/unknown").algorithm, "prefix-sum");
  assert.equal(parseRoute("#rewards").page, "Rewards");
  assert.equal(parseRoute("#quests/dfs").algorithm, "dfs");
});
test("binary search finds values, rejects missing targets and keeps reversible snapshots", () => {
  for (const values of [[4], [-10, -3, 0, 4, 8, 15], [2, 2, 2, 2]])
    for (const target of [-11, -3, 0, 2, 4, 15, 16]) {
      const frames = binarySearchFrames(values, target),
        last = frames.at(-1);
      assert.equal(last.done, true);
      assert.equal(last.result === -1, !values.includes(target));
      if (last.result !== -1) assert.equal(values[last.result], target);
      assert.ok(last.comparisons <= Math.ceil(Math.log2(values.length + 1)));
      assert.equal(frames[0].lo, 0);
      assert.equal(frames[0].hi, values.length - 1);
    }
  for (const [array, target] of [
    ["3,1", "2"],
    ["", "2"],
    ["1,NaN", "2"],
    ["1,2", ""],
    ["1,2", "2.5"],
    ["1,2", "1000001"],
  ])
    assert.throws(() => parseSearchInput(array, target));
  assert.deepEqual(parseSearchInput("-2, 0, 0, 3", "0"), {
    values: [-2, 0, 0, 3],
    target: 0,
  });
});

const saved = new Map();
globalThis.localStorage = {
  getItem: (k) => saved.get(k) ?? null,
  setItem: (k, v) => saved.set(k, String(v)),
  removeItem: (k) => saved.delete(k),
};
const attemptFor = (id) => ({
  version: suites[id].version,
  source: "tested solution",
  rows: suites[id].cases.map((c) => ({ actual: c[2], reason: "" })),
});
test("legacy progress and collectibles survive the redesign", () => {
  saved.clear();
  localStorage.setItem(
    KEY,
    JSON.stringify({
      xp: 250,
      bytes: 350,
      completed: {
        range: "2026-01-01T00:00:00Z",
        queries: "2026-01-02T00:00:00Z",
        subarray: "2026-01-03T00:00:00Z",
      },
      owned: ["avatar"],
      achievement: { title: "Prefix Explorer", transaction: "SIM-OLD" },
    }),
  );
  const state = readProgress();
  assert.equal(state.xp, 250);
  assert.equal(state.bytes, 350);
  assert.deepEqual(state.owned, ["avatar"]);
  assert.equal(state.achievements["prefix-explorer"], "2026-01-03T00:00:00Z");
});
test("only accepted submissions award progress and repeat attempts do not duplicate XP or achievements", async () => {
  saved.clear();
  const bad = attemptFor("dfs-traversal");
  bad.rows[0].actual = "-1";
  let result = await changeProgress("submit", "dfs-traversal", bad);
  assert.equal(result.awarded, false);
  assert.equal(result.state.xp, 0);
  for (const q of challenges.filter((q) => q.algorithm === "dfs"))
    await changeProgress("submit", q.id, attemptFor(q.id));
  const before = readProgress();
  assert.equal(Object.keys(before.achievements).length, 4);
  assert.ok(before.achievements["solved-1"]);
  assert.ok(before.achievements["dfs-master"]);
  result = await changeProgress(
    "submit",
    "dfs-traversal",
    attemptFor("dfs-traversal"),
  );
  assert.equal(result.awarded, false);
  assert.equal(result.state.xp, before.xp);
  assert.deepEqual(result.state.achievements, before.achievements);
  assert.equal(
    Object.keys(evaluateAchievements(before.completed, challenges)).length,
    3,
  );
  const redeemed = await changeProgress("redeem", "avatar");
  assert.equal(redeemed.state.bytes, before.bytes - 100);
  assert.equal(
    (await changeProgress("redeem", "avatar")).state.bytes,
    redeemed.state.bytes,
  );
});
test("all achievement definitions are attainable from actual quest completion dates", () => {
  const completed = Object.fromEntries(
    challenges.map((q, i) => [
      q.id,
      new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    ]),
  );
  const unlocked = evaluateAchievements(completed, challenges);
  assert.equal(Object.keys(unlocked).length, achievements.length);
  assert.deepEqual(evaluateAchievements({}, challenges), {});
});
