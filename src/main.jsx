import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  SquareTerminal,
  Route,
  Gift,
  RotateCcw,
  ChevronRight,
  Coins,
  Check,
  X,
  Award,
  MoreHorizontal,
  Zap,
  HardDrive,
  UserRound,
  LogOut,
} from "lucide-react";
import { Dashboard, Bar } from "./Dashboard.jsx";
import Simulator from "./Simulator.jsx";
import { CodeEditor, readLab, saveLab } from "./CodeLab.jsx";
import {
  QuestPage,
  QuestDetail,
  RewardPage,
  AchievementPage,
} from "./Challenges.jsx";
import { readProgress, changeProgress, KEY, snapshots } from "./model.js";
import { algorithmById } from "./algorithms.js";
import { achievements } from "./learning/achievements.js";
import { parseRoute, pageHref } from "./navigation.js";
import "./style.css";
import "./experience.css";
import { AccountProvider, useAccount } from "./account/AccountContext.jsx";
import { api } from "./account/api.js";
import AuthPage from "./account/AuthPage.jsx";
import ProfilePage from "./account/ProfilePage.jsx";
import "./account/account.css";
import { cppAlgorithmProgram } from "./cpp/algorithm-examples.js";

const brandIcon = document.querySelector('link[rel="icon"]').href;
const pages = {
  Dashboard: LayoutDashboard,
  Simulator: SquareTerminal,
  Quests: Route,
  Achievements: Award,
  Rewards: Gift,
  Profile: UserRound,
};

function Dialog({ children, close, kind }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className={"dialog " + kind}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <button aria-label="Close dialog" className="dialog-x" onClick={close}>
        <X size={19} />
      </button>
      {children}
    </dialog>
  );
}

function App() {
  const account = useAccount();
  const [route, setRoute] = useState(() => parseRoute(location.hash || (location.pathname.startsWith("/profile/") ? "#" + location.pathname.slice(1) : "")));
  const [legacyState, setLegacyState] = useState(readProgress);
  const state = account.user ? account.progress : legacyState;
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(850);
  const [dialog, setDialog] = useState(null),
    [toast, setToast] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [lab, setLab] = useState(readLab);
  const lastAlgorithm = useRef(
    route.page === "Simulator" ? route.algorithm : "prefix-sum",
  );
  const page = route.page;
  const selectedAlgorithm =
    page === "Simulator" ? route.algorithm : lastAlgorithm.current;
  const activeProgram = lab.active ? lab.program : null;
  const traceLength =
    activeProgram?.frames.length ??
    cppAlgorithmProgram(selectedAlgorithm)?.frames.length ??
    snapshots.length;
  function switchProgram(nextLab) {
    setPlaying(false);
    setStep(0);
    setLab(nextLab);
    saveLab(nextLab);
    setDialog(null);
  }
  function go(name, algorithm) {
    const hash = pageHref(
      name,
      algorithm || (name === "Simulator" ? lastAlgorithm.current : "all"),
    );
    setDialog(null);
    setPlaying(false);
    setMobileMenu(false);
    if (location.hash !== hash) location.hash = hash;
    else setRoute(parseRoute(hash));
    window.scrollTo(0, 0);
  }
  function selectAlgorithm(id) {
    switchProgram({ ...lab, active: false });
    go("Simulator", id);
  }
  useEffect(() => {
    function navigate() {
      setRoute(parseRoute(location.hash));
      setPlaying(false);
      setStep(0);
      setDialog(null);
      setMobileMenu(false);
      window.scrollTo(0, 0);
    }
    function sync(e) {
      if (e.key === KEY || e.key === null) {
        setLegacyState(readProgress());
        if (e.newValue === null) setDialog(null);
      }
    }
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    if (page === "Simulator") lastAlgorithm.current = route.algorithm;
    const name =
      page === "Simulator"
        ? algorithmById[route.algorithm].shortName + " · Simulator"
        : page;
    document.title = name + " | AlgoQuest";
  }, [page, route.algorithm]);
  useEffect(() => {
    if (!playing || page !== "Simulator")
      return;
    const timer = setTimeout(() => {
      const next = Math.min(step + 1, traceLength - 1);
      setStep(next);
      if (next === traceLength - 1) setPlaying(false);
    }, speed);
    return () => clearTimeout(timer);
  }, [playing, page, route.algorithm, step, traceLength, speed]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  async function apply(action, target, attempt) {
    try {
      if (account.user) {
        if (action === "redeem") {
          await api("/rewards/redeem", { method: "POST", body: { itemId: target.id } });
          await account.refreshProgress();
          setToast(target.title + " added to your collection");
        } else if (action === "submit") {
          const before = account.progress;
          const next = await account.refreshProgress();
          setToast(next.xp > before.xp ? `${target.title} complete · +${next.xp - before.xp} XP` : `Result saved · ${attempt.status}`);
        }
        return;
      }
      if (action !== "reset") { go("Login"); return; }
      const result = await changeProgress(action, target?.id, attempt);
      setLegacyState(result.state);
      if (!result.changed) return;
      if (action === "submit" && result.awarded) {
        const unlocked = result.unlocked?.length
          ? " · Unlocked: " +
            result.unlocked
              .map((id) => achievements.find((a) => a.id === id).name)
              .join(", ")
          : "";
        setToast(
          `${target.title} complete · +${target.xp} XP · +${target.bytes} BYTE${unlocked}`,
        );
      } else if (action === "redeem")
        setToast(target.title + " added to your collection");
      else if (action === "reset") {
        switchProgram({ program: null, active: false });
        go("Dashboard");
        setToast("Progress on this device has been reset");
      }
    } catch (error) {
      setToast(error.message || "Progress could not be saved. Please try again.");
    }
  }
  const openQuest = (q) => setDialog({ type: "quest", q });
  const openReset = () => {
    setPlaying(false);
    setMobileMenu(false);
    setDialog({ type: "reset" });
  };
  const level = 1 + Math.floor(state.xp / 100);
  async function logout() {
    try { await account.logout(); setDialog(null); go("Dashboard"); }
    catch (error) { setToast(error.message); }
  }
  return (
    <div className="app-shell">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content").focus();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <a className="brand" href="#dashboard" aria-label="AlgoQuest home">
          <img src={brandIcon} alt="" />
          <span>
            Algo<span>Quest</span>
            <small>LEARN. TRACE. SOLVE.</small>
          </span>
        </a>
        <span className="nav-caption">WORKSPACE</span>
        <nav aria-label="Main navigation">
          {Object.entries(pages).map(([name, Icon]) => (
            <a
              className={"nav-item " + (page === name ? "selected" : "")}
              key={name}
              aria-current={page === name ? "page" : undefined}
              href={pageHref(
                name,
                name === "Simulator" ? selectedAlgorithm : undefined,
              )}
            >
              <Icon size={19} />
              <span>{name}</span>
              {page === name && <i className="nav-active-dot" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-learning">
          <span className="eyebrow">YOUR LEARNING JOURNEY</span>
          <div>
            <strong>Level {level}</strong>
            <span>{state.xp} XP</span>
          </div>
          <Bar value={state.xp % 100} label="Progress to next level" />
          <p>{100 - (state.xp % 100)} XP to the next level</p>
        </div>
        <div className="sidebar-bottom">
          <div className="local-state">
            <HardDrive size={14} />
            {account.user ? "Saved to your account" : "Guest · local progress"}
          </div>
          {account.user ? <button onClick={logout}><LogOut size={14} />Log out</button> : <button onClick={openReset}>
            <RotateCcw size={14} />
            Reset progress
          </button>}
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <b>{page}</b>
          </div>
          <a className="mobile-brand" href="#dashboard">
            <img src={brandIcon} alt="" />
            AlgoQuest
          </a>
          <div className="header-progress">
            {account.user ? <a className="account-nav-link" href="#profile"><UserRound size={15} /><span>{account.user.username}</span></a> : <a className="account-nav-link" href="#login">Log in</a>}
            <span className="header-xp">
              <Zap size={14} />
              {state.xp} XP
            </span>
            <span
              className="header-balance"
              aria-label={state.bytes + " BYTE balance"}
            >
              <Coins size={15} />
              {state.bytes} BYTE
            </span>
            <button
              className="mobile-menu"
              aria-label="Workspace options"
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              <MoreHorizontal size={21} />
            </button>
          </div>
          {mobileMenu && (
            <button className="mobile-reset secondary" onClick={account.user ? logout : openReset}>
              {account.user ? <LogOut size={15} /> : <RotateCcw size={15} />}
              {account.user ? "Log out" : "Reset local progress"}
            </button>
          )}
        </header>
        <main
          id="main-content"
          tabIndex="-1"
          className="mx-auto w-full min-w-0"
        >
          {account.error && <div className="account-notice" role="alert">{account.error}<button className="subtle" onClick={() => account.refresh().catch(() => {})}>Retry</button></div>}
          {page === "Login" && <AuthPage key="login" go={go} />}
          {page === "Register" && <AuthPage key="register" register go={go} />}
          {page === "Profile" && (account.loading ? <p role="status">Loading account…</p> : <ProfilePage username={route.username} />)}
          {page === "Dashboard" && (
            <Dashboard
              state={state}
              go={go}
              selectAlgorithm={selectAlgorithm}
              openQuest={openQuest}
            />
          )}
          {page === "Simulator" && (
            <Simulator
              algorithm={route.algorithm}
              selectAlgorithm={selectAlgorithm}
              program={activeProgram}
              editCode={(program) => {
                setPlaying(false);
                setDialog({
                  type: "code-editor",
                  program,
                  preferProgram: Boolean(program),
                });
              }}
              showCourse={() => switchProgram({ ...lab, active: false })}
              step={step}
              playing={playing}
              move={(n) => {
                setPlaying(false);
                setStep(n);
              }}
              toggle={() => setPlaying((p) => !p)}
              speed={speed}
              setSpeed={setSpeed}
              go={(name) => go(name, "prefix-sum")}
            />
          )}
          {page === "Quests" && (
            <QuestPage
              state={state}
              openQuest={openQuest}
              algorithm={route.algorithm}
              selectAlgorithm={(id) => go("Quests", id)}
            />
          )}
          {page === "Achievements" && <AchievementPage state={state} />}
          {page === "Rewards" && (
            <RewardPage
              state={state}
              redeem={(item) => apply("redeem", item)}
            />
          )}
        </main>
      </div>
      {dialog && (
        <Dialog
          key={dialog.type + (dialog.q?.id || "")}
          close={() => setDialog(null)}
          kind={dialog.type}
        >
          {dialog.type === "code-editor" && (
            <CodeEditor
              program={dialog.program || lab.program}
              preferProgram={dialog.preferProgram}
              onLoad={(program) => switchProgram({ program, active: true })}
              cancel={() => setDialog(null)}
            />
          )}
          {dialog.type === "quest" && (
            <QuestDetail
              key={account.user?.id || "guest"}
              q={dialog.q}
              attempt={state.attempts?.[dialog.q.id]}
              submit={(attempt) => apply("submit", dialog.q, attempt)}
            />
          )}
          {dialog.type === "reset" && (
            <>
              <RotateCcw size={28} />
              <h2 id="dialog-title">Reset progress on this device?</h2>
              <p>
                This clears your completed quests, XP, BYTE, collectibles and
                achievements in this browser. This cannot be undone.
              </p>
              <div className="dialog-buttons">
                <button
                  className="secondary"
                  autoFocus
                  onClick={() => setDialog(null)}
                >
                  Keep learning
                </button>
                <button className="primary" onClick={() => apply("reset")}>
                  Reset progress
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      <div className={"toast " + (toast ? "visible" : "")} role="status">
        {toast && (
          <>
            <Check size={16} />
            {toast}
          </>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<AccountProvider><App /></AccountProvider>);
