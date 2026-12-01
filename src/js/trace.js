import { parse } from "acorn";
import { MAX_STEPS, makeTraceStep } from "../trace/schema.js";

class JavaScriptTraceError extends Error {
  constructor(node, message) {
    const line = node?.loc?.start?.line || 1;
    super(`Line ${line}: ${message}`);
    this.line = line;
  }
}

const control = (kind, value) => ({ __control: kind, value });
const isControl = (value) => value?.__control;
const serializable = (value) => {
  if (value === undefined) return null;
  if (typeof value === "number" && !Number.isFinite(value)) return String(value);
  if (["number", "string", "boolean"].includes(typeof value) || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 128).map(serializable);
  return String(value);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function traceJavaScript(source, stdin = "") {
  if (source.length > 12000) throw new JavaScriptTraceError(null, "Use at most 12,000 characters of source.");
  if (stdin.length > 8000) throw new JavaScriptTraceError(null, "Use at most 8,000 characters of input.");
  let ast;
  try {
    ast = parse(source, { ecmaVersion: 2022, sourceType: "script", locations: true });
  } catch (error) {
    throw new JavaScriptTraceError({ loc: error.loc ? { start: error.loc } : null }, error.message.replace(/\s*\(\d+:\d+\)$/, ""));
  }

  const inputs = stdin.trim() ? stdin.trim().split(/\s+/) : [];
  const functions = new Map();
  const global = { values: new Map(), parent: null };
  let environment = global;
  let output = "";
  let consumed = 0;
  let operations = 0;
  let pendingHighlights = {};
  let previous = {};
  const callStack = [];
  const trace = [];

  const fail = (node, message) => { throw new JavaScriptTraceError(node, message); };
  const tick = (node) => {
    if (++operations > 100000) fail(node, "Too many operations. Try a smaller input.");
  };
  function find(name, node) {
    for (let scope = environment; scope; scope = scope.parent)
      if (scope.values.has(name)) return scope;
    fail(node, `Variable '${name}' has not been declared.`);
  }
  function visible() {
    const merged = new Map();
    const scopes = [];
    for (let scope = environment; scope; scope = scope.parent) scopes.unshift(scope);
    for (const scope of scopes) for (const [name, entry] of scope.values) merged.set(name, entry.value);
    const variables = {}, collections = {};
    for (const [name, value] of merged) {
      if (Array.isArray(value)) collections[name] = serializable(value);
      else variables[name] = serializable(value);
    }
    return { variables, collections };
  }
  function record(node, action) {
    if (trace.length >= MAX_STEPS)
      fail(node, `Trace exceeds ${MAX_STEPS.toLocaleString()} steps. Use a smaller input or check the loop condition.`);
    const { variables, collections } = visible();
    const combined = { ...variables, ...collections };
    const changedVars = Object.keys(combined).filter((name) => !same(previous[name], combined[name]));
    trace.push(makeTraceStep({
      step: trace.length + 1,
      line: node?.loc?.start?.line || 1,
      action,
      variables,
      changedVars,
      collections,
      highlights: pendingHighlights,
      callStack,
      consoleOutput: output,
      inputConsumed: consumed,
    }));
    previous = structuredClone(combined);
    pendingHighlights = {};
  }
  const withScope = (callback) => {
    const before = environment;
    environment = { values: new Map(), parent: before };
    try { return callback(); }
    finally { environment = before; }
  };
  function declare(name, value, constant, node) {
    if (environment.values.has(name)) fail(node, `'${name}' is already declared in this scope.`);
    environment.values.set(name, { value, constant });
  }
  function get(name, node) { return find(name, node).values.get(name).value; }
  function set(name, value, node) {
    const scope = find(name, node), entry = scope.values.get(name);
    if (entry.constant) fail(node, `${name} is const and cannot be changed.`);
    entry.value = value;
    return value;
  }
  function property(node) {
    if (!node.computed) return node.property.name;
    return evaluate(node.property);
  }
  function reference(node) {
    if (node.type === "Identifier")
      return { label: node.name, read: () => get(node.name, node), write: (v) => set(node.name, v, node) };
    if (node.type !== "MemberExpression") fail(node, "Expected an assignable variable or array cell.");
    const object = evaluate(node.object), key = property(node);
    if (!Array.isArray(object)) fail(node, "Only array elements can be assigned in the simulator.");
    if (!Number.isInteger(key) || key < 0 || key >= object.length) fail(node, `Array index ${key} is out of bounds.`);
    const root = node.object.type === "Identifier" ? node.object.name : null;
    if (root) (pendingHighlights[root] ||= []).push(key);
    return {
      label: `${root || "array"}[${key}]`,
      read: () => object[key],
      write: (value) => { object[key] = value; return value; },
    };
  }
  function binary(operator, left, right, node) {
    switch (operator) {
      case "+": return left + right;
      case "-": return left - right;
      case "*": return left * right;
      case "/": if (right === 0) fail(node, "Division by zero."); return left / right;
      case "%": if (right === 0) fail(node, "Division by zero."); return left % right;
      case "<": return left < right;
      case "<=": return left <= right;
      case ">": return left > right;
      case ">=": return left >= right;
      case "==": return left == right; // Deliberately mirrors user JavaScript.
      case "!=": return left != right;
      case "===": return left === right;
      case "!==": return left !== right;
      case "**": return left ** right;
      default: fail(node, `Operator '${operator}' is outside the supported JavaScript subset.`);
    }
  }
  function invoke(node) {
    const args = node.arguments.map(evaluate);
    if (node.callee.type === "Identifier") {
      const name = node.callee.name;
      if (["read", "input"].includes(name)) {
        if (args.length) fail(node, `${name}() does not take arguments.`);
        const token = inputs[consumed++];
        if (token === undefined) fail(node, `Add a value to Standard input for ${name}().`);
        return /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(token) ? Number(token) : token;
      }
      if (["Number", "String", "Boolean", "parseInt", "parseFloat"].includes(name)) {
        const converters = { Number, String, Boolean, parseInt, parseFloat };
        return converters[name](...args);
      }
      const fn = functions.get(name);
      if (!fn) fail(node, `Function '${name}' is not available in the safe simulator.`);
      if (callStack.length >= 64) fail(node, "Maximum call depth of 64 exceeded.");
      callStack.push(`${name}(${args.map((v) => JSON.stringify(v)).join(", ")})`);
      try {
        return withScope(() => {
          fn.params.forEach((parameter, index) => {
            if (parameter.type !== "Identifier") fail(parameter, "Use simple function parameters.");
            declare(parameter.name, args[index], false, parameter);
          });
          record(node, `Call ${name}().`);
          const result = execute(fn.body);
          return result?.__control === "return" ? result.value : undefined;
        });
      } finally { callStack.pop(); }
    }
    if (node.callee.type !== "MemberExpression") fail(node, "Unsupported function call.");
    if (node.callee.object.type === "Identifier" && node.callee.object.name === "console" && property(node.callee) === "log") {
      const text = args.map((value) => Array.isArray(value) ? JSON.stringify(value) : String(value)).join(" ") + "\n";
      if (output.length + text.length > 8000) fail(node, "Output exceeds 8,000 characters.");
      output += text;
      return undefined;
    }
    if (node.callee.object.type === "Identifier" && node.callee.object.name === "Math") {
      const method = property(node.callee);
      const allowed = new Set(["abs", "ceil", "floor", "round", "min", "max", "pow", "sqrt", "trunc"]);
      if (!allowed.has(method)) fail(node, `Math.${method} is not supported.`);
      return Math[method](...args);
    }
    const target = evaluate(node.callee.object), method = property(node.callee);
    if (!Array.isArray(target) || !["push", "pop", "shift", "unshift", "slice", "includes", "indexOf"].includes(method))
      fail(node, `Method '${method}' is not available in the safe simulator.`);
    return Array.prototype[method].apply(target, args);
  }
  function evaluate(node) {
    tick(node);
    switch (node.type) {
      case "Literal": return node.value;
      case "Identifier": return node.name === "undefined" ? undefined : get(node.name, node);
      case "ArrayExpression": return node.elements.map((item) => item ? evaluate(item) : null);
      case "UnaryExpression": {
        const value = evaluate(node.argument);
        if (node.operator === "!") return !value;
        if (node.operator === "-") return -value;
        if (node.operator === "+") return +value;
        if (node.operator === "typeof") return typeof value;
        fail(node, `Unary operator '${node.operator}' is not supported.`);
      }
      case "BinaryExpression": return binary(node.operator, evaluate(node.left), evaluate(node.right), node);
      case "LogicalExpression": {
        const left = evaluate(node.left);
        return node.operator === "&&" ? left && evaluate(node.right) : left || evaluate(node.right);
      }
      case "ConditionalExpression": return evaluate(node.test) ? evaluate(node.consequent) : evaluate(node.alternate);
      case "MemberExpression": {
        const object = evaluate(node.object), key = property(node);
        if (key === "length" && (Array.isArray(object) || typeof object === "string")) return object.length;
        if (!Array.isArray(object) && typeof object !== "string") fail(node, "Only array, string and .length access is supported.");
        if (!Number.isInteger(key) || key < 0 || key >= object.length) fail(node, `Index ${key} is out of bounds.`);
        if (node.object.type === "Identifier") (pendingHighlights[node.object.name] ||= []).push(key);
        return object[key];
      }
      case "AssignmentExpression": {
        const ref = reference(node.left), right = evaluate(node.right), current = node.operator === "=" ? undefined : ref.read();
        const value = node.operator === "=" ? right : binary(node.operator[0], current, right, node);
        return ref.write(value);
      }
      case "UpdateExpression": {
        const ref = reference(node.argument), before = ref.read(), after = before + (node.operator === "++" ? 1 : -1);
        ref.write(after); return node.prefix ? after : before;
      }
      case "CallExpression": return invoke(node);
      default: fail(node, `${node.type} is outside the supported JavaScript subset.`);
    }
  }
  function execute(node) {
    tick(node);
    switch (node.type) {
      case "Program":
        for (const statement of node.body) if (statement.type === "FunctionDeclaration") functions.set(statement.id.name, statement);
        for (const statement of node.body) {
          if (statement.type === "FunctionDeclaration") continue;
          const result = execute(statement); if (isControl(result)) return result;
        }
        return;
      case "BlockStatement": return withScope(() => {
        for (const statement of node.body) { const result = execute(statement); if (isControl(result)) return result; }
      });
      case "VariableDeclaration":
        for (const item of node.declarations) {
          if (item.id.type !== "Identifier") fail(item, "Use a simple variable name.");
          declare(item.id.name, item.init ? evaluate(item.init) : undefined, node.kind === "const", item);
        }
        record(node, `Declare ${node.declarations.map((item) => item.id.name).join(", ")}.`); return;
      case "ExpressionStatement":
        evaluate(node.expression); record(node, "Evaluate this statement."); return;
      case "IfStatement": {
        const branch = evaluate(node.test) ? node.consequent : node.alternate;
        record(node.test, `The if condition is ${Boolean(branch === node.consequent)}.`);
        return branch ? execute(branch) : undefined;
      }
      case "WhileStatement":
        while (true) {
          const yes = Boolean(evaluate(node.test)); record(node.test, `The while condition is ${yes}.`);
          if (!yes) break;
          const result = execute(node.body);
          if (result?.__control === "return") return result;
          if (result?.__control === "break") break;
        }
        return;
      case "ForStatement": return withScope(() => {
        if (node.init) node.init.type === "VariableDeclaration" ? execute(node.init) : evaluate(node.init);
        while (true) {
          const yes = node.test ? Boolean(evaluate(node.test)) : true;
          record(node.test || node, `The for condition is ${yes}.`);
          if (!yes) break;
          const result = execute(node.body);
          if (result?.__control === "return") return result;
          if (result?.__control === "break") break;
          if (node.update) { evaluate(node.update); record(node.update, "Run the loop update."); }
        }
      });
      case "ReturnStatement": {
        const value = node.argument ? evaluate(node.argument) : undefined;
        record(node, `Return ${value === undefined ? "from the function" : JSON.stringify(value)}.`);
        return control("return", value);
      }
      case "BreakStatement": record(node, "Leave this loop."); return control("break");
      case "ContinueStatement": record(node, "Continue to the next iteration."); return control("continue");
      case "EmptyStatement": return;
      case "FunctionDeclaration": return;
      default: fail(node, `${node.type} is outside the supported JavaScript subset.`);
    }
  }

  execute(ast);
  if (!trace.length) throw new JavaScriptTraceError(ast, "Add an executable statement to trace.");
  return { source, stdin, language: "javascript", lines: source.replace(/\r\n?/g, "\n").split("\n"), trace, frames: trace };
}
