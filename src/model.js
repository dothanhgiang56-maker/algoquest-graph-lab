import { accepted, suites } from "./judge/suites.js";
import { learningQuests } from "./learning/quests.js";
import { evaluateAccountAchievements } from "./learning/achievements.js";
export const DATA = [2, 4, 1, 5, 3];
export const KEY = "algoquest:v1";
export const challenges = [
  {
    id: "range",
    title: "Range Sum",
    difficulty: "Easy",
    xp: 50,
    bytes: 100,
    description: "Find the sum of a single range using a prefix array.",
    task: "Read an array and an inclusive range [l, r]. Use a prefix array to calculate the sum of every element in that range.",
    examples: ["[2..4] → 9"],
    hint: "Subtract the prefix before l from the prefix at r. If l is zero, use pre[r] directly.",
  },
  {
    id: "queries",
    title: "Multiple Range Queries",
    difficulty: "Medium",
    xp: 75,
    bytes: 150,
    description: "Answer three range queries with one prefix array.",
    task: "Build a prefix array once. Use it to answer all q inclusive range queries for the input array, in their original order.",
    examples: ["[0..2] → 7", "[1..3] → 10", "[3..4] → 8"],
    hint: "For a range that begins at index 0, use pre[r] directly.",
  },
  {
    id: "subarray",
    title: "Subarray Sum",
    difficulty: "Hard",
    xp: 125,
    bytes: 200,
    description: "Count the contiguous subarrays with a target sum.",
    task: "Read an array and a target k. Count all nonempty contiguous subarrays whose elements add up to k.",
    examples: ["[0..1] → 2 + 4 = 6", "[2..3] → 1 + 5 = 6", "Count → 2"],
    hint: "Start a frequency table with one empty prefix of sum 0. For each running sum s, count earlier prefixes equal to s − k.",
  },
]
  .map((q) => ({
    ...q,
    algorithm: "prefix-sum",
    inputFormat: suites[q.id].format,
    outputFormat:
      q.id === "queries"
        ? "Print one integer sum per query."
        : "Print a single integer answer.",
    constraints:
      "1 ≤ n ≤ 1000; −1,000,000,000 ≤ A[i], target ≤ 1,000,000,000. Use 64-bit integers. Query indices are valid and 0-based; l ≤ r. For Multiple Range Queries: 1 ≤ q ≤ 1000.",
    sampleInput: suites[q.id].cases[0][1],
    sampleOutput: suites[q.id].cases[0][2],
    behavior:
      "Your C++ solution must pass every test, including negative values, boundary cases and large totals.",
  }))
  .concat(learningQuests);
export const items = [
  { id: "avatar", title: "Pixel Avatar", price: 100 },
  { id: "theme", title: "Neon Code Theme", price: 150 },
  { id: "badge", title: "Golden Prefix Badge", price: 200 },
];
export const code = [
  "sum = 0",
  "for i from 0 to 4:",
  "    sum = sum + A[i]",
  "    pre[i] = sum",
  "answer = pre[4] - pre[1]",
];

function buildSnapshots() {
  let sum = 0;
  const pre = Array(DATA.length).fill(null);
  const snapshots = [];
  const record = (i, activeLine, explanation) =>
    snapshots.push({
      i,
      currentValue: DATA[i] ?? null,
      sum,
      pre: [...pre],
      activeLine,
      explanation,
    });
  record(null, 1, "Start with a running sum of 0 and an empty prefix array.");
  DATA.forEach((value, i) => {
    record(i, 2, `Select A[${i}] = ${value}.`);
    const previous = sum;
    sum += value;
    record(
      i,
      3,
      `Add the current value to the running sum: ${previous} + ${value} = ${sum}.`,
    );
    pre[i] = sum;
    record(
      i,
      4,
      `Write ${sum} into pre[${i}]. This is the total through index ${i}.`,
    );
  });
  record(
    4,
    5,
    "Remove the first two elements from the total to isolate indices 2 through 4.",
  );
  return snapshots;
}
export const snapshots = buildSnapshots();
export const emptyState = () => ({
  xp: 0,
  bytes: 0,
  completed: {},
  owned: [],
  achievement: null,
  achievements: {},
});

export function readProgress() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (
      !s ||
      !Number.isInteger(s.xp) ||
      !Number.isInteger(s.bytes) ||
      !s.completed ||
      typeof s.completed !== "object" ||
      !Array.isArray(s.owned)
    )
      return emptyState();
    const done = challenges.filter((q) => Object.hasOwn(s.completed, q.id));
    const owned = items.filter((item) => s.owned.includes(item.id));
    if (
      Object.keys(s.completed).length !== done.length ||
      s.owned.length !== owned.length ||
      done.some((q) => !Number.isFinite(Date.parse(s.completed[q.id]))) ||
      s.xp !== done.reduce((n, q) => n + q.xp, 0) ||
      s.bytes < 0 ||
      s.bytes !==
        done.reduce((n, q) => n + q.bytes, 0) -
          owned.reduce((n, item) => n + item.price, 0)
    )
      return emptyState();
    const achievements = evaluateAccountAchievements(s.completed, challenges);
    return {
      ...s,
      achievements,
      achievement: achievements["prefix-explorer"]
        ? s.achievement || {
            title: "Prefix Explorer",
            unlockedAt: achievements["prefix-explorer"],
          }
        : null,
    };
  } catch {
    return emptyState();
  }
}

export async function changeProgress(action, id, attempt) {
  const update = () => {
    const previous = readProgress();
    if (action === "reset") {
      localStorage.removeItem(KEY);
      return { state: emptyState(), changed: true };
    }
    let state = previous;
    let unlocked = false;
    const graded =
      action === "submit" && challenges.some((q) => q.id === id) && attempt;
    if (graded)
      state = {
        ...previous,
        attempts: { ...previous.attempts, [id]: attempt },
      };
    const awarded = Boolean(
      graded && !Object.hasOwn(previous.completed, id) && accepted(id, attempt),
    );
    if (awarded) {
      const q = challenges.find((quest) => quest.id === id);
      if (q) {
        const completed = {
          ...previous.completed,
          [id]: new Date().toISOString(),
        };
        const achievements = evaluateAccountAchievements(completed, challenges);
        unlocked = Object.keys(achievements).filter(
          (id) => !previous.achievements[id],
        );
        const achievement =
          previous.achievement ||
          (achievements["prefix-explorer"]
            ? {
                title: "Prefix Explorer",
                unlockedAt: achievements["prefix-explorer"],
              }
            : null);
        state = {
          ...state,
          completed,
          xp: previous.xp + q.xp,
          bytes: previous.bytes + q.bytes,
          achievement,
          achievements,
        };
      }
    } else if (action === "redeem" && !previous.owned.includes(id)) {
      const item = items.find((item) => item.id === id);
      if (item && previous.bytes >= item.price)
        state = {
          ...previous,
          bytes: previous.bytes - item.price,
          owned: [...previous.owned, id],
        };
    }
    if (state !== previous) localStorage.setItem(KEY, JSON.stringify(state));
    return { state, changed: state !== previous, unlocked, awarded };
  };
  return navigator.locks ? navigator.locks.request(KEY, update) : update();
}
