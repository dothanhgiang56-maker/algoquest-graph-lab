import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  SquareTerminal,
  Route,
  Gift,
  RotateCcw,
  ChevronRight,
  PanelLeft,
  Coins,
  Check,
  X,
  Award,
  Menu,
} from "lucide-react";
import { Dashboard } from "./Dashboard";
import Simulator from "./Simulator";
import { CodeEditor, readLab, saveLab } from "./CodeLab";
import { QuestPage, QuestDetail, RewardPage } from "./Challenges";
import { PixelAvatar } from "./Art";
import { readProgress, changeProgress, KEY, snapshots } from "./model";
import "./style.css";

const brandIcon = document.querySelector('link[rel="icon"]').href;
const pages = {
  Dashboard: LayoutDashboard,
  Simulator: SquareTerminal,
  Quests: Route,
  Rewards: Gift,
};
function currentPage() {
  return (
    Object.keys(pages).find(
      (name) => name.toLowerCase() === location.hash.substring(1),
    ) || "Dashboard"
  );
}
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
  const [page, setPage] = useState(currentPage),
    [state, setState] = useState(readProgress);
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false);
  const [dialog, setDialog] = useState(null),
    [toast, setToast] = useState("");
  const [today, setToday] = useState(() => new Date().toDateString());
  const [mobileMenu, setMobileMenu] = useState(false);
  const [lab, setLab] = useState(readLab);
  const activeProgram = lab.active ? lab.program : null;
  const traceLength = activeProgram?.frames.length ?? snapshots.length;
  function switchProgram(nextLab) {
    setPlaying(false);
    setStep(0);
    setLab(nextLab);
    saveLab(nextLab);
    setDialog(null);
  }
  function go(name) {
    setPage(name);
    setDialog(null);
    setPlaying(false);
    setMobileMenu(false);
    if (location.hash !== "#" + name.toLowerCase())
      location.hash = name.toLowerCase();
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function navigate() {
      setPage(currentPage());
      setPlaying(false);
      setDialog(null);
      setMobileMenu(false);
      window.scrollTo(0, 0);
    }
    function sync(e) {
      if (e.key === KEY || e.key === null) setState(readProgress());
      if ((e.key === KEY || e.key === null) && e.newValue === null)
        setDialog(null);
    }
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    const now = new Date(),
      midnight = new Date(now);
    midnight.setHours(24, 0, 0, 25);
    const refresh = () => setToday(new Date().toDateString());
    const timer = setTimeout(refresh, midnight - now);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [today]);
  useEffect(() => {
    if (!playing || page !== "Simulator") return;
    const timer = setTimeout(() => {
      const next = Math.min(step + 1, traceLength - 1);
      setStep(next);
      if (next === traceLength - 1) setPlaying(false);
    }, 850);
    return () => clearTimeout(timer);
  }, [playing, page, step, traceLength]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 3800);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  async function apply(action, target, attempt) {
    try {
      const result = await changeProgress(action, target?.id, attempt);
      setState(result.state);
      if (!result.changed) return;
      if (action === "submit") {
        if (!result.awarded) return;
        setToday(new Date().toDateString());
        if (result.unlocked) setDialog({ type: "achievement" });
        setToast(
          `${target.title} complete · +${target.xp} XP · +${target.bytes} BYTE`,
        );
      } else if (action === "redeem") setToast(target.title + " redeemed");
      else {
        switchProgram({ program: null, active: false });
        go("Dashboard");
        setToast("Demo reset");
      }
    } catch {
      setToast(
        "Progress could not be saved. Check browser storage and try again.",
      );
    }
  }
  const openQuest = (q) => setDialog({ type: "quest", q });
  const openReset = () => {
    setPlaying(false);
    setMobileMenu(false);
    setDialog({ type: "reset" });
  };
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
        <div className="brand">
          <img src={brandIcon} alt="" />
          <span>
            Algo<span>Quest</span>
          </span>
        </div>
        <nav aria-label="Main navigation">
          {Object.entries(pages).map(([name, Icon]) => (
            <button
              className={"nav-item " + (page === name ? "selected" : "")}
              key={name}
              aria-current={page === name ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-state">
            <span className="online-dot" />
            Local workspace
          </div>
          <button onClick={openReset}>
            <RotateCcw size={16} />
            Reset Demo
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            <PanelLeft size={16} />
            <i />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <b>{page}</b>
          </div>
          <span className="mobile-brand">
            <img src={brandIcon} alt="" />
            AlgoQuest
          </span>
          <div className="profile">
            <span
              className="header-balance"
              aria-label={state.bytes + " BYTE balance"}
            >
              <Coins size={15} />
              {state.bytes} BYTE
            </span>
            <i />
            <span className="avatar-frame">
              <PixelAvatar small />
            </span>
            <button
              className="mobile-menu"
              aria-label="Workspace menu"
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              <Menu size={19} />
            </button>
          </div>
          {mobileMenu && (
            <button className="mobile-reset secondary" onClick={openReset}>
              <RotateCcw size={15} />
              Reset Demo
            </button>
          )}
        </header>
        <main
          id="main-content"
          tabIndex="-1"
          className="mx-auto w-full min-w-0"
        >
          {page === "Dashboard" && (
            <Dashboard
              state={state}
              go={(name) => {
                if (name === "Simulator" && lab.active)
                  switchProgram({ ...lab, active: false });
                go(name);
              }}
              openQuest={openQuest}
              today={today}
            />
          )}
          {page === "Simulator" && (
            <Simulator
              program={activeProgram}
              editCode={() => {
                setPlaying(false);
                setDialog({ type: "code-editor" });
              }}
              showCourse={() => switchProgram({ ...lab, active: false })}
              step={step}
              playing={playing}
              move={(n) => {
                setPlaying(false);
                setStep(n);
              }}
              toggle={() => setPlaying((p) => !p)}
              go={go}
            />
          )}
          {page === "Quests" && (
            <QuestPage state={state} openQuest={openQuest} />
          )}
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
          key={dialog.type}
          close={() => setDialog(null)}
          kind={dialog.type}
        >
          {dialog.type === "code-editor" && (
            <CodeEditor
              program={lab.program}
              onLoad={(program) => switchProgram({ program, active: true })}
              cancel={() => setDialog(null)}
            />
          )}
          {dialog.type === "quest" && (
            <QuestDetail
              q={dialog.q}
              attempt={state.attempts?.[dialog.q.id]}
              submit={(attempt) => apply("submit", dialog.q, attempt)}
            />
          )}
          {dialog.type === "achievement" && (
            <>
              <div className="unlock-icon">
                <Award size={47} />
              </div>
              <h2 id="dialog-title">Prefix Explorer unlocked</h2>
              <p>You completed all three Prefix Sum challenges.</p>
              <div className="dialog-buttons">
                <button className="primary" onClick={() => go("Rewards")}>
                  View Achievement
                </button>
                <button className="secondary" onClick={() => setDialog(null)}>
                  Close
                </button>
              </div>
            </>
          )}
          {dialog.type === "reset" && (
            <>
              <RotateCcw size={28} />
              <h2 id="dialog-title">Reset Demo?</h2>
              <p>
                This clears your AlgoQuest progress, BYTE, collectibles, and
                achievement on this device.
              </p>
              <div className="dialog-buttons">
                <button
                  className="secondary"
                  autoFocus
                  onClick={() => setDialog(null)}
                >
                  Cancel
                </button>
                <button className="primary" onClick={() => apply("reset")}>
                  Reset Demo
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
createRoot(document.getElementById("root")).render(<App />);
