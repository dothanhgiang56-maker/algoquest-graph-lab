import { parseProgram, TraceError } from "./parser.js";

// Snapshots share immutable array values. A write replaces only the array it
// changes, so stepping back also restores the exact earlier memory and output.
export function traceProgram(source, stdin = "") {
  source = source.replace(/\r\n?/g, "\n");
  const { statements, hasMain } = parseProgram(source);
  if (stdin.length > 8000)
    throw new Error("Use at most 8,000 characters of input.");
  const input = stdin.trim() ? stdin.trim().split(/\s+/) : [];
  const scopes = [new Map()],
    frames = [];
  let output = "",
    consumed = 0,
    accesses = [],
    operations = 0;
  const fail = (node, message) => {
    throw new TraceError(node.line, message);
  };
  function integer(value, node) {
    if (!Number.isSafeInteger(value))
      fail(node, "Expected an integer within JavaScript's safe integer range.");
    return value === 0 ? 0 : value;
  }
  function finite(value, node) {
    if (!Number.isFinite(value))
      fail(node, "Floating-point result is not finite.");
    return value;
  }
  function convert(value, type, node) {
    return type === "bool"
      ? Number(Boolean(value))
      : integer(Math.trunc(value), node);
  }
  function lookup(id, node) {
    for (let i = scopes.length - 1; i >= 0; i--)
      if (scopes[i].has(id)) return scopes[i].get(id);
    fail(node, `Variable '${id}' has not been declared.`);
  }
  function record(node, explanation) {
    if (frames.length >= 1500)
      fail(
        node,
        "Trace exceeds 1,500 steps. Use a smaller input or check the loop condition.",
      );
    const visible = new Map(scopes.flatMap((scope) => [...scope]));
    if (visible.size > 64) fail(node, "Display up to 64 variables at a time.");
    const arrays = [],
      variables = [];
    for (const [id, entry] of visible) {
      (Array.isArray(entry.value) ? arrays : variables).push([id, entry.value]);
    }
    frames.push({
      activeLine: node.line,
      explanation,
      arrays,
      variables,
      accesses,
      output,
      consumed,
    });
    accesses = [];
  }
  function address(node) {
    if (!["name", "cell"].includes(node.kind))
      fail(node, "Expected a variable or indexed array cell.");
    const entry = lookup(node.id, node);
    if (node.kind === "name") {
      if (Array.isArray(entry.value))
        fail(node, `Use an index for ${node.id}.`);
      return { entry, index: null, id: node.id, label: node.id };
    }
    if (!Array.isArray(entry.value))
      fail(node, `${node.id} is not an array or vector.`);
    if (node.index.floating)
      fail(node, "An array index must be an integer expression.");
    const index = numeric(node.index);
    if (index < 0 || index >= entry.value.length)
      fail(
        node,
        `Index ${index} is outside ${node.id} (length ${entry.value.length}).`,
      );
    return { entry, index, id: node.id, label: `${node.id}[${index}]` };
  }
  function read(ref, node) {
    const value =
      ref.index === null ? ref.entry.value : ref.entry.value[ref.index];
    if (value === null) fail(node, `${ref.label} has not been initialized.`);
    if (ref.index !== null)
      accesses.push({ id: ref.id, index: ref.index, write: false });
    return value;
  }
  function write(ref, value, node) {
    if (ref.entry.constant)
      fail(node, `${ref.id} is const and cannot be changed.`);
    const stored = convert(value, ref.entry.type, node);
    if (ref.index === null) ref.entry.value = stored;
    else {
      const copy = [...ref.entry.value];
      copy[ref.index] = stored;
      ref.entry.value = copy;
    }
    accesses.push({ id: ref.id, index: ref.index, write: true });
    return stored;
  }
  function arithmetic(op, a, b, node, floating) {
    if (op === "%" && floating)
      fail(node, "Remainder requires integer operands.");
    if ((op === "/" || op === "%") && b === 0) fail(node, "Division by zero.");
    const check = floating ? finite : integer;
    switch (op) {
      case "+":
        return check(a + b, node);
      case "-":
        return check(a - b, node);
      case "*":
        return check(a * b, node);
      case "/":
        return check(floating ? a / b : Math.trunc(a / b), node);
      case "%":
        return integer(a % b, node);
      case "==":
        return Number(a === b);
      case "!=":
        return Number(a !== b);
      case "<":
        return Number(a < b);
      case "<=":
        return Number(a <= b);
      case ">":
        return Number(a > b);
      case ">=":
        return Number(a >= b);
      default:
        fail(node, `Unsupported operator '${op}'.`);
    }
  }
  function argumentsOf(node, count) {
    if (node.args.length !== count)
      fail(node, `${node.method ?? node.id} expects ${count} argument(s).`);
  }
  function collection(node) {
    const entry = lookup(node.id, node);
    if (!entry.vector)
      fail(node, `${node.id} must be a vector for this operation.`);
    return entry;
  }
  function numeric(node) {
    if (++operations > 200000)
      fail(node, "Too many operations. Try a smaller example.");
    switch (node.kind) {
      case "literal":
        return node.floating
          ? finite(node.value, node)
          : integer(node.value, node);
      case "intCast": {
        const value = Math.trunc(numeric(node.arg));
        if (value < -2147483648 || value > 2147483647)
          fail(node, "Value is outside the range of int.");
        return integer(value, node);
      }
      case "name":
      case "cell":
        return read(address(node), node);
      case "unary": {
        const v = numeric(node.arg);
        return node.op === "!" ? Number(!v) : node.op === "-" ? -v : v;
      }
      case "binary": {
        const a = numeric(node.left);
        if (node.op === "&&") return Number(Boolean(a && numeric(node.right)));
        if (node.op === "||") return Number(Boolean(a || numeric(node.right)));
        return arithmetic(
          node.op,
          a,
          numeric(node.right),
          node,
          node.left.floating || node.right.floating,
        );
      }
      case "ternary":
        return numeric(numeric(node.condition) ? node.yes : node.no);
      case "method": {
        if (node.method !== "size")
          fail(node, "push_back must be a separate statement.");
        argumentsOf(node, 0);
        return collection(node).value.length;
      }
      case "call": {
        if (node.id === "swap")
          fail(node, "swap must be a separate statement.");
        argumentsOf(node, ["abs", "sqrt"].includes(node.id) ? 1 : 2);
        const value = Math[node.id](...node.args.map(numeric));
        return node.floating ? finite(value, node) : integer(value, node);
      }
      default:
        fail(
          node,
          "Use a numeric expression here. Text literals are supported in cout.",
        );
    }
  }
  function lengthOf(size, node) {
    if (!Number.isInteger(size) || size < 0 || size > 128)
      fail(node, "Array or vector length must be between 0 and 128.");
    return size;
  }
  function declare(node) {
    const scope = scopes.at(-1),
      messages = [];
    const global = hasMain && scopes.length === 1;
    for (const { id, array, size, init, fill } of node.entries) {
      if (scope.has(id))
        fail(node, `'${id}' is already declared in this scope.`);
      const convertValue = (value) => convert(value, node.type, node);
      let value;
      if (array || node.vector) {
        if (init && !Array.isArray(init))
          fail(node, "Initialize this collection with a brace list.");
        if (array && !size && !init?.length)
          fail(node, "Specify an array length or initial values.");
        if (size?.floating)
          fail(
            node,
            "An array or vector length must be an integer expression.",
          );
        const length = lengthOf(
          size ? numeric(size) : (init?.length ?? 0),
          node,
        );
        if (init && init.length > length)
          fail(node, "There are more initializers than array cells.");
        const initial = fill
          ? convertValue(numeric(fill))
          : node.vector || init || global
            ? 0
            : null;
        value = Array(length).fill(initial);
        init?.forEach((expr, i) => {
          value[i] = convertValue(numeric(expr));
        });
        messages.push(
          `Create ${id} with ${length} cell${length === 1 ? "" : "s"}.`,
        );
      } else {
        if (Array.isArray(init) && init.length > 1)
          fail(node, "A scalar takes a single value.");
        if (!init && node.constant)
          fail(node, "Initialize a const variable when declaring it.");
        value = Array.isArray(init)
          ? convertValue(init.length ? numeric(init[0]) : 0)
          : init
            ? convertValue(numeric(init))
            : global
              ? 0
              : null;
        messages.push(
          value === null ? `Declare ${id}.` : `Set ${id} = ${value}.`,
        );
      }
      scope.set(id, {
        value,
        type: node.type,
        constant: node.constant,
        vector: node.vector,
      });
      accesses.push({ id, index: null, write: true });
    }
    record(node, messages.join(" "));
  }
  function runScope(callback) {
    scopes.push(new Map());
    try {
      return callback();
    } finally {
      scopes.pop();
    }
  }
  function sequence(nodes) {
    for (const node of nodes) {
      const flow = execute(node);
      if (flow) return flow;
    }
  }
  function test(node, condition) {
    const result = condition ? Boolean(numeric(condition)) : true;
    record(condition ?? node, `The ${node.kind} condition is ${result}.`);
    return result;
  }
  function iteration(node) {
    return runScope(() => {
      if (node.init) execute(node.init);
      while (test(node, node.condition)) {
        const flow = runScope(() => execute(node.body));
        if (flow === "return") return flow;
        if (flow === "break") break;
        if (node.increment) execute(node.increment);
      }
    });
  }
  function execute(node) {
    switch (node.kind) {
      case "empty":
        return;
      case "main":
        return runScope(() => sequence(node.body.statements));
      case "block":
        return runScope(() => sequence(node.statements));
      case "declare":
        declare(node);
        return;
      case "assign": {
        const ref = address(node.target);
        const value =
          node.op === "="
            ? numeric(node.right)
            : arithmetic(
                node.op[0],
                read(ref, node),
                numeric(node.right),
                node,
                node.right.floating,
              );
        record(node, `Write ${write(ref, value, node)} to ${ref.label}.`);
        return;
      }
      case "if": {
        const branch = test(node, node.condition) ? node.yes : node.no;
        if (branch) return runScope(() => execute(branch));
        return;
      }
      case "for":
      case "while":
        return iteration(node);
      case "break":
      case "continue":
        record(
          node,
          node.kind === "break"
            ? "Leave this loop."
            : "Continue to the next iteration.",
        );
        return node.kind;
      case "return":
        record(
          node,
          `Return ${convert(numeric(node.value), "int", node)} from main.`,
        );
        return "return";
      case "cout": {
        const text = node.args
          .map((arg) => (arg.kind === "text" ? arg.value : numeric(arg)))
          .join("");
        if (output.length + text.length > 8000)
          fail(node, "Output exceeds 8,000 characters.");
        output += text;
        record(node, "Write to standard output.");
        return;
      }
      case "cin": {
        const messages = [];
        for (const arg of node.args) {
          const ref = address(arg),
            token = input[consumed];
          if (token === undefined)
            fail(node, `Add an integer to Standard input for ${ref.label}.`);
          if (!/^[+-]?\d+$/.test(token))
            fail(node, `Expected an integer input, found '${token}'.`);
          consumed++;
          messages.push(
            `Read ${write(ref, integer(Number(token), node), node)} into ${ref.label}.`,
          );
        }
        record(node, messages.join(" "));
        return;
      }
      case "evaluate": {
        const call = node.target;
        if (call.kind === "call" && call.id === "swap") {
          argumentsOf(call, 2);
          const a = address(call.args[0]),
            b = address(call.args[1]);
          const first = read(a, node),
            second = read(b, node);
          write(a, second, node);
          write(b, first, node);
          record(node, `Swap ${a.label} and ${b.label}.`);
        } else if (call.kind === "method" && call.method === "push_back") {
          argumentsOf(call, 1);
          const entry = collection(call);
          if (entry.constant) fail(node, `${call.id} is const.`);
          lengthOf(entry.value.length + 1, node);
          const v = numeric(call.args[0]);
          entry.value = [...entry.value, convert(v, entry.type, node)];
          accesses.push({
            id: call.id,
            index: entry.value.length - 1,
            write: true,
          });
          record(node, `Append ${entry.value.at(-1)} to ${call.id}.`);
        } else {
          const value = numeric(call);
          record(node, `Evaluate the expression to ${value}.`);
        }
        return;
      }
    }
  }
  sequence(statements);
  if (!frames.length) throw new Error("Add an executable statement to trace.");
  return { source, stdin, lines: source.split("\n"), frames };
}
