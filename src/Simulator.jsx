import React, { useLayoutEffect, useRef, useState } from "react";
import GraphSimulator from "./graph/GraphSimulator";
import {
  Braces,
  Code2,
  Variable,
  Play,
  Pause,
  StepBack,
  StepForward,
  RotateCcw,
  Terminal,
  ScanLine,
  Check,
  Flag,
} from "lucide-react";
import { snapshots, DATA, code } from "./model";
import { Bar } from "./Dashboard";
import { CustomMemory, ProgramOutput } from "./CodeLab";

export default function Simulator(props) {
  const [mode, setMode] = useState("algorithm");
  return <>
    <div className="simulator-mode-switch" role="tablist" aria-label="Simulator mode">
      <button role="tab" aria-selected={mode === "algorithm"} onClick={() => setMode("algorithm")}>Algorithm</button>
      <button role="tab" aria-selected={mode === "graph"} onClick={() => { props.move(props.step); setMode("graph"); }}>Graph Lab</button>
    </div>
    {mode === "graph" ? <><div className="page-heading"><h1>Simulator</h1><p>Explore graph algorithms through your own code.</p></div><GraphSimulator /></> : <AlgorithmSimulator {...props} />}
  </>;
}

function AlgorithmSimulator({
  step,
  playing,
  move,
  toggle,
  go,
  program,
  editCode,
  showCourse,
}) {
  const frames = program?.frames ?? snapshots;
  const snap = frames[step],
    final = step === frames.length - 1;
  const { i, pre, sum, currentValue, activeLine, explanation } = snap;
  const lines = program?.lines ?? code;
  const variables = program
    ? snap.variables
    : [
        ["i", i],
        ["A[i]", currentValue],
        ["sum", sum],
      ];
  const listing = useRef(null);
  useLayoutEffect(() => {
    if (!program) return;
    const list = listing.current,
      row = list.children[activeLine - 1];
    if (!row) return;
    const top =
      row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (top < 0 || top + row.offsetHeight > list.clientHeight)
      list.scrollTop += top - list.clientHeight / 2 + row.offsetHeight / 2;
  }, [activeLine, program]);
  return (
    <>
      <div className="page-heading sim-heading">
        <div>
          <h1>Simulator</h1>
          <p>
            {program
              ? "Trace your C++ program one operation at a time."
              : "Trace the prefix array one operation at a time."}
          </p>
        </div>
        <div className="program-actions">
          {program && (
            <button className="secondary" onClick={showCourse}>
              Back to Prefix Sum
            </button>
          )}
          <button className="primary" onClick={editCode}>
            <Code2 size={16} />
            {program ? "Edit code" : "Load code"}
          </button>
        </div>
      </div>
      <div className="sim-layout">
        <section className="panel sim-array">
          <div className="panel-title">
            <Braces size={20} />
            <h2>{program ? "Custom C++" : "Prefix Sum"}</h2>
            <span className="count-pill">
              Step {step + 1} of {frames.length}
            </span>
          </div>
          <Bar
            value={((step + 1) / frames.length) * 100}
            label="Simulation progress"
          />
          {program ? (
            <CustomMemory frame={snap} previous={frames[step - 1]} />
          ) : (
            <div className="array-grid" aria-label="Input and prefix arrays">
              <span className="row-label">index</span>
              {DATA.map((_, i) => (
                <span className="index" key={i}>
                  {i}
                </span>
              ))}
              <b className="row-label">A</b>
              {DATA.map((v, k) => (
                <div
                  key={k}
                  className={
                    "cell " + ((final ? k >= 2 : k === i) ? "active" : "")
                  }
                  data-testid={"A-" + k}
                >
                  {v}
                </div>
              ))}
              <b className="row-label">pre</b>
              {pre.map((v, k) => (
                <div
                  key={k}
                  data-testid={"pre-" + k}
                  className={
                    "cell prefix " +
                    (v === null ? "empty " : "") +
                    (final && k === 1
                      ? "remove"
                      : (final && k === 4) || (activeLine === 4 && k === i)
                        ? "written"
                        : "")
                  }
                >
                  {v ?? "—"}
                </div>
              ))}
            </div>
          )}
          <div className="explanation">
            <Terminal size={17} />
            <p>{explanation}</p>
          </div>
          <div className="controls">
            <button className="primary" onClick={toggle} disabled={final}>
              {playing ? <Pause size={16} /> : <Play size={16} />}{" "}
              {playing ? "Pause" : "Play"}
            </button>
            <button
              className="secondary"
              onClick={() => move(step - 1)}
              disabled={step === 0}
            >
              <StepBack size={15} />
              Previous Step
            </button>
            <button
              className="secondary"
              onClick={() => move(step + 1)}
              disabled={final}
            >
              <StepForward size={15} />
              Next Step
            </button>
            <button className="subtle" onClick={() => move(0)}>
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
        </section>
        <div className="sim-side">
          <section className="panel code-panel">
            <div className="panel-title">
              <Code2 size={19} />
              <h2>{program ? "C++ source" : "Pseudocode"}</h2>
            </div>
            <ol
              ref={listing}
              className={program ? "custom-listing" : undefined}
            >
              {lines.map((line, k) => (
                <li
                  key={k}
                  className={activeLine === k + 1 ? "active" : ""}
                  aria-current={activeLine === k + 1 ? "step" : undefined}
                >
                  <span className="line-mark">
                    {activeLine === k + 1 ? "▸" : ""}
                  </span>
                  <span className="line-num">{k + 1}</span>
                  <code>{line}</code>
                </li>
              ))}
            </ol>
          </section>
          <section className="panel variables">
            <div className="panel-title">
              <Variable size={19} />
              <h2>Variables</h2>
            </div>
            <dl>
              {variables.map(([name, v]) => (
                <div
                  key={name}
                  className={
                    program
                      ? snap.accesses.some((a) => a.id === name && a.write)
                        ? "updated"
                        : ""
                      : (activeLine === 2 && name !== "sum") ||
                          (activeLine === 3 && name === "sum")
                        ? "updated"
                        : ""
                  }
                >
                  <dt>{name}</dt>
                  <dd>{v ?? "—"}</dd>
                </div>
              ))}
            </dl>
            {program && !variables.length && (
              <p className="muted">No scalar variables in scope.</p>
            )}
          </section>
        </div>
      </div>
      {program ? (
        <ProgramOutput frame={snap} program={program} />
      ) : (
        <section className={"panel range-panel " + (final ? "solved" : "")}>
          <div className="panel-title">
            <ScanLine size={19} />
            <h2>Range query</h2>
            {final && (
              <span className="count-pill">
                <Check size={13} />
                Solved
              </span>
            )}
          </div>
          <h3>What is the sum from index 2 to 4?</h3>
          {final ? (
            <>
              <div className="query-keys">
                <span className="total">
                  pre[4] = 15 · Total through index 4
                </span>
                <span className="subtract">
                  pre[1] = 6 · Remove indices 0–1
                </span>
              </div>
              <div className="formula">
                <code>sum(l, r) = pre[r] − (l &gt; 0 ? pre[l−1] : 0)</code>
                <strong>sum(2, 4) = pre[4] − pre[1] = 15 − 6 = 9</strong>
                <code>A[2] + A[3] + A[4] = 1 + 5 + 3 = 9</code>
              </div>
              <button className="secondary" onClick={() => go("Quests")}>
                <Flag size={15} />
                Open Quests
              </button>
            </>
          ) : (
            <p className="muted">
              Finish building the prefix array to reveal the calculation.
            </p>
          )}
        </section>
      )}
    </>
  );
}
