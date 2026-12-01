import { parseProgram, TraceError } from "./parser.js";
import { MAX_STEPS } from "../trace/schema.js";

// Snapshots share immutable array values. A write replaces only the array it
// changes, so stepping back also restores the exact earlier memory and output.
export function traceProgram(source, stdin = "") {
  source = source.replace(/\r\n?/g, "\n");
  const { statements, hasMain, functions = [] } = parseProgram(source);
  if (stdin.length > 8000)
    throw new Error("Use at most 8,000 characters of input.");
  const input = stdin.trim() ? stdin.trim().split(/\s+/) : [];
  const scopes = [new Map()],
    frames = [];
  let output = "",
    consumed = 0,
    accesses = [],
    operations = 0;
  const functionMap = new Map(functions.map((fn) => [fn.id, fn])),
    callStack = [];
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
    if (type === "bool") return Number(Boolean(value));
    if (type === "string") return String(value);
    if (type === "double") return finite(Number(value), node);
    return integer(Math.trunc(Number(value)), node);
  }
  function lookup(id, node) {
    for (let i = scopes.length - 1; i >= 0; i--)
      if (scopes[i].has(id)) return scopes[i].get(id);
    fail(node, `Variable '${id}' has not been declared.`);
  }
  function record(node, explanation) {
    if (frames.length >= MAX_STEPS)
      fail(
        node,
        `Trace exceeds ${MAX_STEPS.toLocaleString()} steps. Use a smaller input or check the loop condition.`,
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
      callStack: [...callStack],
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
    const indices = (node.indices || [node.index]).map((indexNode) => {
      if (indexNode.floating) fail(node, "An array index must be an integer expression.");
      return numeric(indexNode);
    });
    let target = entry.value;
    for (const index of indices) {
      if (!Array.isArray(target) || index < 0 || index >= target.length)
        fail(node, `Index ${index} is outside ${node.id}.`);
      target = target[index];
    }
    return { entry, index: indices[0], indices, id: node.id, label: `${node.id}${indices.map((index) => `[${index}]`).join("")}` };
  }
  function read(ref, node) {
    const value =
      ref.index === null ? ref.entry.value : ref.indices.reduce((value, index) => value[index], ref.entry.value);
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
      const copy = structuredClone(ref.entry.value);
      let target = copy;
      for (const index of ref.indices.slice(0, -1)) target = target[index];
      target[ref.indices.at(-1)] = stored;
      ref.entry.value = copy;
    }
    accesses.push({ id: ref.id, index: ref.index, write: true });
    return stored;
  }
  function arithmetic(op, a, b, node, floating) {
    if (op === "+" && (typeof a === "string" || typeof b === "string"))
      return String(a) + String(b);
    if ((typeof a !== "number" || typeof b !== "number") && !["==", "!=", "<", "<=", ">", ">="].includes(op))
      fail(node, `Operator '${op}' requires numeric operands.`);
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
    if (!entry.container)
      fail(node, `${node.id} must be a vector, queue or stack for this operation.`);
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
      case "text":
        return node.value;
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
        if (!["size", "front", "back", "top", "empty"].includes(node.method))
          fail(node, `${node.method} must be a separate statement.`);
        argumentsOf(node, 0);
        const entry = collection(node);
        if (node.method === "size") return entry.value.length;
        if (node.method === "empty") return Number(entry.value.length === 0);
        if (!entry.value.length) fail(node, `${node.id} is empty.`);
        if (node.method === "front") return entry.value[0];
        return entry.value.at(-1);
      }
      case "call": {
        if (node.id === "swap")
          fail(node, "swap must be a separate statement.");
        if (["min", "max", "abs", "pow", "sqrt"].includes(node.id)) {
          argumentsOf(node, ["abs", "sqrt"].includes(node.id) ? 1 : 2);
          const value = Math[node.id](...node.args.map(numeric));
          return node.floating ? finite(value, node) : integer(value, node);
        }
        const fn = functionMap.get(node.id);
        if (!fn) fail(node, `Function '${node.id}' is outside the supported C++ subset.`);
        if (fn.params.length !== node.args.length)
          fail(node, `${node.id} expects ${fn.params.length} argument(s).`);
        if (callStack.length >= 64) fail(node, "Maximum call depth of 64 exceeded.");
        const args = node.args.map(numeric);
        callStack.push(`${node.id}(${args.join(", ")})`);
        try {
          const result = runScope(() => {
            fn.params.forEach((parameter, index) => {
              scopes.at(-1).set(parameter.id, { value: convert(args[index], parameter.type, node), type: parameter.type, constant: false, vector: false });
            });
            record(node, `Call ${node.id}().`);
            return execute(fn.body);
          });
          if (result?.kind !== "return")
            return fn.returnType === "void" ? 0 : fail(node, `${node.id}() finished without returning a value.`);
          if (fn.returnType === "void") return 0;
          return convert(result.value, fn.returnType, node);
        } finally { callStack.pop(); }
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
    for (const { id, array, sizes = [], size, init, fill } of node.entries) {
      if (scope.has(id))
        fail(node, `'${id}' is already declared in this scope.`);
      const convertValue = (value) => convert(value, node.type, node);
      let value;
      if (array || node.container) {
        if (init && !Array.isArray(init))
          fail(node, "Initialize this collection with a brace list.");
        if (array && !size && !init?.length)
          fail(node, "Specify an array length or initial values.");
        if (size?.floating)
          fail(
            node,
            "An array or vector length must be an integer expression.",
          );
        const dimensions = sizes.length
          ? sizes.map((dimension) => dimension ? lengthOf(numeric(dimension), node) : null)
          : [size ? lengthOf(numeric(size), node) : (init?.length ?? 0)];
        if (dimensions.length === 1 && dimensions[0] === null && init)
          dimensions[0] = init.length;
        if (dimensions.some((dimension) => dimension === null)) fail(node, "Specify every array dimension.");
        if (dimensions.length > 2) fail(node, "Display one-dimensional or two-dimensional arrays.");
        const length = dimensions[0];
        if (dimensions.reduce((total, dimension) => total * dimension, 1) > 1024)
          fail(node, "A two-dimensional array may contain at most 1,024 cells.");
        if (dimensions.length > 1 && init) fail(node, "Initialize a two-dimensional array with assignments in the simulator.");
        if (init && init.length > length)
          fail(node, "There are more initializers than array cells.");
        const initial = fill
          ? convertValue(numeric(fill))
          : node.container || init || global
            ? 0
            : null;
        value = dimensions.length === 2
          ? Array.from({ length }, () => Array(dimensions[1]).fill(initial))
          : Array(length).fill(initial);
        init?.forEach((expr, i) => {
          value[i] = convertValue(numeric(expr));
        });
        messages.push(
          `Create ${id} with ${dimensions.join(" × ")} cell${dimensions.reduce((a, b) => a * b, 1) === 1 ? "" : "s"}.`,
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
        container: node.container || (node.vector ? "vector" : null),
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
        if (flow?.kind === "return") return flow;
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
        callStack.push("main()");
        try { return runScope(() => sequence(node.body.statements)); }
        finally { callStack.pop(); }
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
        {
          const value = node.value ? numeric(node.value) : undefined;
          record(node, value === undefined ? "Return from this function." : `Return ${value}.`);
          return { kind: "return", value };
        }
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
          let value;
          if (ref.entry.type === "string") value = token;
          else if (ref.entry.type === "double") {
            value = Number(token);
            if (!Number.isFinite(value)) fail(node, `Expected a number, found '${token}'.`);
          } else {
            if (!/^[+-]?\d+$/.test(token)) fail(node, `Expected an integer input, found '${token}'.`);
            value = integer(Number(token), node);
          }
          consumed++;
          messages.push(
            `Read ${write(ref, value, node)} into ${ref.label}.`,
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
        } else if (call.kind === "method" && ["push_back", "push"].includes(call.method)) {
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
        } else if (call.kind === "method" && call.method === "pop") {
          argumentsOf(call, 0);
          const entry = collection(call);
          if (entry.constant) fail(node, `${call.id} is const.`);
          if (!entry.value.length) fail(node, `${call.id} is empty.`);
          const removed = entry.container === "queue" ? entry.value[0] : entry.value.at(-1);
          entry.value = entry.container === "queue" ? entry.value.slice(1) : entry.value.slice(0, -1);
          accesses.push({ id: call.id, index: null, write: true });
          record(node, `Remove ${removed} from ${call.id}.`);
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
