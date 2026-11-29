import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, UserRound } from "lucide-react";
import { api } from "./api.js";
import { algorithms } from "../algorithms.js";
import { challenges } from "../model.js";
import { accountAchievements } from "../learning/achievements.js";
import { AlgorithmIcon } from "../AlgorithmVisual.jsx";
import { Bar } from "../Dashboard.jsx";

const date = value => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";

function localHistory(attempts) {
  const recent = Object.entries(attempts || {}).flatMap(([questId, attempt]) => attempt?.status ? [{
    id: attempt.submissionId || questId,
    questId,
    source: attempt.source,
    status: attempt.status,
    submittedAt: attempt.submittedAt || attempt.time,
  }] : []).sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
  return {
    recent,
    stats: {
      total: recent.length,
      accepted: recent.filter(row => row.status === "Accepted").length,
      wrongAnswers: recent.filter(row => row.status === "Wrong Answer").length,
      judged: recent.filter(row => ["Accepted", "Wrong Answer", "Time Limit Exceeded", "Runtime Error", "Compilation Error"].includes(row.status)).length,
    },
  };
}

export default function ProfilePage({ state }) {
  const [history, setHistory] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api("/submission-history", { signal: controller.signal })
      .then(setHistory)
      .catch(() => {});
    return () => controller.abort();
  }, [state.attempts]);

  const { stats, recent } = history ?? localHistory(state.attempts);
  const completed = Object.keys(state.completed).length;
  const level = 1 + Math.floor(state.xp / 100);
  const successRate = stats.judged ? Math.round(stats.accepted / stats.judged * 100) : 0;

  async function viewCode(row) {
    setError("");
    try {
      const local = state.attempts?.[row.questId];
      if (typeof row.source === "string") setSelected(row);
      else if (local?.submissionId === row.id && typeof local.source === "string") setSelected(local);
      else setSelected(await api("/submissions/" + row.id));
    } catch (failure) {
      setError(failure.message);
    }
  }

  return (
    <div className="profile-page">
      <section className="panel profile-hero">
        <div className="profile-avatar"><UserRound size={34} /></div>
        <div className="profile-identity">
          <h1>Your learning profile</h1>
          <p>Progress on this device</p>
          <span className="profile-level">Level {level} · {state.xp} XP</span>
        </div>
      </section>
      <div className="profile-stats">
        {[
          ["Total submissions", stats.total], ["Accepted", stats.accepted], ["Wrong answers", stats.wrongAnswers],
          ["Quests solved", completed], ["Success rate", successRate + "%"], ["Total XP", state.xp],
        ].map(([label, value]) => <div className="panel profile-stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <section className="panel profile-learning">
        <div className="section-title"><h2>A little further, every day.</h2><span>{100 - state.xp % 100} XP to level {level + 1}</span></div>
        <div className="profile-algorithms">
          {algorithms.map(algorithm => {
            const quests = challenges.filter(q => q.algorithm === algorithm.id);
            const solved = quests.filter(q => state.completed[q.id]).length;
            return (
              <a href={"#quests/" + algorithm.id} className={"profile-algorithm tone-" + algorithm.color} key={algorithm.id}>
                <AlgorithmIcon algorithm={algorithm} />
                <div><strong>{algorithm.shortName}</strong><Bar value={solved / quests.length * 100} label={algorithm.shortName + " progress"} /></div>
                <span>{solved}/{quests.length}</span>
              </a>
            );
          })}
        </div>
      </section>
      <section className="profile-collection">
        <div className="section-title"><h2>Your milestones</h2><span>{Object.keys(state.achievements).length} / {accountAchievements.length} unlocked</span></div>
        <div className="profile-badges">
          {accountAchievements.map(achievement => {
            const unlocked = state.achievements[achievement.id];
            return (
              <article className={"panel profile-badge " + (unlocked ? "unlocked" : "locked")} key={achievement.id}>
                <Award size={27} />
                <div><h3>{achievement.name}</h3><p>{achievement.description}</p><small>{unlocked ? "Unlocked " + date(unlocked) : "Locked"}</small></div>
                {unlocked && <CheckCircle2 size={16} />}
              </article>
            );
          })}
        </div>
      </section>
      <section className="panel submission-history">
        <div className="section-title"><h2>Recent submissions</h2><span>Latest 20 quest attempts</span></div>
        {!recent.length ? <p>No submissions yet. <a href="#quests">Find your first quest.</a></p> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Quest</th><th>Result</th><th>Submitted</th><th>Solution</th></tr></thead>
              <tbody>{recent.map(row => (
                <tr key={row.id}>
                  <td>{challenges.find(q => q.id === row.questId)?.title || row.questId}</td>
                  <td><span className={row.status === "Accepted" ? "pass" : ""}>{row.status}</span></td>
                  <td>{date(row.submittedAt)}</td>
                  <td><button className="subtle" onClick={() => viewCode(row)}>View code</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {selected && (
          <div className="saved-solution">
            <div className="section-title"><h3>Saved solution · {selected.status}</h3><button className="subtle" onClick={() => setSelected(null)}>Close</button></div>
            <pre>{selected.source}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

