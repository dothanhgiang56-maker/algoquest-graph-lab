import React, { useState } from "react";
import {
  Check,
  Coins,
  Zap,
  LockKeyhole,
  Award,
  CodeXml,
  Lightbulb,
  ArrowRight,
  Search,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import { challenges, items } from "./model.js";
import { algorithms, algorithmById } from "./algorithms.js";
import { AlgorithmIcon } from "./AlgorithmVisual.jsx";
import { achievements, accountAchievements } from "./learning/achievements.js";
import { Bar } from "./Dashboard.jsx";
import { pageHref } from "./navigation.js";
import { PixelAvatar } from "./Art.jsx";
import QuestJudge from "./judge/QuestJudge.jsx";

export function QuestPage({
  state,
  openQuest,
  algorithm = "all",
  selectAlgorithm,
}) {
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [difficulty, setDifficulty] = useState("all");
  const visible = challenges.filter(
    (q) =>
      (algorithm === "all" || q.algorithm === algorithm) &&
      (difficulty === "all" || q.difficulty === difficulty) &&
      (q.title + " " + q.description)
        .toLowerCase()
        .includes(search.toLowerCase().trim()) &&
      (status === "all" ||
        (status === "completed"
          ? state.completed[q.id]
          : status === "attempted"
            ? state.attempts?.[q.id] && !state.completed[q.id]
            : !state.completed[q.id] && !state.attempts?.[q.id])),
  );
  const completed = Object.keys(state.completed).length;
  const clear = () => {
    setSearch("");
    setStatus("all");
    setDifficulty("all");
    selectAlgorithm("all");
  };
  return (
    <>
      <div className="page-heading split">
        <div>
          <span className="eyebrow">LEARN BY DOING</span>
          <h1>A problem worth solving.</h1>
          <p>Small challenges. Real code. One step closer to understanding.</p>
        </div>
        <div className="quest-total">
          <CheckCircle2 size={19} />
          <strong>
            {completed}
            <small> / {challenges.length}</small>
          </strong>
          <span>quests completed</span>
        </div>
      </div>
      <div
        className="quest-collection-nav"
        role="group"
        aria-label="Quest collections"
      >
        <button
          className={algorithm === "all" ? "active" : ""}
          aria-pressed={algorithm === "all"}
          onClick={() => selectAlgorithm("all")}
        >
          All quests <span>{challenges.length}</span>
        </button>
        {algorithms.map((a) => (
          <button
            key={a.id}
            className={
              algorithm === a.id ? "active tone-" + a.color : "tone-" + a.color
            }
            aria-pressed={algorithm === a.id}
            onClick={() => selectAlgorithm(a.id)}
          >
            <AlgorithmIcon algorithm={a} size={15} />
            {a.shortName}
            <span>{challenges.filter((q) => q.algorithm === a.id).length}</span>
          </button>
        ))}
      </div>
      <div className="quest-toolbar">
        <label className="search-field">
          <Search size={16} />
          <input
            aria-label="Search quests"
            placeholder="Search quests…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Difficulty
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
          >
            <option value="all">Any difficulty</option>
            {["Easy", "Medium", "Hard"].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Any status</option>
            <option value="new">Not started</option>
            <option value="attempted">Attempted</option>
            <option value="completed">Completed</option>
          </select>
        </label>
      </div>
      <div className="results-caption" role="status">
        {visible.length} quest{visible.length === 1 ? "" : "s"}
        {algorithm !== "all"
          ? " in " + algorithmById[algorithm].shortName
          : " to explore"}
        <span>{state.storage === "account" ? "Progress saved to your account" : "Guest progress · log in to save new submissions"}</span>
      </div>
      <div className="quest-catalog">
        {visible.map((q, i) => {
          const a = algorithmById[q.algorithm],
            done = !!state.completed[q.id];
          return (
            <article key={q.id} className={"panel quest-tile tone-" + a.color}>
              <div className="quest-tile-top">
                <span className="algorithm-icon">
                  <AlgorithmIcon algorithm={a} />
                </span>
                <span>{a.shortName}</span>
                <span className={"difficulty " + q.difficulty.toLowerCase()}>
                  {q.difficulty}
                </span>
              </div>
              <h2>
                <button onClick={() => openQuest(q)}>{q.title}</button>
              </h2>
              <p>{q.description}</p>
              <RewardAmounts q={q} />
              <div className="quest-tile-footer">
                <span className={"quest-state " + (done ? "done" : "")}>
                  {done ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}{" "}
                  {done
                    ? "Completed"
                    : state.attempts?.[q.id]
                      ? "Attempted"
                      : "Not started"}
                </span>
                <button className="subtle" onClick={() => openQuest(q)}>
                  {done ? "Review solution" : "Start quest"}
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <div className="empty-state panel">
          <Search size={26} />
          <h2>No quests match these filters</h2>
          <p>Choose another collection or reset your search.</p>
          <button className="secondary" onClick={clear}>
            Reset filters
          </button>
        </div>
      )}
    </>
  );
}

function RewardAmounts({ q }) {
  return (
    <div className="reward-amounts">
      <span>
        <Zap size={14} />+{q.xp} XP
      </span>
      <span>
        <Coins size={14} />+{q.bytes} BYTE
      </span>
    </div>
  );
}

export function QuestDetail({ q, attempt, submit }) {
  const a = algorithmById[q.algorithm];
  const [pane, setPane] = useState("problem");
  return (
    <div className={"quest-detail tone-" + a.color}>
      <div className="quest-detail-heading">
        <div className="quest-detail-tags">
          <span>{a.shortName}</span>
          <span className={"difficulty " + q.difficulty.toLowerCase()}>
            {q.difficulty}
          </span>
        </div>
        <h2 id="dialog-title">{q.title}</h2>
        <RewardAmounts q={q} />
      </div>
      <div
        className="quest-detail-tabs"
        role="tablist"
        aria-label="Quest workspace"
      >
        {[
          ["problem", "Problem"],
          ["solution", "Code & tests"],
        ].map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={"quest-tab-" + id}
            tabIndex={pane === id ? 0 : -1}
            aria-selected={pane === id}
            aria-controls={"quest-panel-" + id}
            onClick={() => setPane(id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                const next = id === "problem" ? "solution" : "problem";
                setPane(next);
                document.getElementById("quest-tab-" + next).focus();
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={"quest-detail-layout pane-" + pane}>
        <section
          id="quest-panel-problem"
          className="problem-statement"
          aria-label="Problem statement"
        >
          <h3>Your challenge</h3>
          <p>{q.task}</p>
          <h3>Input</h3>
          <p>{q.inputFormat}</p>
          <h3>Output</h3>
          <p>{q.outputFormat}</p>
          <h3>Constraints</h3>
          <p>{q.constraints}</p>
          <div className="sample-pair">
            <div>
              <h3>Sample input</h3>
              <pre>{q.sampleInput}</pre>
            </div>
            <div>
              <h3>Sample output</h3>
              <pre>{q.sampleOutput}</pre>
            </div>
          </div>
          <details className="quest-hint">
            <summary>
              <Lightbulb size={15} />
              Need a hint?
            </summary>
            <p>{q.hint}</p>
          </details>
          <details className="quest-hint">
            <summary>What your solution needs to do</summary>
            <p>{q.behavior}</p>
          </details>
          <a className="text-link" href={pageHref("Simulator", q.algorithm)}>
            Explore the {a.shortName} simulator
            <ArrowRight size={14} />
          </a>
        </section>
        <div id="quest-panel-solution" className="solution-panel">
          <QuestJudge
            key={q.id}
            id={q.id}
            attempt={attempt}
            onResult={submit}
          />
        </div>
      </div>
    </div>
  );
}

export function AchievementPage({ state }) {
  const collection = state.storage === "account" ? accountAchievements : achievements;
  const [filter, setFilter] = useState("all");
  const unlocked = Object.keys(state.achievements).length;
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">PROOF OF PRACTICE</span>
        <h1>Every step leaves a mark.</h1>
        <p>
          Earn achievements by solving quests. Each one tells a part of your
          learning story.
        </p>
      </div>
      <section className="panel achievement-overview">
        <div className="achievement-emblem">
          <Award size={35} />
        </div>
        <div>
          <h2>
            {unlocked}{" "}
            <span>of {collection.length} achievements unlocked</span>
          </h2>
          <p>Complete every test in a quest to make progress.</p>
          <Bar
            value={(unlocked / collection.length) * 100}
            label="Achievements unlocked"
          />
        </div>
        <span className="local-chip">{state.storage === "account" ? "Saved to your account" : "Saved on this device"}</span>
      </section>
      <div className="filter-row" role="group" aria-label="Achievement filter">
        {[
          ["all", "All achievements"],
          ["unlocked", "Unlocked"],
          ["locked", "In progress"],
        ].map(([id, name]) => (
          <button
            key={id}
            className={filter === id ? "active" : ""}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="achievement-grid">
        {collection
          .filter(
            (a) =>
              filter === "all" ||
              (filter === "unlocked") === !!state.achievements[a.id],
          )
          .map((a) => {
            const algorithm = algorithmById[a.category] || { color: "violet", shortName: "All algorithms", icon: "layers" };
            const count = a.everyAlgorithm ? new Set(challenges.filter(q => state.completed[q.id]).map(q => q.algorithm)).size : challenges.filter(
              (q) => (a.category === "all" || q.algorithm === a.category) && state.completed[q.id],
            ).length;
            const total = a.all
              ? challenges.filter((q) => q.algorithm === a.category).length
              : a.required;
            const date = state.achievements[a.id];
            return (
              <article
                key={a.id}
                className={
                  "panel achievement-card tone-" +
                  algorithm.color +
                  (date ? " unlocked" : " locked")
                }
              >
                <div className="achievement-card-top">
                  <span className="achievement-medal">
                    <AlgorithmIcon algorithm={algorithm} size={28} />
                  </span>
                  <span className="achievement-lock">
                    {date ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <LockKeyhole size={16} />
                    )}{" "}
                    {date ? "Unlocked" : "Locked"}
                  </span>
                </div>
                <span className="eyebrow">{algorithm.shortName}</span>
                <h2>{a.name}</h2>
                <p>{a.description}</p>
                <div className="achievement-progress">
                  <Bar
                    value={(Math.min(count, total) / total) * 100}
                    label={a.name + " progress"}
                  />
                  <span>
                    {Math.min(count, total)} / {total}
                  </span>
                </div>
                {date ? (
                  <time dateTime={date}>
                    Unlocked{" "}
                    {new Date(date).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                ) : (
                  <a
                    className="text-link"
                    href={pageHref("Quests", a.category)}
                  >
                    Explore quests
                    <ArrowRight size={14} />
                  </a>
                )}
              </article>
            );
          })}
      </div>
      {filter === "unlocked" && !unlocked && (
        <div className="empty-state panel">
          <Award size={30} />
          <h2>Your first achievement is waiting</h2>
          <p>Solve a quest to start your collection.</p>
          <a className="secondary" href="#quests">
            Find a quest
            <ArrowRight size={15} />
          </a>
        </div>
      )}
    </>
  );
}

export function RewardPage({ state, redeem }) {
  return (
    <>
      <div className="page-heading split">
        <div>
          <span className="eyebrow">A LITTLE SOMETHING EARNED</span>
          <h1>Practice has its perks.</h1>
          <p>
            Exchange the BYTE you earn from accepted solutions for collectibles.
          </p>
        </div>
        <span className="balance-chip">
          <Coins size={17} />
          {state.bytes} BYTE
        </span>
      </div>
      <div className="shop-grid">
        {items.map((item, i) => {
          const owned = state.owned.includes(item.id),
            short = Math.max(0, item.price - state.bytes);
          return (
            <article className="panel shop-card" key={item.id}>
              <div className={"item-art art-" + item.id}>
                {i === 0 ? (
                  <PixelAvatar />
                ) : i === 1 ? (
                  <div className="terminal-art">
                    <div>
                      <i />
                      <i />
                      <i />
                    </div>
                    <CodeXml size={42} />
                  </div>
                ) : (
                  <div className="badge-art">
                    <Award size={61} strokeWidth={1.6} />
                  </div>
                )}
              </div>
              <div className="shop-body">
                <h2>{item.title}</h2>
                <p className="price">
                  <Coins size={15} />
                  {item.price} BYTE
                </p>
                <button
                  className={owned ? "secondary owned" : "primary"}
                  disabled={owned || short > 0}
                  onClick={() => redeem(item)}
                >
                  {owned ? (
                    <>
                      <Check size={15} />
                      Owned
                    </>
                  ) : (
                    "Redeem"
                  )}
                </button>
                {!owned && short > 0 && <small>{short} more BYTE needed</small>}
              </div>
            </article>
          );
        })}
      </div>
      <section className="panel rewards-note">
        <Award size={24} />
        <div>
          <h2>Collect milestones, too.</h2>
          <p>Your achievements unlock automatically as you complete quests.</p>
        </div>
        <a className="secondary" href="#achievements">
          View achievements
          <ArrowRight size={15} />
        </a>
      </section>
    </>
  );
}
