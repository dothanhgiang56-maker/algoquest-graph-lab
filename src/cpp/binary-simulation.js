import { traceEvents } from "./simulation-trace.js";

export const binaryTemplate = String.raw`#include <algoquest_simulator.hpp>

int main() {
    int n, target;
    if (!(std::cin >> n >> target)) return 1;
    std::vector<int> a(n);
    for (int& value : a) std::cin >> value;

    int lo = 0, hi = n - 1, comparisons = 0;
    aq::viz::search(lo, hi, {}, comparisons);
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        aq::viz::search(lo, hi, mid, ++comparisons);
        if (a[mid] == target) {
            aq::viz::search(lo, hi, mid, comparisons, mid);
            std::cout << mid << '\n';
            return 0;
        }
        if (a[mid] < target) {
            lo = mid + 1;
            aq::viz::search(lo, hi, {}, comparisons);
        } else {
            hi = mid - 1;
            aq::viz::search(lo, hi, {}, comparisons);
        }
    }
    aq::viz::search(lo, hi, {}, comparisons, -1);
    std::cout << -1 << '\n';
}
`;

export function binaryInput({ values, target }) {
  return `${values.length} ${target}\n${values.join(" ")}`;
}

export function binaryFrames(trace, source, { values, target }) {
  const frames = [];
  const index = (value) => Number.isInteger(value) && value >= 0 && value < values.length;
  for (const [line, kind, lo, hi, mid, comparisons, result, note] of traceEvents(trace, "Binary Search", source)) {
    if (kind !== "search" || !Number.isInteger(lo) || lo < 0 || lo > values.length ||
        !(hi === -1 || index(hi)) || !(mid === null || index(mid)) ||
        !Number.isSafeInteger(comparisons) || comparisons < 0 ||
        !(result === null || result === -1 || index(result)) || typeof note !== "string") {
      throw new Error(`Invalid Binary Search visualization event on line ${line}.`);
    }
    const previous = frames.at(-1);
    let explanation = note;
    if (!explanation) {
      if (result === -1) explanation = `The program reported no match for ${target}.`;
      else if (result !== null) explanation = `The program reported index ${result} after ${comparisons} comparison${comparisons === 1 ? "" : "s"}.`;
      else if (mid !== null) explanation = `Inspect index ${mid}. Its value is ${values[mid]}.`;
      else if (!previous) explanation = `Search for ${target} in the sorted array.`;
      else if (lo > hi) explanation = "The search interval is empty.";
      else explanation = `Narrow the search interval to indices ${lo} through ${hi}.`;
    }
    frames.push({ lo, hi, mid, comparisons, result, line, explanation });
  }
  return frames;
}
