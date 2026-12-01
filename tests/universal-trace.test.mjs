import test from "node:test";
import assert from "node:assert/strict";
import { traceSource } from "../src/trace/run.js";
import { cppAlgorithmExamples } from "../src/cpp/algorithm-examples.js";

test("C++ traces use the universal JSON schema", () => {
  const program = traceSource("int a[2]={1,2}; a[1]=7; cout << a[1];", "", "cpp");
  const step = program.trace.at(-1);
  assert.equal(program.language, "cpp");
  assert.deepEqual(Object.keys(step), [
    "step", "line", "action", "variables", "changedVars", "arrays", "graphs",
    "callStack", "consoleOutput", "inputConsumed",
  ]);
  assert.equal(step.consoleOutput, "7");
  assert.deepEqual(step.arrays[0].data, [1, 7]);
});

test("C++ subset traces strings, doubles, 2D arrays, containers and recursion", () => {
  const program = traceSource(`#include <bits/stdc++.h>
using namespace std;
long long factorial(int n) { if (n <= 1) return 1; return n * factorial(n - 1); }
int main() {
  string label = "answer=";
  double scale = 2.5;
  int grid[2][2]; grid[1][0] = factorial(4);
  queue<int> q; q.push(grid[1][0]);
  stack<int> s; s.push(q.front());
  cout << label << s.top() << "," << scale;
}`, "", "cpp");
  const last = program.trace.at(-1);
  assert.equal(last.consoleOutput, "answer=24,2.5");
  assert.deepEqual(last.arrays.find((array) => array.name === "grid").data, [[null, null], [24, null]]);
  assert.ok(program.trace.some((step) => step.callStack.length >= 4));
});

test("JavaScript functions, recursion and 2D arrays produce interactive steps", () => {
  const program = traceSource(`
function sum(n) { if (n <= 0) return 0; return n + sum(n - 1); }
const grid = [[1, 2], [3, 4]];
grid[1][0] = sum(3);
console.log(grid[1][0]);`, "", "javascript");
  assert.equal(program.trace.at(-1).consoleOutput, "6\n");
  const matrix = program.trace.at(-1).arrays.find((array) => array.name === "grid");
  assert.equal(matrix.type, "2D");
  assert.deepEqual(matrix.data, [[1, 2], [6, 4]]);
  assert.ok(program.trace.some((step) => step.callStack.length >= 3));
});

test("JavaScript queue, stack and graph-shaped data are inferred without algorithm templates", () => {
  const program = traceSource(`
const edges = [[0, 1], [1, 2]];
const queue = [];
queue.push(0); queue.push(1); queue.shift();
const stack = []; stack.push(2); stack.pop();
let current = 1;
console.log(queue[0]);`, "", "javascript");
  const last = program.trace.at(-1);
  assert.equal(last.consoleOutput, "1\n");
  assert.deepEqual(last.graphs[0].edges, [[0, 1], [1, 2]]);
  assert.equal(last.graphs[0].current, 1);
});

test("safe JavaScript tracing blocks browser APIs and runaway loops", () => {
  for (const [source, pattern] of [
    ["fetch('https://example.com')", /not available in the safe simulator/],
    ["document.body", /has not been declared/],
    ["eval('2+2')", /not available in the safe simulator/],
    ["while (true) {}", /1,000 steps/],
  ]) assert.throws(() => traceSource(source, "", "javascript"), pattern);
});

test("pseudocode is translated line-for-line into the same universal trace", () => {
  const source = `LET values = [2, 4, 1]
LET total = 0
FOR i FROM 0 TO 2
  SET total = total + values[i]
END FOR
PRINT total`;
  const program = traceSource(source, "", "pseudocode");
  assert.equal(program.language, "pseudocode");
  assert.deepEqual(program.lines, source.split("\n"));
  assert.equal(program.trace.at(-1).consoleOutput, "7\n");
  assert.equal(program.trace.at(-1).line, 6);
});

test("every non-prefix simulator has a working built-in C++ trace", () => {
  const expected = {
    "binary-search": "3",
    dfs: "0 1 3 2 4 5",
    bfs: "0 1 2 3 4 5",
    dijkstra: "0 3 1 4 7",
  };
  for (const [id, example] of Object.entries(cppAlgorithmExamples)) {
    const program = traceSource(example.source, example.stdin, "cpp");
    assert.equal(program.trace.at(-1).consoleOutput.trim(), expected[id]);
    assert.ok(program.trace.length <= 1000);
    if (["dfs", "bfs", "dijkstra"].includes(id))
      assert.deepEqual(program.trace.at(-1).graphs[0].edges.length, id === "dijkstra" ? 6 : 5);
  }
});
