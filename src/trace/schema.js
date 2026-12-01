export const MAX_STEPS = 1000;

const clone = (value) =>
  typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

function graphFromCollections(collections, variables) {
  for (const [name, value] of Object.entries(collections)) {
    if (!/(?:edge|graph)/i.test(name) || !Array.isArray(value) || !value.length) continue;
    if (value.every((edge) => Array.isArray(edge) && edge.length >= 2 && edge.slice(0, 2).every(Number.isInteger))) {
      const edges = value.map((edge) => edge.slice(0, 2));
      const explicitNodes = Object.entries(collections).find(([key, items]) => /nodes?/i.test(key) && Array.isArray(items) && items.every(Number.isInteger))?.[1];
      const nodes = explicitNodes || [...new Set(edges.flat())].sort((a, b) => a - b);
      const visited = Object.entries(collections).find(([key, items]) => /visited/i.test(key) && Array.isArray(items) && items.every(Number.isInteger))?.[1] || [];
      const current = variables.current ?? variables.node ?? variables.u ?? null;
      return [{ name, nodes, edges, visited, current }];
    }
  }
  return [];
}

export function makeTraceStep({
  step,
  line,
  action,
  variables = {},
  changedVars = [],
  collections = {},
  highlights = {},
  graphs,
  callStack = [],
  consoleOutput = "",
  inputConsumed = 0,
}) {
  const arrays = Object.entries(collections).map(([name, data]) => ({
    name,
    type: Array.isArray(data?.[0]) ? "2D" : "1D",
    data: clone(data),
    highlights: [...new Set(highlights[name] || [])],
  }));
  return {
    step,
    line,
    action,
    variables: clone(variables),
    changedVars: [...new Set(changedVars)],
    arrays,
    graphs: graphs ? clone(graphs) : graphFromCollections(collections, variables),
    callStack: [...callStack],
    consoleOutput,
    inputConsumed,
  };
}

export function normalizeCppTrace(program) {
  let previous = {};
  const trace = program.frames.map((frame, index) => {
    const collections = Object.fromEntries(frame.arrays);
    const variables = Object.fromEntries(frame.variables);
    const highlights = {};
    const changedVars = [];
    for (const access of frame.accesses) {
      if (access.write) changedVars.push(access.id);
      if (access.index !== null && access.index !== undefined)
        (highlights[access.id] ||= []).push(access.index);
    }
    for (const [name, value] of Object.entries({ ...variables, ...collections }))
      if (JSON.stringify(previous[name]) !== JSON.stringify(value)) changedVars.push(name);
    const step = makeTraceStep({
      step: index + 1,
      line: frame.activeLine,
      action: frame.explanation,
      variables,
      changedVars,
      collections,
      highlights,
      callStack: frame.callStack || ["main()"],
      consoleOutput: frame.output,
      inputConsumed: frame.consumed,
    });
    previous = clone({ ...variables, ...collections });
    return step;
  });
  return { ...program, language: "cpp", trace, frames: trace };
}

export function assertTrace(trace) {
  if (!Array.isArray(trace) || !trace.length)
    throw new Error("The program did not produce any executable steps.");
  if (trace.length > MAX_STEPS)
    throw new Error(`Trace exceeds ${MAX_STEPS.toLocaleString()} steps.`);
  trace.forEach((item, index) => {
    if (item.step !== index + 1 || !Number.isInteger(item.line) || item.line < 1)
      throw new Error("The execution trace is not valid.");
  });
  return trace;
}
