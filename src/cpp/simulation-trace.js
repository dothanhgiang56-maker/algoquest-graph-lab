export function traceEvents(trace, algorithm, source, limit = 2500) {
  if (!trace) {
    throw new Error("The program ran without visualization steps. Include <algoquest_simulator.hpp> and call the " + algorithm + " visualization API.");
  }
  const rows = trace.trimEnd().split("\n");
  if (rows.length > limit) throw new Error(`The trace exceeds ${limit} steps.`);
  const lines = source.split("\n").length;
  return rows.map((row) => {
    let event;
    try { event = JSON.parse(row); } catch {}
    if (!Array.isArray(event) || !Number.isInteger(event[0]) || event[0] < 1 ||
        event[0] > lines || typeof event[1] !== "string") {
      throw new Error("The program emitted an invalid visualization record.");
    }
    return event;
  });
}
