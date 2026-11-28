import { learningSuites } from "../learning/quests.js";
// All cases are public. Increment the suite version when its contract or cases change.
export const suites = {
  ...learningSuites,
  range: {
    version: 1,
    format:
      "Read n, then n integers, then l and r. Print the inclusive sum from index l through r (0-based).",
    cases: [
      ["Course example", "5\n2 4 1 5 3\n2 4", "9"],
      ["Single element", "1\n-7\n0 0", "-7"],
      ["Whole array", "6\n2 -4 0 7 -3 1\n0 5", "3"],
      ["Interior range", "5\n9 -3 -2 0 6\n1 3", "-5"],
      [
        "64-bit sum",
        "4\n1000000000 1000000000 1000000000 -1\n0 2",
        "3000000000",
      ],
    ],
  },
  queries: {
    version: 1,
    format:
      "Read n and q, then n integers, then q pairs l r (0-based, inclusive). Print one sum per query, in input order.",
    cases: [
      ["Course example", "5 3\n2 4 1 5 3\n0 2\n1 3\n3 4", "7\n10\n8"],
      ["Repeated query", "1 2\n-6\n0 0\n0 0", "-6\n-6"],
      ["Zeros and cancellation", "4 3\n0 -2 2 0\n0 3\n1 1\n2 3", "0\n-2\n2"],
      [
        "Queries out of order",
        "5 4\n3 1 -5 2 4\n4 4\n0 4\n2 3\n0 0",
        "4\n5\n-3\n3",
      ],
      [
        "64-bit totals",
        "3 2\n1000000000 1000000000 1000000000\n0 2\n1 2",
        "3000000000\n2000000000",
      ],
    ],
  },
  subarray: {
    version: 1,
    format:
      "Read n and target k, then n integers. Print the number of nonempty contiguous subarrays whose sum equals k.",
    cases: [
      ["Course example", "5 6\n2 4 1 5 3", "2"],
      ["No match", "3 7\n1 1 1", "0"],
      ["Overlapping zero sums", "4 0\n0 0 0 0", "10"],
      ["Negative target", "4 -2\n-2 1 -1 -2", "4"],
      ["Single match", "1 8\n8", "1"],
    ],
  },
};

export function compareOutput(actual, expected) {
  const tokens = (s) => (s.trim() ? s.trim().split(/\s+/) : []);
  const got = tokens(actual),
    wanted = tokens(expected);
  if (got.length !== wanted.length)
    return `Expected ${wanted.length} integer(s), received ${got.length} token(s).`;
  for (let i = 0; i < wanted.length; i++) {
    if (!/^[+-]?\d+$/.test(got[i])) return `Token ${i + 1} is not an integer.`;
    if (BigInt(got[i]) !== BigInt(wanted[i]))
      return `Answer ${i + 1} differs from the expected value.`;
  }
  return "";
}

export function accepted(id, attempt) {
  const suite = suites[id];
  return (
    suite &&
    attempt?.version === suite.version &&
    attempt.rows?.length === suite.cases.length &&
    suite.cases.every(
      (c, i) =>
        attempt.rows[i]?.reason === "" &&
        typeof attempt.rows[i].actual === "string" &&
        !compareOutput(attempt.rows[i].actual, c[2]),
    )
  );
}
