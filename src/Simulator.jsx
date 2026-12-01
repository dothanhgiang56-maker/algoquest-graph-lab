import React, { useLayoutEffect, useMemo, useRef } from "react";
import { algorithms, algorithmById } from "./algorithms.js";
import { AlgorithmIcon } from "./AlgorithmVisual.jsx";
import { pageHref } from "./navigation.js";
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
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { snapshots, DATA, code } from "./model";
import { Bar } from "./Dashboard";
import { CustomMemory, ProgramOutput } from "./CodeLab";
import { cppAlgorithmProgram } from "./cpp/algorithm-examples.js";

export default function Simulator(props) {
  const algorithm =
    algorithmById[props.algorithm] || algorithmById["prefix-sum"];
  const courseProgram = useMemo(() => {
    return cppAlgorithmProgram(algorithm.id);
  }, [algorithm.id]);
  const shownProgram = props.program || courseProgram;
  return (
    <>
      <a className="back-link" href="#dashboard">
        <ArrowLeft size={15} />
        All algorithms
      </a>
      <div className={"simulator-heading tone-" + algorithm.color}>
        <div className="simulator-title">
          <span className="algorithm-icon">
            <AlgorithmIcon algorithm={algorithm} size={24} />
          </span>
          <div>
            <span className="eyebrow">{algorithm.category} / SIMULATOR</span>
            <h1>{algorithm.name}</h1>
          </div>
        </div>
        <label className="algorithm-picker">
          Switch algorithm
          <select
            value={algorithm.id}
            onChange={(e) => props.selectAlgorithm(e.target.value)}
          >
            {algorithms.map((a) => (
              <option value={a.id} key={a.id}>
                {a.shortName}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="algorithm-context">
        <p>{algorithm.explanation}</p>
        <div>
          <span>
            <b>Time</b>
            <code>{algorithm.time}</code>
          </span>
          <span>
            <b>Space</b>
            <code>{algorithm.space}</code>
          </span>
          <span>
            <b>Before you start</b>
            {algorithm.prerequisite}
          </span>
        </div>
      </section>
      <AlgorithmSimulator
        {...props}
        algorithm={algorithm}
        program={shownProgram}
        custom={Boolean(props.program)}
        editCode={() => props.editCode(shownProgram)}
      />
      <div className="simulator-next panel">
        <div>
          <h2>Ready to put it into practice?</h2>
          <p>Test your understanding with a {algorithm.shortName} quest.</p>
        </div>
        <a className="secondary" href={pageHref("Quests", algorithm.id)}>
          Explore quests <ArrowRight size={15} />
        </a>
      </div>
    </>
  );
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
  speed,
  setSpeed,
  algorithm,
  custom,
}) {
  const frames = program?.frames ?? snapshots;
  const snap = frames[Math.min(step, frames.length - 1)],
    final = step >= frames.length - 1;
  const { i, pre, sum, currentValue } = snap;
  const activeLine = program ? snap.line : snap.activeLine;
  const explanation = program ? snap.action : snap.explanation;
  const lines = program?.lines ?? code;
  const variables = program
    ? Object.entries(snap.variables)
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
          <h2>
            {program
              ? custom
                ? "Custom code workspace"
                : `${algorithm.name} in C++`
              : "Build the running total"}
          </h2>
          <p>
            {program
              ? custom
                ? `Trace your ${program.language === "javascript" ? "JavaScript" : program.language === "pseudocode" ? "pseudocode" : "C++"} program one operation at a time.`
                : "Follow the built-in C++ implementation line by line, then load your own code and input."
              : "Trace the prefix array one operation at a time."}
          </p>
        </div>
        <div className="program-actions">
          {custom && (
            <button className="secondary" onClick={showCourse}>
              Back to {algorithm.shortName}
            </button>
          )}
          <button className="primary" onClick={editCode}>
            <Code2 size={16} />
            {custom ? "Edit code" : "Load C++ code"}
          </button>
        </div>
      </div>
      <div className="sim-layout">
        <section className="panel sim-array">
          <div className="panel-title">
            <Braces size={20} />
            <h2>{program ? "Automatic 2D trace" : "Prefix Sum"}</h2>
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
        <div className="sim-side">
          <section className="panel code-panel">
            <div className="panel-title">
              <Code2 size={19} />
              <h2>{program ? (program.language === "javascript" ? "JavaScript source" : program.language === "pseudocode" ? "Pseudocode" : "C++ source") : "Pseudocode"}</h2>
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
                      ? snap.changedVars.includes(name)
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
