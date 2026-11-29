import React, { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  BookOpen,
  Check,
  Trophy,
  Zap,
  Layers3,
  Braces,
  Boxes,
} from "lucide-react";
import { algorithms, algorithmCategories } from "./algorithms.js";
import { AlgorithmIcon, AlgorithmVisual } from "./AlgorithmVisual.jsx";
import { challenges } from "./model.js";
import { pageHref } from "./navigation.js";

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
export function Dashboard({ state, go, openQuest, selectAlgorithm }) {
  const [category, setCategory] = useState("All algorithms");
  const [search, setSearch] = useState("");
  const visible = algorithms.filter(
    (a) =>
      (category === "All algorithms" || a.category === category) &&
      (a.name + " " + a.shortName + " " + a.description)
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const completed = Object.keys(state.completed).length;
  const nextQuest = challenges.find((q) => !state.completed[q.id]);
  return (
    <>
      <div className="discovery-heading">
        <div>
          <span className="eyebrow">YOUR ALGORITHM WORKSPACE</span>
          <h1>
            A little curiosity.
            <br />
            <span>A new way to think.</span>
          </h1>
          <p>Pick an algorithm. See it in motion. Make it your own.</p>
        </div>
        <div className="discovery-mark" aria-hidden="true">
          <span>[</span>
          <div>
            <i />
            <i />
            <i />
            <i />
          </div>
          <span>]</span>
        </div>
      </div>
      <section className="library" aria-labelledby="library-title">
        <div className="library-heading">
          <div>
            <h2 id="library-title">
              Explore algorithms <span>{algorithms.length}</span>
            </h2>
            <p>From a first search to the shortest path.</p>
          </div>
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Search algorithms"
              placeholder="Find an algorithm…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button aria-label="Clear search" onClick={() => setSearch("")}>
                ×
              </button>
            )}
          </label>
        </div>
        <div
          className="filter-row"
          role="group"
          aria-label="Algorithm categories"
        >
          {algorithmCategories.map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              className={category === c ? "active" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
              {c === "All algorithms" && <span>{algorithms.length}</span>}
            </button>
          ))}
        </div>
        <div className="algorithm-grid">
          {visible.map((a) => (
            <a
              key={a.id}
              className={"algorithm-card tone-" + a.color}
              href={pageHref("Simulator", a.id)}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  selectAlgorithm(a.id);
                }
              }}
            >
              <div className="algorithm-card-top">
                <span className="algorithm-icon">
                  <AlgorithmIcon algorithm={a} />
                </span>
                <span className="card-category">{a.category}</span>
                <ArrowUpRight size={19} className="card-arrow" />
              </div>
              <AlgorithmVisual id={a.id} />
              <div className="algorithm-card-copy">
                <div className="algorithm-title">
                  <h3>{a.shortName}</h3>
                  <span className={"difficulty " + a.difficulty.toLowerCase()}>
                    {a.difficulty}
                  </span>
                </div>
                <p>{a.description}</p>
              </div>
              <div className="algorithm-card-footer">
                <code>
                  {a.id === "prefix-sum" ? "O(n) preprocessing" : a.time}
                </code>
                <span>
                  Explore algorithm <ArrowRight size={14} />
                </span>
              </div>
            </a>
          ))}
        </div>
        {!visible.length && (
          <div className="empty-state panel">
            <Search size={27} />
            <h3>No algorithms found</h3>
            <p>Try another name or browse all algorithms.</p>
            <button
              className="secondary"
              onClick={() => {
                setSearch("");
                setCategory("All algorithms");
              }}
            >
              Show all algorithms
            </button>
          </div>
        )}
      </section>
      <section
        className="learning-strip panel"
        aria-label="Your learning progress"
      >
        <div className="learning-strip-title">
          <span className="algorithm-icon">
            <Trophy size={21} />
          </span>
          <div>
            <h2>Your next small win</h2>
            <p>
              {completed
                ? `${completed} of ${challenges.length} quests completed${state.storage === "account" ? "." : " on this device."}`
                : "Turn what you explore into something you can solve."}
            </p>
          </div>
        </div>
        <div className="learning-metrics">
          <span>
            <Zap size={15} />
            <b>{state.xp}</b> XP
          </span>
          <span>
            <Check size={15} />
            <b>{completed}</b> completed
          </span>
        </div>
        {nextQuest ? (
          <button className="secondary" onClick={() => openQuest(nextQuest)}>
            Try a quest <ArrowRight size={15} />
          </button>
        ) : (
          <button className="secondary" onClick={() => go("Achievements")}>
            View achievements <ArrowRight size={15} />
          </button>
        )}
      </section>
      <p className="workspace-note">
        <BookOpen size={14} /> {state.storage === "account" ? "Learn at your own pace. Your progress is saved to your account." : "Explore at your own pace. Log in to save new submissions and earn achievements."}
      </p>
    </>
  );
}
