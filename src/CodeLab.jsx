import React, { useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, Code2, Play, Terminal } from "lucide-react";
import { traceProgram } from "./cpp/trace";
import { useCompiler } from "./cpp/useCompiler";
import "./code-lab.css";
import { useAccount } from "./account/AccountContext.jsx";

const examples = [
  {
    name: "Find the maximum",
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

export function CodeEditor({ program, onLoad, cancel }) {
  const account = useAccount();
  const [draft] = useState(lastEditor);
  const [source, setSource] = useState(
    draft?.source ?? program?.source ?? examples[0].source,
  );
  const [stdin, setStdin] = useState(
    draft?.stdin ?? program?.stdin ?? examples[0].stdin,
  );
  const [standard, setStandard] = useState(
    draft?.standard === "c++23" ? "c++23" : "c++26",
  );
  const compiler = useCompiler();
  const busy = Boolean(compiler.phase);
  function remember() {
    try {
      sessionStorage.setItem(
        compilerDraftKey,
        JSON.stringify({ source, stdin, standard }),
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
    setError(null);
    compiler.clear();
    event.target.value = "";
  }
  function run() {
    try {
      const trace = traceProgram(source, stdin);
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
    }
  }
  return (
    <>
      <div className="editor-heading">
        <Code2 size={22} />
        <h2 id="dialog-title">Load C++ code</h2>
      </div>
      <p>
        Compile a program with the server judge, or step through an algorithm with the simulator.
      </p>
      <div className="compiler-settings">
        <label htmlFor="cpp-standard">Language standard</label>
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
        Standard input <span className="muted">(for cin)</span>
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
          For Simulate code, use a snippet or <code>int main()</code>. Trace
          integer and bool variables, 1D arrays, vectors, arithmetic,
          comparisons, if/else, for, while, break, continue, cin and cout. Use
          min, max, abs, pow, sqrt, swap, vector.size() and vector.push_back().
          Expressions can use decimals and <code>int(...)</code> casts.
        </p>
        <p>
          Use ++ and -- as statements or for-loop updates. Integers must stay
          within ±(2⁵³ − 1). Each collection holds up to 128 values and each
          trace has up to 1,500 steps. User-defined functions, pointers and
          other C++ libraries are outside this subset.
        </p>
      </details>
      {error && (
        <div className="trace-error" id="trace-error" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}
      <div className="dialog-buttons">
        {busy ? (
          <button className="primary" onClick={compiler.stop}>
            Stop
          </button>
        ) : (
          <button
            className="primary"
            disabled={!account.user}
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
          Simulate code
        </button>
        <button className="secondary" onClick={cancel}>
          Cancel
        </button>
      </div>
      {!account.user && <p><a href="#login">Log in</a> to compile and run C++. Simulate code remains available for supported algorithm snippets.</p>}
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

function TraceArray({ id, values, accesses }) {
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
  }, [accesses]);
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
            const hits = accesses.filter((a) => a.id === id && a.index === i);
            const color = hits.some((a) => a.write)
              ? "written"
              : hits.length
                ? "active"
                : v === null
                  ? "empty"
                  : "";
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
export function CustomMemory({ frame, previous }) {
  if (frame.arrays.length)
    return (
      <div className="trace-memory">
        {frame.arrays.map(([id, values]) => (
          <TraceArray
            key={id}
            id={id}
            values={values}
            accesses={frame.accesses}
          />
        ))}
      </div>
    );
  const changed = frame.variables.filter(([id]) =>
    frame.accesses.some((a) => a.id === id && a.write),
  );
  return (
    <div className="scalar-memory">
      {changed.length ? (
        changed.map(([id, v]) => (
          <div key={id}>
            <strong>{id}</strong>
            <code>
              {previous?.variables.find(([name]) => name === id)?.[1] ?? "—"} →{" "}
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
            Input read {frame.consumed}/{tokens}
          </span>
        )}
      </div>
      {frame.output ? (
        <pre aria-label="Standard output">{frame.output}</pre>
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
        program: traceProgram(saved.source, saved.stdin),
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
          active: lab.active,
        }),
      );
  } catch {
    /* The active in-memory program is still available. */
  }
}
