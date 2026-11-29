import React, { useState } from "react";
import { ArrowRight, LockKeyhole, Sparkles } from "lucide-react";
import { api } from "./api.js";
import { useAccount } from "./AccountContext.jsx";
export function BirthdayFields({ values, change, error }) {
  return <fieldset className="birthday-fields"><legend>Date of birth</legend>
    <div>{[["day", "Day", 1, 31], ["month", "Month", 1, 12], ["year", "Year", 1900, new Date().getFullYear()]].map(([key, label, min, max]) =>
      <label key={key}>{label}<input name={key} type="number" inputMode="numeric" min={min} max={max} required
        autoComplete={"bday-" + key} value={values[key] || ""} onChange={change} aria-invalid={!!error} aria-describedby={error ? "birth-error" : undefined} /></label>)}</div>
    {error && <span className="field-error" id="birth-error">{error}</span>}
  </fieldset>;
}
export function FormField({ name, label, type = "text", values, change, errors, ...props }) {
  return <label className="account-field">{label}
    <input name={name} type={type} value={values[name] || ""} onChange={change} required {...props} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? name + "-error" : undefined} />
    {errors[name] && <span className="field-error" id={name + "-error"}>{errors[name]}</span>}
  </label>;
}
export default function AuthPage({ register, go }) {
  const account = useAccount();
  const [values, setValues] = useState({}), [errors, setErrors] = useState({});
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const change = e => { setValues(v => ({ ...v, [e.target.name]: e.target.value })); setErrors(v => ({ ...v, [e.target.name]: "", ...( ["day", "month", "year"].includes(e.target.name) ? { dateOfBirth: "" } : {}) })); };
  async function submit(e) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setErrors({});
    try {
      await api(register ? "/auth/register" : "/auth/login", { method: "POST", body: values });
      setValues({}); await account.authenticated(); go("Profile");
    } catch (e) { setError(e.message); setErrors(e.fields || {}); }
    finally { setBusy(false); }
  }
  if (account.user) return <section className="panel account-gate"><h1>You're signed in.</h1><p>Continue your learning journey as {account.user.username}.</p><button className="primary" onClick={() => go("Profile")}>View your profile</button></section>;
  return <div className="auth-layout">
    <section className="auth-story"><span className="eyebrow">YOUR NEXT CHAPTER</span>
      <div className="auth-orbit"><Sparkles size={48} /><span>Learn. Solve. Grow.</span></div>
      <h1>{register ? "Make your progress yours." : "Welcome back to your journey."}</h1>
      <p>Save your solutions, celebrate each milestone, and build a collection of things you've learned.</p>
      <div className="privacy-note"><LockKeyhole size={18} /><span>Your account details stay private. You choose whether to share your achievements.</span></div>
    </section>
    <section className="panel auth-card"><h2>{register ? "Create your account" : "Log in"}</h2>
      <p>{register ? "A fresh start, one problem at a time." : "Your next challenge is waiting."}</p>
      <form onSubmit={submit}>
        <FormField name="username" label="Username" values={values} change={change} errors={errors} autoComplete="username" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" autoCapitalize="none" spellCheck={false} />
        <FormField name="password" label="Password" type="password" values={values} change={change} errors={errors} autoComplete={register ? "new-password" : "current-password"} minLength={register ? 12 : 1} maxLength={128} />
        {register && <>
          <FormField name="confirmPassword" label="Confirm Password" type="password" values={values} change={change} errors={errors} autoComplete="new-password" minLength={12} maxLength={128} />
          <BirthdayFields values={values} change={change} error={errors.dateOfBirth} />
          <FormField name="phoneNumber" label="Phone Number" type="tel" values={values} change={change} errors={errors} autoComplete="tel" placeholder="+84901234567" maxLength={30} />
          <FormField name="email" label="Email" type="email" values={values} change={change} errors={errors} autoComplete="email" maxLength={254} />
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Log in"}<ArrowRight size={16} /></button>
      </form>
      <p className="auth-switch">{register ? "Already have an account?" : "New to AlgoQuest?"} <a href={register ? "#login" : "#register"}>{register ? "Log in" : "Create an account"}</a></p>
    </section>
  </div>;
}
