export function parseSearchInput(arrayText, targetText) {
  const parts = arrayText
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!parts.length || parts.length > 20)
    throw new Error("Enter between 1 and 20 sorted integers.");
  if (
    parts.some(
      (n) =>
        !/^-?\d+$/.test(n) ||
        !Number.isSafeInteger(Number(n)) ||
        Math.abs(Number(n)) > 1e6,
    )
  )
    throw new Error("Use whole numbers between −1,000,000 and 1,000,000.");
  const values = parts.map(Number);
  if (values.some((n, i) => i > 0 && n < values[i - 1]))
    throw new Error(
      "The array must be sorted in ascending order. Equal values are allowed.",
    );
  if (
    !/^-?\d+$/.test(targetText.trim()) ||
    !Number.isSafeInteger(Number(targetText)) ||
    Math.abs(Number(targetText)) > 1e6
  )
    throw new Error(
      "Enter a whole-number target between −1,000,000 and 1,000,000.",
    );
  return { values, target: Number(targetText) };
}
export function binarySearchFrames(values, target) {
  const frames = [];
  let lo = 0,
    hi = values.length - 1,
    comparisons = 0;
  const record = (line, explanation, extra = {}) =>
    frames.push({
      lo,
      hi,
      mid: null,
      result: null,
      comparisons,
      line,
      explanation,
      ...extra,
    });
  record(
    1,
    `Search for ${target} in the sorted array. The initial interval includes every element.`,
  );
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    comparisons++;
    record(3, `Inspect index ${mid}: its value is ${values[mid]}.`, { mid });
    if (values[mid] === target) {
      record(
        4,
        `Found ${target} at index ${mid} after ${comparisons} comparison${comparisons === 1 ? "" : "s"}.`,
        { mid, result: mid, done: true },
      );
      return frames;
    }
    if (values[mid] < target) {
      lo = mid + 1;
      record(
        5,
        `${values[mid]} is smaller than ${target}. Discard index ${mid} and everything to its left.`,
      );
    } else {
      hi = mid - 1;
      record(
        6,
        `${values[mid]} is larger than ${target}. Discard index ${mid} and everything to its right.`,
      );
    }
  }
  record(7, `The search interval is empty. ${target} is not in this array.`, {
    result: -1,
    done: true,
  });
  return frames;
}
