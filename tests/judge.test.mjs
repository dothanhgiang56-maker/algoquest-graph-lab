import test from "node:test";
import assert from "node:assert/strict";
import { suites, compareOutput, accepted } from "../src/judge/suites.js";

test("published Prefix Sum outputs agree with direct enumeration", () => {
  for (const id of ["range", "queries", "subarray"]) {
    const suite = suites[id];
    for (const [name, input, expected] of suite.cases) {
      const tokens = input.trim().split(/\s+/).map(Number);
      const n = tokens.shift();
      const argument = id === "range" ? null : tokens.shift();
      const array = tokens.splice(0, n),
        answers = [];
      const sum = (l, r) =>
        array.slice(l, r + 1).reduce((total, x) => total + x, 0);
      if (id === "subarray") {
        let count = 0;
        for (let l = 0; l < n; l++)
          for (let r = l; r < n; r++) if (sum(l, r) === argument) count++;
        answers.push(count);
      } else {
        const q = id === "queries" ? argument : 1;
        for (let i = 0; i < q; i++)
          answers.push(sum(tokens.shift(), tokens.shift()));
      }
      assert.equal(tokens.length, 0);
      assert.equal(compareOutput(answers.join(" "), expected), "", name);
    }
  }
});

test("only a complete current suite with matching integer outputs earns credit", () => {
  assert.equal(compareOutput("  +00009\r\n", "9"), "");
  for (const text of ["", "9.0", "9x", "PASS 9", "8", "9 9"])
    assert.ok(compareOutput(text, "9"));
  const suite = suites.range;
  const rows = suite.cases.map((c) => ({ actual: c[2], reason: "" }));
  assert.equal(accepted("range", { rows, version: 1 }), true);
  assert.equal(accepted("range", { rows, version: 0 }), false);
  assert.equal(accepted("range", { rows: rows.slice(1), version: 1 }), false);
  rows[0].reason = "Runtime error";
  assert.equal(accepted("range", { rows, version: 1 }), false);
  rows[0] = { actual: "wrong", reason: "" };
  assert.equal(accepted("range", { rows, version: 1 }), false);
});
