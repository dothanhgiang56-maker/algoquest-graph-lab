import test from "node:test";
import assert from "node:assert/strict";
import { traceProgram } from "../src/cpp/trace.js";

test("nested loops sort the actual input and earlier snapshots keep their original cells", () => {
  const { frames } = traceProgram(`int main() {
    int a[] = {3, 1, 2};
    for (int i = 2; i > 0; --i)
      for (int j = 0; j < i; ++j)
        if (a[j] > a[j+1]) swap(a[j], a[j+1]);
    for (int i = 0; i < 3; ++i) cout << a[i];
  }`);
  const swap = frames.find((f) => f.explanation.startsWith("Swap"));
  assert.equal(swap.activeLine, 5);
  assert.deepEqual(swap.arrays[0][1], [1, 3, 2]);
  assert.deepEqual(
    swap.accesses.filter((a) => a.write).map((a) => a.index),
    [0, 1],
  );
  assert.deepEqual(frames[0].arrays[0][1], [3, 1, 2]);
  assert.equal(frames.at(-1).output, "123");
});

test("input consumption and output belong to each snapshot", () => {
  const { frames } = traceProgram(
    "int x;\ncin >> x;\ncout << x;\nx += 2;\ncout << ' ' << x;",
    "-4",
  );
  assert.deepEqual(
    frames.map((f) => f.consumed),
    [0, 1, 1, 1, 1],
  );
  assert.deepEqual(
    frames.map((f) => f.output),
    ["", "", "-4", "-4", "-4 -2"],
  );
  assert.deepEqual(
    frames.map((f) => f.variables[0][1]),
    [null, -4, -4, -2, -2],
  );
});

test("the perfect-square program traces pow, an int cast, and either output branch", () => {
  const source = `int main(){
    int a,kt;
    cin>>a;
    kt=int(pow(a,0.5));
    if (pow(kt,2)==a) cout<<"YES";
    else cout<<"NO";
    return 0;
}`;
  for (const [input, root, answer] of [
    ["100\n1000", 10, "YES"],
    ["1000", 31, "NO"],
  ]) {
    const { frames } = traceProgram(source, input);
    const assignment = frames.findIndex((frame) => frame.activeLine === 4);
    assert.equal(Object.fromEntries(frames[assignment - 1].variables).kt, null);
    assert.equal(Object.fromEntries(frames[assignment].variables).kt, root);
    assert.equal(frames[assignment].output, "");
    assert.equal(frames.at(-1).consumed, 1);
    assert.equal(frames.at(-1).output, answer);
  }
});

test("floating-point intermediates preserve division semantics and truncate when converted to int", () => {
  const { frames } = traceProgram(`#include <cmath>
    int a = int(-std::sqrt(10));
    int b = std::pow(2, 3) / 3;
    cout << a << ' ' << b << ' ' << 5 / 2 << ' ' << 5. / 2
      << ' ' << (true ? 5 : .5) / 2 << ' ' << 5e-1;
  `);
  assert.equal(frames.at(-1).output, "-3 2 2 2.5 2.5 0.5");
});

test("vector updates, scopes, control flow and integer expression semantics", () => {
  const { frames } = traceProgram(`#include <bits/stdc++.h>
  using namespace std;
  int counts[3];
  int main(){
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    vector<int> v(2, 3);
    v.push_back(7);
    int x = 2, hits = 0;
    { int x = 9; counts[0] = x; }
    while(x > -4) { --x; if(x==0) continue; if(x==-3) break; ++hits; }
    cout << counts[0] << ' ' << hits << ' ' << (-5 / 2) << ' ' << (0 && (1/0)) << ' ' << (v.size()==3 ? v[2] : 0);
    return 0;
    cout << 999;
  }`);
  assert.equal(frames.at(-1).output, "9 3 -2 0 7");
});

test("invalid or oversized programs return actionable diagnostics", () => {
  for (const [source, pattern] of [
    ["int a[2];\na[2] = 5;", /Line 2: Index 2/],
    ["int a; cout << a;", /not been initialized/],
    ["int n; cin >> n;", /Standard input/],
    ["int a = 1 / 0;", /Division by zero/],
    ["int a = int(pow(-1, 0.5));", /not finite/],
    ["int a = int(2147483648.0);", /range of int/],
    ["cout << 5.0 % 2;", /Remainder requires integer operands/],
    ["while (true) {}", /1,000 steps/],
    ["int a[999999999];", /128/],
    ["int n = 9007199254740992;", /safe integer/],
    ["int a = ;", /Line 1:/],
    ["int a=1; unknown(a);", /outside the supported/],
    ["const int n=3; n++;", /const/],
  ])
    assert.throws(() => traceProgram(source), pattern);
});
