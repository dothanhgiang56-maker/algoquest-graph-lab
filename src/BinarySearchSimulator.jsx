import React, { useEffect, useMemo, useState } from "react";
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
import { binarySearchFrames, parseSearchInput } from "./binary-search.js";
import { Bar } from "./Dashboard.jsx";

const lines = [
  "lo = 0; hi = n − 1",
  "while lo ≤ hi:",
  "    mid = lo + floor((hi − lo) / 2)",
  "    if A[mid] == target: return mid",
  "    if A[mid] < target: lo = mid + 1",
  "    else: hi = mid − 1",
  "return −1",
];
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
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(850),
    [error, setError] = useState("");
  const frames = useMemo(
    () => binarySearchFrames(input.values, input.target),
    [input],
  );
  const frame = frames[step];
  useEffect(() => {
    if (!playing) return;
    if (step === frames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((s) => s + 1), speed);
    return () => clearTimeout(timer);
  }, [playing, step, speed, frames.length]);
  function update(e) {
    e.preventDefault();
    setPlaying(false);
    try {
      const parsed = parseSearchInput(array, target);
      setInput(parsed);
      setStep(0);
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
        {error && (
          <p className="input-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <div className="binary-grid">
        <section className="panel binary-stage">
          <div className="stage-title">
            <h2>Halve. Compare. Repeat.</h2>
            <span className="count-pill">
              Step {step + 1} / {frames.length}
            </span>
          </div>
          <Bar
            value={((step + 1) / frames.length) * 100}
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
              onClick={() => {
                if (frame.done) setStep(0);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}{" "}
              {playing ? "Pause" : frame.done ? "Replay" : "Play"}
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
              disabled={frame.done}
              onClick={() => move(step + 1)}
              aria-label="Step forward"
            >
              <StepForward size={16} />
            </button>
            <button className="subtle" onClick={() => move(0)}>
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
            <h2>What happens at each step</h2>
          </div>
          <ol>
            {lines.map((line, i) => (
              <li
                key={line}
                className={frame.line === i + 1 ? "active" : ""}
                aria-current={frame.line === i + 1 ? "step" : undefined}
              >
                <span className="line-num">{i + 1}</span>
                <code>{line}</code>
              </li>
            ))}
          </ol>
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
            An empty interval means there is no match. With duplicates, this
            version returns the first match it encounters.
          </p>
        </section>
      </div>
    </div>
  );
}
