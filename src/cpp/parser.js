// A small, explicit grammar for the offline teaching simulator. All nodes carry
// source line numbers, including individual clauses within a multiline for loop.
export class TraceError extends Error {
  constructor(line, message) {
    super(`Line ${line}: ${message}`);
    this.line = line;
  }
}
const fail = (line, message) => {
  throw new TraceError(line, message);
};
const precedence = new Map([
  ["||", 1],
  ["&&", 2],
  ["==", 3],
  ["!=", 3],
  ["<", 4],
  ["<=", 4],
  [">", 4],
  [">=", 4],
  ["+", 5],
  ["-", 5],
  ["*", 6],
  ["/", 6],
  ["%", 6],
]);
const reserved = new Set(
  "int long const bool string true false return for while break continue if else using namespace std cin cout endl vector queue stack main do switch char double float unsigned void auto new delete class struct".split(
    " ",
  ),
);
const isIdentifier = (value) =>
  /^[A-Za-z_]\w*$/.test(value) && !reserved.has(value);
const tokenPattern =
  /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|\#[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'|[A-Za-z_]\w*|(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+|\d+(?:LL|ll)?|::|\+\+|--|\+=|-=|\*=|\/=|%=|<=|>=|==|!=|&&|\|\||<<|>>|[{}()[\];,.?:+*/%!=<>-]/gy;
const floatingOperators = new Set(["+", "-", "*", "/"]);
const floatingFunctions = new Set(["pow", "sqrt"]);

function lex(source) {
  const tokens = [];
  let offset = 0,
    line = 1;
  tokenPattern.lastIndex = 0;
  while (offset < source.length) {
    const match = tokenPattern.exec(source);
    if (!match)
      fail(line, `Unexpected character ${JSON.stringify(source[offset])}.`);
    const value = match[0];
    if (value[0] === "#") {
      if (
        !/^#\s*include\s*<(?:iostream|vector|queue|stack|string|algorithm|cmath|cstdlib|bits\/stdc\+\+\.h)>\s*(?:\/\/.*)?$/.test(
          value,
        )
      )
        fail(
          line,
          "Only standard algorithm, vector and I/O headers are supported.",
        );
    } else if (!/^\s|^\/\/|^\/\*/.test(value)) tokens.push({ value, line });
    line += value.split("\n").length - 1;
    offset = tokenPattern.lastIndex;
  }
  tokens.push({ value: "<end>", line });
  return tokens;
}

export function parseProgram(source) {
  if (source.length > 12000)
    fail(1, "Use at most 12,000 characters of source.");
  const tokens = lex(source);
  let pos = 0,
    loopDepth = 0;
  const here = () => tokens[pos];
  const at = (v) => here().value === v;
  const take = () => tokens[pos++];
  const eat = (v) => at(v) && Boolean(take());
  function expect(value) {
    if (!eat(value))
      fail(here().line, `Expected '${value}', found '${here().value}'.`);
  }
  function name() {
    if (!isIdentifier(here().value))
      fail(here().line, "Expected a variable name.");
    return take().value;
  }
  function standardPrefix() {
    if (eat("std")) expect("::");
  }
  function values(end) {
    const args = [];
    if (!at(end))
      do {
        args.push(expression());
      } while (eat(",") && !at(end));
    expect(end);
    return args;
  }
  function primary() {
    const { line } = here();
    if (["!", "-", "+"].includes(here().value)) {
      const op = take().value;
      const arg = primary();
      return {
        kind: "unary",
        line,
        op,
        arg,
        floating: op !== "!" && arg.floating,
      };
    }
    if (eat("(")) {
      const out = expression();
      expect(")");
      return out;
    }
    if (eat("int")) return { kind: "intCast", line, arg: parens() };
    standardPrefix();
    const { value } = here();
    if (/^(?:\d|\.\d)/.test(value)) {
      take();
      const floating = /[.eE]/.test(value);
      if (!floating && /^0\d/.test(value))
        fail(line, "Use decimal integer literals without leading zeroes.");
      return {
        kind: "literal",
        line,
        value: Number(value.replace(/ll$/i, "")),
        floating,
      };
    }
    if (eat("true") || eat("false"))
      return { kind: "literal", line, value: Number(value === "true") };
    if (eat("endl")) return { kind: "text", line, value: "\n" };
    if (value.startsWith('"') || value.startsWith("'")) {
      take();
      const decoded = value.slice(1, -1).replace(/\\(.)/g, (_, c) => {
        const escapes = {
          n: "\n",
          t: "\t",
          r: "\r",
          "\\": "\\",
          '"': '"',
          "'": "'",
        };
        if (!Object.hasOwn(escapes, c))
          fail(line, "Unsupported escape sequence.");
        return escapes[c];
      });
      return { kind: "text", line, value: decoded };
    }
    const id = name();
    if (eat("(")) {
      const returnsDouble = floatingFunctions.has(id);
      const args = values(")");
      return {
        kind: "call",
        line,
        id,
        args,
        floating: returnsDouble || args.some((arg) => arg.floating),
      };
    }
    if (at("[")) {
      const indices = [];
      while (eat("[")) {
        indices.push(expression());
        expect("]");
      }
      return { kind: "cell", line, id, index: indices[0], indices };
    }
    if (eat(".")) {
      const method = name();
      expect("(");
      if (!["size", "push_back", "push", "pop", "front", "back", "top", "empty"].includes(method))
        fail(line, `Unsupported vector method '${method}'.`);
      return { kind: "method", line, id, method, args: values(")") };
    }
    return { kind: "name", line, id };
  }
  function expression(min = 0) {
    let left = primary();
    while (
      precedence.has(here().value) &&
      precedence.get(here().value) >= min
    ) {
      const { value: op, line } = take();
      const right = expression(precedence.get(op) + 1);
      left = {
        kind: "binary",
        line,
        op,
        left,
        right,
        floating:
          floatingOperators.has(op) && (left.floating || right.floating),
      };
    }
    if (min === 0 && eat("?")) {
      const yes = expression();
      expect(":");
      const no = expression();
      left = {
        kind: "ternary",
        line: left.line,
        condition: left,
        yes,
        no,
        floating: yes.floating || no.floating,
      };
    }
    return left;
  }
  const typeStart = () =>
    ["const", "int", "long", "double", "bool", "string", "vector", "queue", "stack"].includes(here().value) ||
    (at("std") && ["vector", "queue", "stack", "string"].includes(tokens[pos + 2]?.value));
  function scalarType() {
    if (eat("long")) {
      eat("long");
      eat("int");
      return "int";
    }
    if (eat("bool")) return "bool";
    if (eat("double")) return "double";
    if (eat("string")) return "string";
    expect("int");
    return "int";
  }
  function declaration() {
    const { line } = here(),
      constant = eat("const");
    standardPrefix();
    const container = ["vector", "queue", "stack"].includes(here().value) ? take().value : null;
    const vector = container === "vector";
    if (container) expect("<");
    const type = scalarType();
    if (container) expect(">");
    const entries = [];
    do {
      const id = name(),
        sizes = [];
      let size = null,
        init = null,
        fill = null;
      while (eat("[")) {
        if (container) fail(line, "Do not combine a container with array brackets.");
        sizes.push(at("]") ? null : expression());
        expect("]");
      }
      const array = sizes.length > 0;
      size = sizes[0] || null;
      if (vector && eat("(")) {
        size = expression();
        if (eat(",")) fill = expression();
        expect(")");
      } else {
        const assigned = eat("=");
        if (eat("{")) init = values("}");
        else if (assigned) init = expression();
      }
      entries.push({ id, array, sizes, size, init, fill });
    } while (eat(","));
    return { kind: "declare", line, vector, container, type, constant, entries };
  }
  function action() {
    const { line } = here();
    const prefix = ["++", "--"].includes(here().value) ? take().value : null;
    const target = primary();
    if (!prefix && ["call", "method"].includes(target.kind))
      return { kind: "evaluate", line, target };
    if (!["name", "cell"].includes(target.kind))
      fail(line, "Expected an assignable variable or array cell.");
    const op = prefix || take().value;
    if (["++", "--"].includes(op))
      return {
        kind: "assign",
        line,
        target,
        op: op === "++" ? "+=" : "-=",
        right: { kind: "literal", line, value: 1 },
      };
    if (!["=", "+=", "-=", "*=", "/=", "%="].includes(op))
      fail(line, "Expected an assignment or increment.");
    return { kind: "assign", line, target, op, right: expression() };
  }
  function parens() {
    expect("(");
    const value = expression();
    expect(")");
    return value;
  }
  function loopBody() {
    loopDepth++;
    const body = statement();
    loopDepth--;
    return body;
  }
  function statement() {
    const { line } = here();
    // These stream settings do not affect a trace over prepared integer input.
    if (["ios", "ios_base", "std", "cin", "cout"].includes(here().value)) {
      const end = tokens.slice(pos, pos + 12).findIndex((t) => t.value === ";");
      if (end >= 0) {
        const setting = tokens
          .slice(pos, pos + end)
          .map((t) => t.value)
          .join("");
        if (
          /^(?:std::)?(?:ios|ios_base)::sync_with_stdio\((?:false|0)\)$/.test(
            setting,
          ) ||
          /^(?:std::)?(?:cin|cout)\.tie\((?:nullptr|NULL|0)\)$/.test(setting)
        ) {
          pos += end + 1;
          return { kind: "empty", line };
        }
      }
    }
    if (eat("{")) {
      const statements = [];
      while (!at("}")) {
        if (at("<end>")) fail(line, "Missing closing brace.");
        statements.push(statement());
      }
      take();
      return { kind: "block", line, statements };
    }
    if (eat(";")) return { kind: "empty", line };
    if (eat("if")) {
      const condition = parens(),
        yes = statement();
      return {
        kind: "if",
        line,
        condition,
        yes,
        no: eat("else") ? statement() : null,
      };
    }
    if (eat("while"))
      return { kind: "while", line, condition: parens(), body: loopBody() };
    if (eat("for")) {
      expect("(");
      const init = at(";") ? null : typeStart() ? declaration() : action();
      expect(";");
      const condition = at(";") ? null : expression();
      expect(";");
      const increment = at(")") ? null : action();
      expect(")");
      return {
        kind: "for",
        line,
        init,
        condition,
        increment,
        body: loopBody(),
      };
    }
    if (eat("return")) {
      const value = at(";") ? null : expression();
      expect(";");
      return { kind: "return", line, value };
    }
    if (at("break") || at("continue")) {
      if (!loopDepth) fail(line, "This statement needs an enclosing loop.");
      const kind = take().value;
      expect(";");
      return { kind, line };
    }
    if (typeStart()) {
      const node = declaration();
      expect(";");
      return node;
    }
    standardPrefix();
    if (at("cin") || at("cout")) {
      const kind = take().value,
        separator = kind === "cin" ? ">>" : "<<",
        args = [];
      do {
        expect(separator);
        args.push(expression());
      } while (at(separator));
      expect(";");
      return { kind, line, args };
    }
    const node = action();
    expect(";");
    return node;
  }
  const statements = [], functions = [];
  let hasMain = false;
  function looksLikeFunction() {
    let at = pos;
    if (tokens[at]?.value === "const") at++;
    if (tokens[at]?.value === "std" && tokens[at + 1]?.value === "::") at += 2;
    if (tokens[at]?.value === "long") { at++; if (tokens[at]?.value === "long") at++; if (tokens[at]?.value === "int") at++; }
    else if (["int", "double", "bool", "string", "void"].includes(tokens[at]?.value)) at++;
    else return false;
    return isIdentifier(tokens[at]?.value) && tokens[at + 1]?.value === "(";
  }
  function functionDefinition() {
    const { line } = here();
    const constant = eat("const");
    standardPrefix();
    const returnType = eat("void") ? "void" : scalarType();
    const id = name();
    expect("(");
    const params = [];
    if (!at(")")) do {
      standardPrefix();
      const type = scalarType();
      params.push({ id: name(), type });
    } while (eat(","));
    expect(")");
    if (!at("{")) fail(here().line, `Expected the body of ${id}().`);
    const body = statement();
    return { kind: "function", line, id, returnType, constant, params, body };
  }
  while (!at("<end>")) {
    if (eat("using")) {
      expect("namespace");
      expect("std");
      expect(";");
      continue;
    }
    if (at("int") && tokens[pos + 1]?.value === "main") {
      take();
      take();
      expect("(");
      eat("void");
      expect(")");
      if (!at("{")) fail(here().line, "Expected the body of main().");
      // Keep main's locals visible in its last snapshot.
      statements.push({ kind: "main", line: here().line, body: statement() });
      hasMain = true;
      if (!at("<end>")) fail(here().line, "Place declarations before main().");
    } else if (looksLikeFunction()) functions.push(functionDefinition());
    else statements.push(statement());
  }
  if (!statements.length) fail(1, "Enter a C++ program or a snippet to trace.");
  if (hasMain) {
    const stray = statements.find(
      (s) => !["declare", "main", "empty"].includes(s.kind),
    );
    if (stray) fail(stray.line, "Put executable statements inside main().");
  }
  return { statements, hasMain, functions };
}
