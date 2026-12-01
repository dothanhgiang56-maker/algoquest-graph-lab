class PseudocodeError extends Error {
  constructor(line, message) {
    super(`Line ${line}: ${message}`);
    this.line = line;
  }
}

const operators = (text) => text
  .replace(/\bAND\b/gi, "&&")
  .replace(/\bOR\b/gi, "||")
  .replace(/\bNOT\b/gi, "!")
  .replace(/<>/g, "!=")
  .replace(/(?<![<>=!])=(?!=)/g, "===")
  .replace(/\bTRUE\b/gi, "true")
  .replace(/\bFALSE\b/gi, "false");

export function pseudocodeToJavaScript(source) {
  const declared = new Set();
  const blocks = [];
  const output = source.replace(/\r\n?/g, "\n").split("\n").map((raw, index) => {
    const line = index + 1;
    const indent = raw.match(/^\s*/)[0];
    const text = raw.trim();
    if (!text || /^(?:#|\/\/)/.test(text)) return "";
    let match;
    if ((match = text.match(/^FUNCTION\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*$/i))) {
      blocks.push("FUNCTION");
      match[2].split(",").map((item) => item.trim()).filter(Boolean).forEach((name) => declared.add(name));
      return `${indent}function ${match[1]}(${match[2]}) {`;
    }
    if ((match = text.match(/^IF\s+(.+?)(?:\s+THEN)?$/i))) {
      blocks.push("IF");
      return `${indent}if (${operators(match[1])}) {`;
    }
    if ((match = text.match(/^ELSE\s+IF\s+(.+?)(?:\s+THEN)?$/i)))
      return `${indent}} else if (${operators(match[1])}) {`;
    if (/^ELSE$/i.test(text)) return `${indent}} else {`;
    if ((match = text.match(/^WHILE\s+(.+?)(?:\s+DO)?$/i))) {
      blocks.push("WHILE");
      return `${indent}while (${operators(match[1])}) {`;
    }
    if ((match = text.match(/^FOR\s+([A-Za-z_]\w*)\s+(?:FROM|=)\s+(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i))) {
      const [, name, start, end, step = "1"] = match;
      declared.add(name); blocks.push("FOR");
      return `${indent}for (let ${name} = ${operators(start)}; ${name} <= ${operators(end)}; ${name} += ${operators(step)}) {`;
    }
    if ((match = text.match(/^END(?:\s+(IF|WHILE|FOR|FUNCTION))?$/i))) {
      const expected = blocks.pop();
      if (!expected) throw new PseudocodeError(line, "END does not have a matching block.");
      if (match[1] && match[1].toUpperCase() !== expected)
        throw new PseudocodeError(line, `Expected END ${expected}.`);
      return `${indent}}`;
    }
    if ((match = text.match(/^(?:LET|SET)\s+([A-Za-z_]\w*)\s*(?:=|←)\s*(.+)$/i))) {
      const [, name, value] = match, keyword = declared.has(name) ? "" : "let ";
      declared.add(name);
      return `${indent}${keyword}${name} = ${operators(value)};`;
    }
    if ((match = text.match(/^INPUT\s+([A-Za-z_]\w*)$/i))) {
      const name = match[1], keyword = declared.has(name) ? "" : "let ";
      declared.add(name);
      return `${indent}${keyword}${name} = read();`;
    }
    if ((match = text.match(/^PRINT\s+(.+)$/i))) return `${indent}console.log(${operators(match[1])});`;
    if ((match = text.match(/^RETURN(?:\s+(.+))?$/i))) return `${indent}return${match[1] ? " " + operators(match[1]) : ""};`;
    if (/^(BREAK|CONTINUE)$/i.test(text)) return `${indent}${text.toLowerCase()};`;
    if ((match = text.match(/^SWAP\s+(.+?)\s*,\s*(.+)$/i)))
      return `${indent}let __swap${line} = ${match[1]}; ${match[1]} = ${match[2]}; ${match[2]} = __swap${line};`;
    if (/^[A-Za-z_]\w*(?:\[[^\]]+\])*\s*(?:=|←|\+=|-=|\*=|\/=).+/.test(text))
      return `${indent}${operators(text.replace("←", "="))};`;
    if (/^[A-Za-z_]\w*\s*\(.*\)$/.test(text)) return `${indent}${text};`;
    throw new PseudocodeError(line, "Use LET, SET, INPUT, PRINT, IF, WHILE, FOR, FUNCTION or a supported assignment.");
  });
  if (blocks.length) throw new PseudocodeError(output.length, `Missing END ${blocks.at(-1)}.`);
  return output.join("\n");
}
