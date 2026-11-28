import React from "react";
import {
  Check,
  Coins,
  Zap,
  Flag,
  LockKeyhole,
  Award,
  ShieldCheck,
  CodeXml,
  Lightbulb,
} from "lucide-react";
import { challenges, items } from "./model";
import { questIcons } from "./Dashboard";
import { PixelAvatar } from "./Art";
import QuestJudge from "./judge/QuestJudge";

export function QuestPage({ state, openQuest }) {
  return (
    <>
      <div className="page-heading">
        <h1>Quests</h1>
        <p>
          Put your prefix sum skills into practice. Start with any challenge.
        </p>
      </div>
      <div className="section-heading">
        <span>
          <Flag size={18} />
          Prefix Sum challenges
        </span>
        <span className="count-pill">
          {Object.keys(state.completed).length}/3 completed
        </span>
      </div>
      <div className="quest-list">
        {challenges.map((q, i) => {
          const Icon = questIcons[i],
            done = !!state.completed[q.id];
          return (
            <article
              className={"panel quest-card " + q.difficulty.toLowerCase()}
              key={q.id}
            >
              <div className="quest-node">
                <Icon size={26} />
              </div>
              <div className="quest-info">
                <div className="quest-meta">
                  <span className="difficulty">{q.difficulty}</span>
                  <span className={"quest-status " + (done ? "done" : "")}>
                    {done ? (
                      <>
                        <Check size={13} />
                        Completed
                      </>
                    ) : state.attempts?.[q.id] ? (
                      "Attempted"
                    ) : (
                      "Not started"
                    )}
                  </span>
                </div>
                <h2>{q.title}</h2>
                <p>{q.description}</p>
                <RewardAmounts q={q} />
              </div>
              <button
                className={done ? "secondary" : "primary"}
                onClick={() => openQuest(q)}
              >
                {done ? "Review" : "Start"}
              </button>
            </article>
          );
        })}
      </div>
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
  return (
    <div className={q.difficulty.toLowerCase()}>
      <span className="difficulty">{q.difficulty}</span>
      <h2 id="dialog-title">{q.title}</h2>
      <p>{q.task}</p>
      <div className="example">
        <span>Sample array</span>
        <code>A = [2, 4, 1, 5, 3]</code>
        <span>Expected result</span>
        {q.examples.map((line) => (
          <code key={line}>{line}</code>
        ))}
      </div>
      <div className="hint">
        <Lightbulb size={17} />
        <p>{q.hint}</p>
      </div>
      <RewardAmounts q={q} />
      <QuestJudge key={q.id} id={q.id} attempt={attempt} onResult={submit} />
    </div>
  );
}

export function RewardPage({ state, redeem }) {
  const verified = !!state.achievement;
  return (
    <>
      <div className="page-heading split">
        <div>
          <h1>Rewards</h1>
          <p>Exchange your BYTE for collectibles and view your achievement.</p>
        </div>
        <span className="balance-chip">
          <Coins size={16} />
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
      <section className={"panel verification " + (verified ? "verified" : "")}>
        <div className="panel-title">
          <ShieldCheck size={20} />
          <h2>Achievement verification</h2>
        </div>
        <div className="verification-body">
          <div className="medal">
            {verified ? <Award size={39} /> : <LockKeyhole size={30} />}
          </div>
          <div>
            <h3>Prefix Explorer</h3>
            <p>
              {verified
                ? "All three Prefix Sum challenges completed."
                : "Complete all three challenges to unlock this achievement."}
            </p>
          </div>
          <span className="count-pill">
            {verified ? "Demo Verified" : "Locked"}
          </span>
        </div>
        {verified && (
          <dl className="verify-data">
            {[
              ["Achievement", "Prefix Explorer"],
              ["Network", "Solana Devnet"],
              ["Status", "Demo Verified"],
              ["Transaction", state.achievement.transaction],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="verify-note">
          Simulated verification for this demo. No transaction was sent to
          Solana.
        </p>
      </section>
    </>
  );
}
