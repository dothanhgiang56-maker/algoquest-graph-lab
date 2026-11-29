import React, { useEffect, useState } from "react";
import {
  Play,
  Pause,
  StepBack,
  StepForward,
  RotateCcw,
  Terminal,
  SlidersHorizontal,
  Code2,
} from "lucide-react";
import { parseSearchInput } from "./binary-search.js";
import { binaryFrames, binaryInput, binaryTemplate } from "./cpp/binary-simulation.js";
import LoadCppDialog from "./cpp/LoadCppDialog.jsx";
import { SimulationOutput, useSimulationRun } from "./cpp/SimulationRun.jsx";
import GraphCodeEditor from "./graph/CodeEditor.jsx";
import { Bar } from "./Dashboard.jsx";

const sourceKey = "algoquest:binary-search:cpp:v1";

function BinaryCodeHelp() {
  return (
    <>
      <p>Write an <code>int main()</code> and include <code>&lt;algoquest_simulator.hpp&gt;</code>. Standard input contains the array length, target, and sorted values, in that order.</p>
      <p>Call <code>aq::viz::search(lo, hi, mid, comparisons)</code> to record a step. Pass <code>&#123;&#125;</code> when there is no middle index. The optional fifth argument reports a result index or <code>-1</code> for no match. The optional sixth argument provides a step note.</p>
    </>
  );
}

function restore() {
  try {
    const d = JSON.parse(sessionStorage.getItem("algoquest:binary-search:v1"));
    parseSearchInput(d.array, d.target);
    return d;
  } catch {
    return { array: "2, 5, 8, 12, 16, 23, 38, 56, 72", target: "23" };
  }
}
export default function BinarySearchSimulator() {
  const [initial] = useState(restore);
  const [array, setArray] = useState(initial.array),
    [target, setTarget] = useState(initial.target);
  const [input, setInput] = useState(() =>
    parseSearchInput(initial.array, initial.target),
  );
  const [source, setSource] = useState(() => {
    try { return sessionStorage.getItem(sourceKey) ?? binaryTemplate; }
    catch { return binaryTemplate; }
  });
  const execution = useSimulationRun();
  const busy = !!execution.phase;
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(850),
    [error, setError] = useState("");
  const [frames, setFrames] = useState([]);
  const [showLoad, setShowLoad] = useState(false);
  const frame = frames[step] ?? {
    lo: 0, hi: input.values.length - 1, mid: null, result: null, comparisons: 0,
    explanation: "Compile a template or your own C++ program to see its steps.",
  };
  const final = frames.length > 0 && step === frames.length - 1;
  useEffect(() => {
    if (!playing) return;
    if (final) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((s) => s + 1), speed);
    return () => clearTimeout(timer);
  }, [playing, step, speed, final]);
  function clearTrace() {
    execution.cancel();
    setPlaying(false);
    setFrames([]);
    setStep(0);
  }
  function rememberSource(text) {
    setSource(text);
    try { sessionStorage.setItem(sourceKey, text); } catch {}
  }
  function edit(text) {
    clearTrace();
    rememberSource(text);
  }
  function prepare(autoplay) {
    execution.run(source, binaryInput(input), (trace) => binaryFrames(trace, source, input), (next) => {
      setFrames(next);
      setStep(autoplay ? 0 : Math.min(1, next.length - 1));
      setPlaying(autoplay);
    });
  }
  function update(e) {
    e.preventDefault();
    setPlaying(false);
    try {
      const parsed = parseSearchInput(array, target);
      clearTrace();
      setInput(parsed);
      setError("");
      try {
        sessionStorage.setItem(
          "algoquest:binary-search:v1",
          JSON.stringify({ array, target }),
        );
      } catch {}
    } catch (e) {
      setError(e.message);
    }
  }
  const move = (n) => {
    setPlaying(false);
    setStep(n);
  };
  return (
    <div className="binary-workspace">
      <form className="panel search-setup" onSubmit={update}>
        <label className="search-array-input">
          Sorted array
          <input
            value={array}
            onChange={(e) => setArray(e.target.value)}
            aria-describedby="array-help"
            maxLength={190}
          />
          <small id="array-help">1–20 integers, from smallest to largest</small>
        </label>
        <label>
          Target
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            inputMode="numeric"
            maxLength={9}
          />
        </label>
        <button className="secondary" type="submit">
          <SlidersHorizontal size={15} />
          Apply input
        </button>
        <button className="secondary" type="button" disabled={busy} onClick={() => {
          setPlaying(false);
          setShowLoad(true);
        }}>
          <Code2 size={15} /> Load code
        </button>
        {error && (
          <p className="input-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <SimulationOutput execution={execution} />
      <div className="binary-grid">
        <section className="panel binary-stage">
          <div className="stage-title">
            <h2>Halve. Compare. Repeat.</h2>
            <span className="count-pill" role="status">
              {execution.phase || (frames.length ? `Step ${step + 1} / ${frames.length}` : "Ready")}
            </span>
          </div>
          <Bar
            value={frames.length ? ((step + 1) / frames.length) * 100 : 0}
            label="Binary Search progress"
          />
          <div className="search-target">
            <span>LOOKING FOR</span>
            <strong>{input.target}</strong>
            <span>
              {frame.comparisons} comparison{frame.comparisons === 1 ? "" : "s"}
            </span>
          </div>
          <div
            className="binary-array"
            role="list"
            aria-label="Binary Search array"
          >
            {input.values.map((value, i) => (
              <div
                role="listitem"
                key={i}
                className={
                  "binary-cell " +
                  (frame.result === i ? "found " : "") +
                  (frame.mid === i ? "mid " : "") +
                  (i < frame.lo || i > frame.hi ? "discarded" : "")
                }
                aria-label={`Index ${i}: ${value}${frame.result === i ? ", found" : frame.mid === i ? ", middle" : i < frame.lo || i > frame.hi ? ", discarded" : ", in search interval"}`}
              >
                <span className="binary-index">{i}</span>
                <strong>{value}</strong>
                <span className="binary-pointers">
                  {[
                    frame.lo === i && "lo",
                    frame.mid === i && "mid",
                    frame.hi === i && "hi",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            ))}
          </div>
          <div className="binary-legend">
            <span>
              <i />
              Search interval
            </span>
            <span>
              <i />
              Middle
            </span>
            <span>
              <i />
              Found
            </span>
            <span>
              <i />
              Discarded
            </span>
          </div>
          <div className="explanation" aria-live="polite">
            <Terminal size={17} />
            <p>{frame.explanation}</p>
          </div>
          <div className="controls">
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                if (!frames.length) {
                  prepare(true);
                  return;
                }
                if (final) setStep(0);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}{" "}
              {playing ? "Pause" : !frames.length ? "Compile & run" : final ? "Replay" : "Play"}
            </button>
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => move(step - 1)}
              aria-label="Step backward"
            >
              <StepBack size={16} />
            </button>
            <button
              className="secondary"
              disabled={busy || final}
              onClick={() => frames.length ? move(step + 1) : prepare(false)}
              aria-label="Step forward"
            >
              <StepForward size={16} />
            </button>
            <button className="subtle" onClick={() => {
              if (busy || execution.error) execution.cancel();
              move(0);
            }}>
              <RotateCcw size={15} />
              Reset
            </button>
            <label className="speed-control">
              Speed
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                <option value="1500">Slow</option>
                <option value="850">Normal</option>
                <option value="250">Fast</option>
              </select>
            </label>
          </div>
        </section>
        <section className="panel code-panel binary-code">
          <div className="panel-title">
            <Code2 size={18} />
            <h2>C++ source</h2>
          </div>
          <GraphCodeEditor source={source} line={frame.line} disabled={busy} label="Binary Search C++ code" onChange={edit} />
          <div className="graph-code-caption">
            <span>{source.length.toLocaleString()} / 16,000 characters</span>
            <button className="subtle" onClick={() => edit(binaryTemplate)}>Restore template</button>
          </div>
          <details className="graph-api">
            <summary>C++ input and visualization API</summary>
            <BinaryCodeHelp />
          </details>
          <dl className="binary-variables">
            {[
              ["lo", frame.lo],
              ["mid", frame.mid ?? "—"],
              ["hi", frame.hi],
              ["result", frame.result ?? "—"],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="muted binary-hint">
            {source === binaryTemplate
              ? "An empty interval means there is no match. With duplicates, this template returns the first match it encounters."
              : "The values above come from your C++ visualization calls."}
          </p>
        </section>
      </div>
      {showLoad && (
        <LoadCppDialog
          algorithm="Binary Search"
          source={source}
          starter={binaryTemplate}
          stdin={binaryInput(input)}
          decode={(trace, submitted) => binaryFrames(trace, submitted, input)}
          onClose={() => setShowLoad(false)}
          onLoad={(submitted, next, result) => {
            rememberSource(submitted);
            setFrames(next);
            setStep(0);
            execution.showResult(result);
            setShowLoad(false);
          }}
        >
          <BinaryCodeHelp />
        </LoadCppDialog>
      )}
    </div>
  );
}
