import React, { useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, Code2, Play, Terminal } from "lucide-react";
import { traceSource } from "./trace/run";
import { traceInWorker } from "./trace/client";
import { useCompiler } from "./cpp/useCompiler";
import "./code-lab.css";
import { useAccount } from "./account/AccountContext.jsx";

const examples = [
  {
    name: "Find the maximum",
    language: "cpp",
    stdin: "",
    source: `#include <iostream>
using namespace std;

int main() {
    int a[] = {2, 4, 1, 5, 3};
    int best = a[0];
    for (int i = 1; i < 5; ++i) {
        if (a[i] > best) {
            best = a[i];
        }
    }
    cout << best;
}`,
  },
  {
    name: "Bubble sort",
    language: "cpp",
    stdin: "",
    source: `#include <algorithm>
#include <iostream>
using namespace std;

int main() {
    int a[] = {5, 2, 4, 1, 3};
    for (int end = 4; end > 0; --end) {
        for (int j = 0; j < end; ++j) {
            if (a[j] > a[j + 1]) {
                swap(a[j], a[j + 1]);
            }
        }
    }
    for (int i = 0; i < 5; ++i) {
        cout << a[i] << " ";
    }
}`,
  },
  {
    name: "Binary search",
    language: "cpp",
    stdin: "7",
    source: `#include <iostream>
using namespace std;

int main() {
    int a[] = {1, 3, 5, 7, 9};
    int target;
    cin >> target;
    int lo = 0, hi = 4, found = -1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) {
            found = mid;
            break;
        }
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    cout << found;
}`,
  },
  {
    name: "C++26 pack indexing",
    language: "cpp",
    stdin: "",
    source: `#include <cstdio>

template<class... T>
constexpr auto first(T... values) {
    return values...[0];
}

int main() {
    static_assert(first(42, 7, 9) == 42);
    std::printf("%d\\n", first(42, 7, 9));
}`,
  },
  {
    name: "Recursive factorial (JavaScript)",
    language: "javascript",
    stdin: "5",
    source: `function factorial(n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

const n = read();
const answer = factorial(n);
console.log(answer);`,
  },
  {
    name: "2D grid update (JavaScript)",
    language: "javascript",
    stdin: "",
    source: `const grid = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9]
];

for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
        grid[row][col] = grid[row][col] * 2;
    }
}
console.log(grid);`,
  },
  {
    name: "Running total (pseudocode)",
    language: "pseudocode",
    stdin: "",
    source: `LET values = [2, 4, 1, 5, 3]
LET total = 0
FOR i FROM 0 TO 4
    SET total = total + values[i]
END FOR
PRINT total`,
  },
];

const compilerDraftKey = "algoquest:compiler-editor:v1";
function lastEditor() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(compilerDraftKey));
    return typeof draft?.source === "string" && typeof draft.stdin === "string"
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function CodeEditor({ program, preferProgram = false, onLoad, cancel }) {
  const account = useAccount();
  const [draft] = useState(lastEditor);
  const [source, setSource] = useState(
    (preferProgram ? program?.source : null) ?? draft?.source ?? program?.source ?? examples[0].source,
  );
  const [stdin, setStdin] = useState(
    (preferProgram ? program?.stdin : null) ?? draft?.stdin ?? program?.stdin ?? examples[0].stdin,
  );
  const [standard, setStandard] = useState(
    draft?.standard === "c++23" ? "c++23" : "c++26",
  );
  const [language, setLanguage] = useState(
    preferProgram && program?.language
      ? program.language
      : ["javascript", "pseudocode"].includes(draft?.language)
      ? draft.language
      : ["javascript", "pseudocode"].includes(program?.language)
        ? program.language
        : "cpp",
  );
  const [simulating, setSimulating] = useState(false);
  const compiler = useCompiler();
  const busy = Boolean(compiler.phase) || simulating;
  function remember() {
    try {
      sessionStorage.setItem(
        compilerDraftKey,
        JSON.stringify({ source, stdin, standard, language }),
      );
    } catch {}
  }
  const [error, setError] = useState(null);
  const editor = useRef(null);
  function loadExample(event) {
    if (event.target.value === "") return;
    const example = examples[Number(event.target.value)];
    setSource(example.source);
    setStdin(example.stdin);
    setLanguage(example.language);
    setError(null);
    compiler.clear();
    event.target.value = "";
  }
  async function run() {
    setSimulating(true);
    try {
      const trace = await traceInWorker(source, stdin, language);
      remember();
      onLoad(trace);
    } catch (err) {
      setError(
        err instanceof RangeError
          ? "Program nesting is too deep. Simplify the expression or block."
          : err.message,
      );
      if (err.line) {
        const lines = source.split("\n");
        const start = lines
          .slice(0, err.line - 1)
          .reduce((n, s) => n + s.length + 1, 0);
        editor.current.focus();
        editor.current.setSelectionRange(
          start,
          start + (lines[err.line - 1]?.length ?? 0),
        );
      }
    } finally {
      setSimulating(false);
    }
  }
  return (
    <>
      <div className="editor-heading">
        <Code2 size={22} />
        <h2 id="dialog-title">Universal code visualizer</h2>
      </div>
      <p>
        Paste an algorithm, add custom input, then generate an offline step-by-step 2D trace.
      </p>
      <div className="compiler-settings">
        <label htmlFor="trace-language">Trace language</label>
        <select
          id="trace-language"
          disabled={busy}
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setError(null);
            compiler.clear();
          }}
        >
          <option value="cpp">C++ subset</option>
          <option value="javascript">JavaScript</option>
          <option value="pseudocode">Pseudocode</option>
        </select>
        {language === "cpp" && <>
        <label htmlFor="cpp-standard">Compiler standard</label>
        <select
          id="cpp-standard"
          disabled={busy}
          value={standard}
          onChange={(e) => {
            setStandard(e.target.value);
            compiler.clear();
          }}
        >
          <option value="c++26">C++26 (preview)</option>
          <option value="c++23">C++23</option>
        </select>
        <span>Clang 22.1.8 · WebAssembly</span>
        </>}
        <span>Offline trace · maximum 1,000 steps</span>
      </div>
      <div className="source-label">
        <label htmlFor="cpp-source">Source code</label>
        <select
          aria-label="Insert example"
          disabled={busy}
          defaultValue=""
          onChange={loadExample}
        >
          <option value="" disabled>
            Insert example…
          </option>
          {examples.map((ex, i) => (
            <option key={ex.name} value={i}>
              {ex.name}
            </option>
          ))}
        </select>
      </div>
      <textarea
        id="cpp-source"
        ref={editor}
        readOnly={busy}
        className="source-editor"
        value={source}
        onChange={(e) => {
          setSource(e.target.value);
          setError(null);
          compiler.clear();
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-describedby={error ? "trace-error" : undefined}
      />
      <label htmlFor="cpp-input">
        Standard input <span className="muted">({language === "cpp" ? "for cin" : "for read() / input()"})</span>
      </label>
      <textarea
        id="cpp-input"
        className="stdin-editor"
        rows={2}
        readOnly={busy}
        value={stdin}
        onChange={(e) => {
          setStdin(e.target.value);
          setError(null);
          compiler.clear();
        }}
        placeholder="Input for your program"
        spellCheck={false}
      />
      <details className="syntax-help">
        <summary>Compiler and step-by-step simulator support</summary>
        <p>
          Compile &amp; run accepts complete programs with main(), standard
          headers, functions, templates and the features implemented by this
          Clang and libc++ build for WASI. C++26 support is experimental.
        </p>
        <p>
          C++ tracing accepts a supported algorithm snippet or <code>int main()</code> with
          scalar variables, arrays, vectors, loops, branches, input/output and common math operations.
          JavaScript tracing supports numbers, strings, booleans, 1D/2D arrays, functions and recursion,
          loops, branches, <code>console.log</code>, <code>Math</code>, and array queue/stack methods.
          Pseudocode supports LET/SET, INPUT/PRINT, IF/ELSE, WHILE, FOR, FUNCTION and RETURN.
        </p>
        <p>
          Use ++ and -- as statements or for-loop updates. Integers must stay
          within ±(2⁵³ − 1). Each collection holds up to 128 values and each
          trace has up to 1,000 steps. JavaScript runs through an AST interpreter in an isolated worker;
          browser APIs, dynamic code, imports and network access are never exposed.
        </p>
      </details>
      {error && (
        <div className="trace-error" id="trace-error" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}
      <div className="dialog-buttons">
        {simulating ? (
          <button className="primary" disabled>
            Building trace…
          </button>
        ) : compiler.phase ? (
          <button className="primary" onClick={compiler.stop}>
            Stop
          </button>
        ) : (
          <button
            className="primary"
            disabled={!account.user || language !== "cpp"}
            onClick={() => {
              setError(null);
              remember();
              compiler.compile(source, stdin, standard);
            }}
          >
            <Play size={15} />
            Compile &amp; run
          </button>
        )}
        <button className="secondary" onClick={run} disabled={busy}>
          <Play size={15} />
          {simulating ? "Building trace…" : "Simulate code"}
        </button>
        <button className="secondary" onClick={cancel}>
          Cancel
        </button>
      </div>
      {!account.user && <p><a href="#login">Log in</a> to compile and run C++. Offline simulation remains available without an account.</p>}
      {language !== "cpp" && <p className="muted">Compile &amp; run is for C++ only. {language === "javascript" ? "JavaScript" : "Pseudocode"} simulation is fully local and sandboxed.</p>}
      {(busy || compiler.result) && (
        <section className="compiler-result" aria-label="Compiler result">
          <strong role="status">
            {busy
              ? compiler.phase + "…"
              : compiler.result.stopped
                ? "Stopped"
                : compiler.result.runtimeError
                  ? "Runtime error"
                  : compiler.result.failed
                    ? "Compiler error"
                    : "Program finished · exit " + compiler.result.exitCode}
          </strong>
          {compiler.result?.output && (
            <pre aria-label="Compiled program output">
              {compiler.result.output}
            </pre>
          )}
          {compiler.result?.runtimeError && (
            <pre>{compiler.result.runtimeError}</pre>
          )}
          {compiler.result?.diagnostics && (
            <pre aria-label="Compiler diagnostics">
              {compiler.result.diagnostics}
            </pre>
          )}
          {compiler.result?.exitCode != null && !compiler.result.output && (
            <p>No output.</p>
          )}
        </section>
      )}
    </>
  );
}

function TraceArray({ array }) {
  const { name: id, data: values, highlights } = array;
  const row = useRef(null);
  useLayoutEffect(() => {
    const active = row.current.querySelector(".written, .active");
    if (!active) return;
    const delta =
      active.getBoundingClientRect().left -
      row.current.getBoundingClientRect().left;
    if (delta < 0 || delta + active.offsetWidth > row.current.clientWidth)
      row.current.scrollLeft +=
        delta - row.current.clientWidth / 2 + active.offsetWidth / 2;
  }, [highlights]);
  return (
    <div className="trace-series">
      <div className="series-title">
        <strong>{id}</strong>
        <span>
          {values.length} {values.length === 1 ? "cell" : "cells"}
        </span>
      </div>
      <div className="trace-scroll" ref={row}>
        <div className="trace-array">
          {values.map((v, i) => {
            const color = highlights.includes(i) ? "active" : v === null ? "empty" : "";
            return (
              <div className="trace-column" key={i}>
                <span>{i}</span>
                <div className={"cell " + color} data-cell={id + "[" + i + "]"}>
                  {v ?? "—"}
                </div>
              </div>
            );
          })}
          {values.length === 0 && <p className="muted">Empty vector</p>}
        </div>
      </div>
    </div>
  );
}
function TraceMatrix({ array }) {
  const columns = Math.max(0, ...array.data.map((row) => row.length));
  return (
    <div className="trace-series">
      <div className="series-title"><strong>{array.name}</strong><span>{array.data.length} × {columns} matrix</span></div>
      <div className="matrix-scroll">
        <div className="trace-matrix" style={{ "--matrix-columns": columns }}>
          <span />
          {Array.from({ length: columns }, (_, col) => <span className="matrix-index" key={col}>{col}</span>)}
          {array.data.flatMap((row, r) => [
            <span className="matrix-index" key={`r-${r}`}>{r}</span>,
            ...Array.from({ length: columns }, (_, c) => (
              <div className={"cell " + (array.highlights.includes(r) ? "active" : "") + (row[c] == null ? " empty" : "")} key={`${r}-${c}`}>
                {row[c] ?? "—"}
              </div>
            )),
          ])}
        </div>
      </div>
    </div>
  );
}
function TraceGraph({ graph }) {
  const nodes = graph.nodes.slice(0, 30);
  const point = (index) => {
    const angle = (Math.PI * 2 * index) / Math.max(nodes.length, 1) - Math.PI / 2;
    return [160 + Math.cos(angle) * 115, 135 + Math.sin(angle) * 95];
  };
  return (
    <div className="trace-series graph-trace">
      <div className="series-title"><strong>{graph.name || "graph"}</strong><span>{nodes.length} nodes · {graph.edges.length} edges</span></div>
      <svg viewBox="0 0 320 270" role="img" aria-label="Graph execution state">
        {graph.edges.map(([a, b], index) => {
          const ai = nodes.indexOf(a), bi = nodes.indexOf(b); if (ai < 0 || bi < 0) return null;
          const [x1, y1] = point(ai), [x2, y2] = point(bi);
          return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
        {nodes.map((node, index) => { const [cx, cy] = point(index); const active = node === graph.current;
          return <g key={node} className={active ? "current" : graph.visited.includes(node) ? "visited" : ""}><circle cx={cx} cy={cy} r="18"/><text x={cx} y={cy + 5}>{node}</text></g>;
        })}
      </svg>
    </div>
  );
}
function CallStack({ calls }) {
  if (!calls.length) return null;
  return (
    <div className="call-stack">
      <strong>Call stack</strong>
      {[...calls].reverse().map((call, index) => <code key={index}>{call}</code>)}
    </div>
  );
}
export function CustomMemory({ frame, previous }) {
  if (frame.arrays.length || frame.graphs.length)
    return (
      <div className="trace-memory">
        {frame.arrays.map((array) => array.type === "2D" ? <TraceMatrix key={array.name} array={array}/> : <TraceArray key={array.name} array={array}/>)}
        {frame.graphs.map((graph, index) => <TraceGraph key={graph.name || index} graph={graph}/>)}
        <CallStack calls={frame.callStack} />
      </div>
    );
  const changed = Object.entries(frame.variables).filter(([id]) => frame.changedVars.includes(id));
  return (
    <div className="trace-memory">
      <div className="scalar-memory">
        {changed.length ? (
          changed.map(([id, v]) => (
            <div key={id}>
              <strong>{id}</strong>
              <code>
                {previous?.variables?.[id] ?? "—"} →{" "}
                {v ?? "—"}
              </code>
            </div>
          ))
        ) : (
          <p className="muted">
            This step does not write to an array or variable.
          </p>
        )}
      </div>
      <CallStack calls={frame.callStack} />
    </div>
  );
}
export function ProgramOutput({ frame, program }) {
  const tokens = program.stdin.trim()
    ? program.stdin.trim().split(/\s+/).length
    : 0;
  return (
    <section className="panel range-panel custom-output">
      <div className="panel-title">
        <Terminal size={19} />
        <h2>Program output</h2>
        {tokens > 0 && (
          <span className="count-pill">
            Input read {frame.inputConsumed}/{tokens}
          </span>
        )}
      </div>
      {frame.consoleOutput ? (
        <pre aria-label="Standard output">{frame.consoleOutput}</pre>
      ) : (
        <p className="muted">No output at this step.</p>
      )}
    </section>
  );
}

const storageKey = "algoquest:code-session:v1";
export function readLab() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (typeof saved?.source === "string" && typeof saved.stdin === "string")
      return {
        program: traceSource(saved.source, saved.stdin, saved.language || "cpp"),
        active: saved.active === true,
      };
  } catch {}
  return { program: null, active: false };
}
export function saveLab(lab) {
  try {
    if (!lab.program) {
      sessionStorage.removeItem(storageKey);
      sessionStorage.removeItem(compilerDraftKey);
    } else
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          source: lab.program.source,
          stdin: lab.program.stdin,
          language: lab.program.language,
          active: lab.active,
        }),
      );
  } catch {
    /* The active in-memory program is still available. */
  }
}
