import React, { useEffect, useState } from "react";
import { Award, LockKeyhole, Copy, Settings2, CheckCircle2, UserRound, ArrowRight } from "lucide-react";
import { api } from "./api.js";
import { useAccount } from "./AccountContext.jsx";
import { algorithms } from "../algorithms.js";
import { challenges } from "../model.js";
import { AlgorithmIcon } from "../AlgorithmVisual.jsx";
import { BirthdayFields, FormField } from "./AuthPage.jsx";
import { Bar } from "../Dashboard.jsx";
const date = value => new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
function AccountSettings({ account, onSave, close }) {
  const [y, m, d] = account.dateOfBirth.split("-");
  const [values, setValues] = useState({ ...account, year: y, month: m, day: d, currentPassword: "" });
  const [errors, setErrors] = useState({}), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const change = e => setValues(v => ({ ...v, [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(""); setErrors({});
    try {
      const { dateOfBirth: _, ...body } = values;
      onSave(await api("/profile", { method: "PATCH", body })); close();
    } catch (e) { setError(e.message); setErrors(e.fields || {}); }
    finally { setBusy(false); }
  }
  return <form className="panel profile-settings" onSubmit={submit}>
    <h2>Account & privacy</h2><p>These details are visible only to you. Confirm your password to save changes.</p>
    <div className="settings-grid">
      <FormField name="email" label="Email" type="email" values={values} change={change} errors={errors} maxLength={254} />
      <FormField name="phoneNumber" label="Phone number" type="tel" values={values} change={change} errors={errors} maxLength={30} />
      <BirthdayFields values={values} change={change} error={errors.dateOfBirth} />
      <FormField name="currentPassword" label="Current password" type="password" values={values} change={change} errors={errors} autoComplete="current-password" maxLength={128} />
    </div>
    <label className="privacy-choice"><input type="checkbox" name="publicProfile" checked={values.publicProfile} onChange={change} /><span><strong>Share my learning profile</strong><small>Show your username, XP, level, learning statistics and achievements. Email, phone and birthday stay private.</small></span></label>
    {error && <p role="alert" className="form-error">{error}</p>}
    <div className="profile-actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button><button className="secondary" type="button" onClick={close}>Cancel</button></div>
  </form>;
}
export default function ProfilePage({ username }) {
  const account = useAccount();
  const [data, setData] = useState(null), [error, setError] = useState(""), [editing, setEditing] = useState(false), [copied, setCopied] = useState(false);
  const [selected, setSelected] = useState(null), [shareError, setShareError] = useState("");
  const isPublic = !!username;
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError(""); setSelected(null); setEditing(false);
    if (isPublic || account.user) api(isPublic ? "/profiles/" + encodeURIComponent(username) : "/profile", { signal: controller.signal })
      .then(setData).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [username, account.user?.id, account.progress, isPublic]);
  if (!isPublic && !account.user) return <section className="panel account-gate"><UserRound size={38} /><h1>A home for your progress.</h1><p>Log in to save submissions, earn XP and collect achievements.</p><div className="profile-actions"><a className="primary" href="#login">Log in<ArrowRight size={16} /></a><a className="secondary" href="#register">Create account</a></div></section>;
  if (error) return <section className="panel account-gate" role="alert"><h1>Profile unavailable</h1><p>{error}</p><a className="secondary" href="#dashboard">Back to dashboard</a></section>;
  if (!data) return <section className="panel account-gate" role="status">Loading profile…</section>;
  const p = data.progress, stats = data.stats;
  async function copyLink() {
    try { await navigator.clipboard.writeText(new URL("/profile/" + data.username, location.origin).href); setCopied(true); }
    catch { setShareError("Use the public profile link below to open and copy its address."); }
  }
  return <div className="profile-page">
    <section className="panel profile-hero">
      <div className="profile-avatar">{data.username.slice(0, 2).toUpperCase()}</div>
      <div className="profile-identity"><span className="eyebrow">{isPublic ? "PUBLIC LEARNING PROFILE" : "YOUR LEARNING PROFILE"}</span><h1>{data.username}</h1><p>Learning since {date(data.registeredAt)}</p><span className="profile-level">Level {p.level} · {p.xp} XP</span></div>
      {!isPublic && <div className="profile-actions">
        <button className="secondary" onClick={() => setEditing(!editing)}><Settings2 size={16} />Account & privacy</button>
        {data.account.publicProfile && <button className="secondary" onClick={copyLink}><Copy size={16} />{copied ? "Link copied" : "Copy public link"}</button>}
      </div>}
    </section>
    {shareError && <p role="status" className="account-notice">{shareError}</p>}
    {!isPublic && <section className="profile-private panel"><span><LockKeyhole size={16} />Only you can see these details</span><dl>
      <div><dt>Email</dt><dd>{data.account.email}</dd></div><div><dt>Phone</dt><dd>{data.account.phoneNumber}</dd></div><div><dt>Date of birth</dt><dd>{date(data.account.dateOfBirth + "T00:00:00")}</dd></div>
    </dl><p>{data.account.publicProfile ? <a href={"/profile/" + data.username}>View your public profile ↗</a> : "Your public profile is turned off. Turn it on in Account & privacy whenever you're ready."}</p></section>}
    {editing && <AccountSettings account={data.account} onSave={setData} close={() => setEditing(false)} />}
    <div className="profile-stats">{[
      ["Total submissions", stats.total], ["Accepted", stats.accepted], ["Wrong answers", stats.wrongAnswers],
      ["Quests solved", stats.completed], ["Success rate", stats.successRate + "%"], ["Total XP", p.xp],
    ].map(([label, value]) => <div className="panel profile-stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <section className="panel profile-learning"><div className="section-title"><h2>A little further, every day.</h2><span>{100 - p.xp % 100} XP to level {p.level + 1}</span></div>
      <div className="profile-algorithms">{algorithms.map(a => {
        const quests = challenges.filter(q => q.algorithm === a.id), solved = quests.filter(q => p.completed[q.id]).length;
        return <a href={"#quests/" + a.id} className={"profile-algorithm tone-" + a.color} key={a.id}><AlgorithmIcon algorithm={a} /><div><strong>{a.shortName}</strong><Bar value={solved / quests.length * 100} label={a.shortName + " progress"} /></div><span>{solved}/{quests.length}</span></a>;
      })}</div>
    </section>
    <section className="profile-collection"><div className="section-title"><h2>Your milestones</h2><span>{Object.keys(p.achievements).length} / {data.achievementCatalog.length} unlocked</span></div>
      <div className="profile-badges">{data.achievementCatalog.filter(a => !isPublic || p.achievements[a.id]).map(a =>
        <article className={"panel profile-badge " + (p.achievements[a.id] ? "unlocked" : "locked")} key={a.id}><Award size={27} /><div><h3>{a.name}</h3><p>{a.description}</p><small>{p.achievements[a.id] ? "Unlocked " + date(p.achievements[a.id]) : "Locked"}</small></div>{p.achievements[a.id] && <CheckCircle2 size={16} />}</article>)}</div>
      {isPublic && !Object.keys(p.achievements).length && <p className="panel account-gate">The first milestone is still ahead.</p>}
    </section>
    {!isPublic && <section className="panel submission-history"><div className="section-title"><h2>Recent submissions</h2><span>Latest 20 quest attempts</span></div>
      {!data.recent.length ? <p>No submissions yet. <a href="#quests">Find your first quest.</a></p> : <div className="table-scroll"><table><thead><tr><th>Quest</th><th>Result</th><th>Submitted</th><th>Solution</th></tr></thead><tbody>{data.recent.map(row =>
        <tr key={row.id}><td>{challenges.find(q => q.id === row.questId)?.title || row.questId}</td><td><span className={row.status === "Accepted" ? "pass" : ""}>{row.status}</span></td><td>{date(row.submittedAt)}</td><td><button className="subtle" onClick={() => api("/submissions/" + row.id).then(setSelected).catch(e => setError(e.message))}>View code</button></td></tr>
      )}</tbody></table></div>}
      {selected && <div className="saved-solution"><div className="section-title"><h3>Saved solution · {selected.status}</h3><button className="subtle" onClick={() => setSelected(null)}>Close</button></div><pre>{selected.source}</pre>{selected.report?.seeded && <p>This is documented demo history, not a submitted solution.</p>}</div>}
    </section>}
  </div>;
}
