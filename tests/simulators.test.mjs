import assert from "node:assert/strict";
import test from "node:test";
import { evaluateSubmission } from "../server/judge/engine.js";
import { binaryFrames, binaryInput, binaryTemplate } from "../src/cpp/binary-simulation.js";
import { cppTemplates, graphFrames, graphInput } from "../src/graph/cpp-simulation.js";
import { sampleGraph } from "../src/graph/model.js";

const compile = (sourceCode, stdin = "") =>
  evaluateSubmission({ sourceCode, stdin, standard: "c++26" });

async function run(source, stdin, decode) {
  const { status, report } = await compile(source, stdin);
  assert.equal(status, "Completed", report.diagnostics || report.runtimeError);
  return { frames: decode(report.rows[0].trace), output: report.output.trim() };
}

test("compiled Binary Search reports its comparisons, bounds and result", async () => {
  const input = { values: [2, 5, 8, 12, 16, 23, 38, 56, 72], target: 23 };
  const search = (source, data) =>
    run(source, binaryInput(data), (trace) => binaryFrames(trace, source, data));
  const { frames, output } = await search(binaryTemplate, input);
  assert.deepEqual(frames.filter((frame) => frame.mid !== null).map((frame) => frame.mid), [4, 6, 5, 5]);
  assert.deepEqual([frames[2].lo, frames[4].hi, frames.at(-1).result, output], [5, 5, 5, "5"]);
  assert.match(binaryTemplate.split("\n")[frames.at(-1).line - 1], /comparisons, mid/);

  const custom = binaryTemplate.replace("int mid = lo + (hi - lo) / 2;", "int mid = hi;");
  const changed = await search(custom, input);
  assert.equal(changed.frames[1].mid, 8);
  assert.equal(changed.frames.at(-1).comparisons, 4);
  assert.equal(changed.frames.at(-1).result, 5);
  const missing = await search(binaryTemplate, { ...input, target: 20 });
  assert.equal(missing.frames.at(-1).result, -1);
});

const graph = sampleGraph();
const simulate = (source, data = graph, start = "A", end = "F") =>
  run(source, graphInput(data, start, end), (trace) => graphFrames(trace, source, data, start, end));

test("compiled BFS tracks its real queue, visits, distances and route", async () => {
  const { frames } = await simulate(cppTemplates.BFS);
  assert.deepEqual(frames.at(-1).visited, ["A", "B", "C", "D", "E", "F"]);
  assert.deepEqual(frames.at(-1).path, ["A", "B", "D", "F"]);
  assert.equal(frames.at(-1).distances.F, 3);
  assert.ok(frames.some((frame) => frame.frontierKind === "Queue" && frame.frontier.join() === "B,C"));
  const custom = cppTemplates.BFS.replace("for (const auto& link : graph.neighbors(u)) {", [
    "auto links = graph.neighbors(u);",
    "        std::reverse(links.begin(), links.end());",
    "        for (const auto& link : links) {",
  ].join("\n"));
  const changed = await simulate(custom);
  assert.deepEqual(changed.frames.at(-1).visited, ["A", "C", "B", "E", "D", "F"]);
  assert.deepEqual(changed.frames.at(-1).path, ["A", "C", "E", "F"]);
});

test("compiled DFS follows the submitted stack order on the selected graph", async () => {
  const { frames } = await simulate(cppTemplates.DFS);
  assert.deepEqual(frames.at(-1).visited, ["A", "B", "C", "D", "E", "F"]);
  assert.ok(frames.some((frame) => frame.frontierKind === "Stack" && frame.frontier.join() === "C,B"));
  assert.ok(frames.some((frame) => frame.activeEdge === "e1"));
  const custom = cppTemplates.DFS.replace("links.rbegin()", "links.begin()").replace("links.rend()", "links.end()");
  const changed = await simulate(custom);
  assert.deepEqual(changed.frames.at(-1).visited, ["A", "C", "E", "F", "D", "B"]);
  assert.deepEqual(changed.frames.at(-1).path, ["A", "C", "E", "F"]);
  const disconnected = await simulate(cppTemplates.DFS, sampleGraph("disconnected"));
  assert.equal(disconnected.frames.at(-1).pathStatus, "No path");
});

test("compiled Dijkstra shows relaxations, edited distance logic and path edges", async () => {
  const { frames } = await simulate(cppTemplates.Dijkstra);
  assert.deepEqual(frames.at(-1).distances, { A: 0, B: 3, C: 2, D: 8, E: 10, F: 13 });
  assert.deepEqual(frames.at(-1).path, ["A", "C", "B", "D", "E", "F"]);
  assert.deepEqual(frames.at(-1).pathEdges, ["e2", "e3", "e4", "e7", "e9"]);
  const original = frames.find((frame) => frame.distances.B === 4);
  const revised = frames.find((frame) => frame.distances.B === 3);
  assert.deepEqual([original.previous.B, revised.previous.B], ["A", "C"]);
  const custom = cppTemplates.Dijkstra.replace("distance[u] + link.weight", "distance[u] + 2 * link.weight");
  const changed = await simulate(custom);
  assert.equal(changed.frames.at(-1).distances.F, 26);
});

test("regular practice still returns stdout and invalid C++ still returns diagnostics", async () => {
  const { status, report } = await compile("#include <iostream>\nint main() { std::cout << 42; }");
  assert.equal(status, "Completed");
  assert.equal(report.output, "42");
  assert.equal(Object.hasOwn(report.rows[0], "trace"), false);
  assert.throws(() => binaryFrames(report.rows[0].trace, report.source, { values: [42], target: 42 }), /ran without visualization steps/);
  const invalid = await compile("#include <algoquest_simulator.hpp>\nint main() { bad_cpp; }");
  assert.equal(invalid.status, "Compilation Error");
  assert.match(invalid.report.diagnostics, /main\.cpp:2:.*bad_cpp/);
});
