import React from "react";
import {
  BookOpen,
  Play,
  Layers3,
  Flag,
  Zap,
  Coins,
  Trophy,
  Route,
  CalendarDays,
  Check,
  Braces,
  Boxes,
  Circle,
  Target,
} from "lucide-react";
import { ArrayArt } from "./Art";
import { challenges } from "./model";

export const questIcons = [Braces, Layers3, Boxes];
export function Bar({ value, label, color = "" }) {
  return (
    <div
      className={"bar " + color}
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: value + "%" }} />
    </div>
  );
}
export function Dashboard({ state, go, openQuest, today }) {
  const count = Object.keys(state.completed).length;
  const level = 1 + Math.floor(state.xp / 100);
  const doneToday = Object.values(state.completed).some(
    (time) => new Date(time).toDateString() === today,
  );
  return (
    <>
      <div className="page-heading">
        <h1>Dashboard</h1>
        <p>Your learning journey, at a glance.</p>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <span className="course-label">
            <BookOpen size={14} /> Featured course
          </span>
          <h2>Prefix Sum</h2>
          <p>
            Build a running total and answer range queries
            <br className="desktop-break" /> in constant time.
          </p>
          <div className="hero-actions">
            <button className="primary" onClick={() => go("Simulator")}>
              <Play size={16} fill="currentColor" />
              Start Quest
            </button>
            <span className="hero-meta">
              <Flag size={15} />3 challenges
            </span>
          </div>
        </div>
        <ArrayArt />
      </section>
      <div className="stat-grid">
        <section className="panel stat violet">
          <div className="stat-top">
            <span className="icon-box">
              <Trophy />
            </span>
            <h3>Explorer level</h3>
          </div>
          <strong>
            <span className="stat-word">Level </span>
            {level}
          </strong>
          <p>
            {state.xp % 100} / 100 XP to Level {level + 1}
          </p>
          <Bar value={state.xp % 100} label="Experience toward next level" />
        </section>
        <section className="panel stat cyan">
          <div className="stat-top">
            <span className="icon-box">
              <Zap />
            </span>
            <h3>Total XP</h3>
          </div>
          <strong>
            {state.xp}
            <small>XP</small>
          </strong>
          <p>Experience earned</p>
          <svg className="sparkline" viewBox="0 0 115 40" aria-hidden="true">
            <defs>
              <linearGradient id="spark" x2="0" y2="1">
                <stop stopColor="#45cec7" stopOpacity=".14" />
                <stop offset="1" stopColor="#45cec7" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 36 18 28 31 31 45 21 59 25 74 16 86 19 112 3V40H0Z"
              fill="url(#spark)"
            />
            <path
              d="M0 36 18 28 31 31 45 21 59 25 74 16 86 19 112 3"
              stroke="#367778"
              strokeWidth="1.5"
              fill="none"
              strokeDasharray="3 4"
            />
          </svg>
        </section>
        <section className="panel stat gold">
          <div className="stat-top">
            <span className="icon-box">
              <Coins />
            </span>
            <h3>BYTE balance</h3>
          </div>
          <strong>
            {state.bytes}
            <small>BYTE</small>
          </strong>
          <p>Available for rewards</p>
          <Coins className="coin-watermark" size={66} strokeWidth={1} />
        </section>
      </div>
      <div className="dashboard-lower">
        <section className="panel progress-panel">
          <div className="panel-title">
            <Route size={19} />
            <h2>Learning Progress</h2>
            <span className="count-pill">{count}/3</span>
          </div>
          <div className="progress-caption">
            <span>Challenges completed</span>
            <b>{Math.round((count / 3) * 100)}%</b>
          </div>
          <Bar label="Challenges completed" value={(count / 3) * 100} />
          <div className="mini-path">
            {challenges.map((q, i) => {
              const Icon = questIcons[i];
              return (
                <button
                  key={q.id}
                  onClick={() => openQuest(q)}
                  className={"mini-node " + q.difficulty.toLowerCase()}
                  aria-label={"Open " + q.title}
                >
                  <span className="node-icon">
                    {state.completed[q.id] ? <Check /> : <Icon />}
                  </span>
                  <span className="node-level">{q.difficulty}</span>
                  <b>{q.title}</b>
                </button>
              );
            })}
          </div>
        </section>
        <section className="panel daily-panel">
          <div className="panel-title">
            <CalendarDays size={19} />
            <h2>Daily Quest</h2>
          </div>
          <div className="daily-icon">
            <Target size={28} />
          </div>
          <h3>Complete one Prefix Sum challenge today</h3>
          <div
            className={
              "daily-status " + (doneToday || count === 3 ? "done" : "")
            }
          >
            {doneToday || count === 3 ? (
              <Check size={14} />
            ) : (
              <Circle size={11} />
            )}{" "}
            {doneToday
              ? "Completed today"
              : count === 3
                ? "Course complete"
                : "Not completed"}
          </div>
        </section>
      </div>
    </>
  );
}
