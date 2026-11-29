import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api.js";
const Context = createContext(null);
export const useAccount = () => useContext(Context);
export const emptyAccountProgress = () => ({ storage: "account", xp: 0, bytes: 0, level: 1, completed: {}, achievements: {}, owned: [], attempts: {} });
export function AccountProvider({ children }) {
  const [user, setUser] = useState(null), [progress, setProgress] = useState(emptyAccountProgress);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const epoch = useRef(0), channel = useRef(null), identity = useRef(null);
  async function refresh() {
    const token = ++epoch.current;
    try {
      const result = await api("/auth/me");
      const next = result.user ? await api("/progress") : emptyAccountProgress();
      if (token !== epoch.current) return;
      identity.current = result.user;
      setUser(result.user); setProgress(next); setError("");
      return next;
    } catch (e) { if (token === epoch.current) { setError(e.message); throw e; } }
    finally { if (token === epoch.current) setLoading(false); }
  }
  async function refreshProgress() {
    const token = epoch.current;
    const next = await api("/progress");
    if (token === epoch.current) setProgress(next);
    return next;
  }
  async function authenticated() {
    await refresh();
    channel.current?.postMessage("changed");
  }
  async function logout() {
    await api("/auth/logout", { method: "POST", body: {} });
    epoch.current++; identity.current = null;
    setUser(null); setProgress(emptyAccountProgress()); setError("");
    channel.current?.postMessage("changed");
  }
  useEffect(() => {
    refresh().catch(() => {});
    const expired = () => { epoch.current++; identity.current = null; setUser(null); setProgress(emptyAccountProgress()); setLoading(false); };
    const sync = () => refresh().catch(() => {});
    window.addEventListener("algoquest:session-expired", expired);
    window.addEventListener("focus", sync);
    if ("BroadcastChannel" in window) {
      channel.current = new BroadcastChannel("algoquest:account");
      channel.current.onmessage = sync;
    }
    return () => { window.removeEventListener("algoquest:session-expired", expired); window.removeEventListener("focus", sync); channel.current?.close(); };
  }, []);
  return <Context.Provider value={{ user, progress, loading, error, refresh, refreshProgress, authenticated, logout }}>{children}</Context.Provider>;
}
