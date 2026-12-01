import { traceProgram } from "../cpp/trace.js";
import { traceJavaScript } from "../js/trace.js";
import { pseudocodeToJavaScript } from "../pseudocode/translate.js";
import { assertTrace, normalizeCppTrace } from "./schema.js";

export function traceSource(source, stdin = "", language = "cpp") {
  let program;
  if (language === "javascript") program = traceJavaScript(source, stdin);
  else if (language === "pseudocode") {
    program = traceJavaScript(pseudocodeToJavaScript(source), stdin);
    program = { ...program, source, lines: source.replace(/\r\n?/g, "\n").split("\n"), language: "pseudocode" };
  } else program = normalizeCppTrace(traceProgram(source, stdin));
  assertTrace(program.trace);
  return program;
}
