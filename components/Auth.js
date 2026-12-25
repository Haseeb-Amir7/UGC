"use client";
import { useEffect, useRef, useState } from "react";
import PassCard from "@/components/fx/PassCard";
import { auth, useMe } from "@/lib/engine/account";

const safeNext = () => { const n = new URLSearchParams(location.search).get("next") || "/dashboard"; return /^\/(?![/\\])/.test(n) ? n : "/dashboard"; };
function Field({ label, err, hint, ...p }) { const id = `f-${p.name}`; return <div className={`au-f ${err ? "bad" : ""}`}><label htmlFor={id}>{label}</label><input id={id} aria-invalid={!!err} aria-describedby={err || hint ? `${id}-n` : undefined} {...p} />{(err || hint) && <small id={`${id}-n`} role={err ? "alert" : undefined}>{err || hint}</small>}</div>; }
export function Recovery({ code, onDone, cta = "I saved it, continue" }) {
  const [ok, setOk] = useState(false), copy = async () => { try { await navigator.clipboard.writeText(code); setOk(true); } catch { /* the download stays */ } }, file = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Editside recovery code\n\n${code}\n\nUse it at ${location.origin}/signin?forgot=1 if you ever forget your password. It works once.\n`], { type: "text/plain" })); a.download = "editside-recovery-code.txt"; a.click(); setOk(true); };
  return <div className="au-form" data-testid="recovery"><h1>Save this code</h1><p>If you forget your password, this code lets you back in. We cannot show it again.</p><output className="au-code" data-testid="recovery-code">{code}</output><div className="au-two"><button type="button" className="btn-line" onClick={copy}>{ok ? "Copied" : "Copy"}</button><button type="button" className="btn-line" onClick={file}>Download</button></div><button type="button" className="btn-key" onClick={onDone} data-testid="recovery-done">{cta}</button></div>;
}
export default function Auth({ mode: first }) {
  const me = useMe(), [mode, setMode] = useState(first), [f, setF] = useState({ name: "", email: "", password: "", code: "" }), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [show, setShow] = useState(false), [code, setCode] = useState(null), [open, setOpen] = useState(false), fresh = useRef(false);
  useEffect(() => { if (first === "signin" && new URLSearchParams(location.search).has("forgot")) setMode("reset"); }, [first]);
  useEffect(() => { if (me.user && !fresh.current) location.replace(safeNext()); }, [me.user]);
  const go = (m, e) => { e?.preventDefault(); setMode(m); setErr({}); if (m !== "reset") history.replaceState(null, "", `/${m}${location.search.replace(/[?&]forgot=1/, "")}`); }, on = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr((x) => ({ ...x, [k]: null, form: null })); };
  const enter = async () => { setOpen(true); const { pushLocal } = await import("@/lib/engine/cloud"); const t = safeNext(); await Promise.race([pushLocal().catch(() => 0), new Promise((r) => setTimeout(r, 6000))]); setTimeout(() => { location.href = t; }, 700); };
  async function send(e) { e.preventDefault(); if (busy) return; const bad = {}; if (!/^\S+@\S+\.\S{2,}$/.test(f.email.trim())) bad.email = "Check the email address."; if (mode !== "signin" && f.password.length < 8) bad.password = "Use at least 8 characters."; else if (!f.password) bad.password = "Enter your password."; if (mode === "reset" && f.code.replace(/\W/g, "").length < 16) bad.code = "The code has 16 letters and numbers."; if (Object.keys(bad).length) { setErr(bad); document.getElementById(`f-${Object.keys(bad)[0]}`)?.focus(); return; }
    setBusy(true); fresh.current = true; try { const j = await auth(mode, f); if (j.recovery) { setCode(j.recovery); setBusy(false); return; } await enter(); } catch (x) { fresh.current = false; setErr(x.field ? { [x.field]: x.message } : { form: x.message }); setBusy(false); } }
  const T = { signin: ["Welcome back", "Sign in to open your saved work on this device.", "Sign in"], signup: ["Get your studio pass", "Free. Your photo shoots open on every device you sign in on.", "Create account"], reset: ["Get back in", "Use the recovery code you saved when you made the account.", "Set new password"] }[mode];
  return (
    <main className="au" data-mode={mode} data-testid="auth">
      <div className="au-stage"><PassCard name={f.name || (mode === "signup" ? "" : f.email.split("@")[0])} mail={f.email} tag={mode === "signup" ? "New member" : "Member"} back={false} open={open} /></div>
      <div className="au-side">{code ? <Recovery code={code} onDone={enter} /> : (
        <form className="au-form" onSubmit={send} noValidate>
          <h1>{T[0]}</h1><p>{T[1]}</p>
          {me.accounts === false && <div className="au-note" data-testid="auth-off"><b>Accounts open soon.</b> Every tool already works without one. <a href="/editor">Open the editor</a></div>}
          {mode === "signup" && <Field label="Name" name="name" autoComplete="name" value={f.name} onChange={on("name")} err={err.name} maxLength={60} placeholder="Printed on your pass" />}
          <Field label="Email" name="email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={on("email")} err={err.email} placeholder="you@email.com" />
          {mode === "reset" && <Field label="Recovery code" name="code" autoComplete="off" autoCapitalize="characters" value={f.code} onChange={on("code")} err={err.code} placeholder="XXXX-XXXX-XXXX-XXXX" />}
          <div className="au-pass"><Field label={mode === "reset" ? "New password" : "Password"} name="password" type={show ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={f.password} onChange={on("password")} err={err.password} hint={mode === "signin" ? null : "At least 8 characters"} /><button type="button" onClick={() => setShow((x) => !x)} aria-pressed={show}>{show ? "Hide" : "Show"}</button></div>
          {err.form && <p className="au-err" role="alert" data-testid="auth-error">{err.form}</p>}
          <button type="submit" className="btn-key" disabled={busy || me.accounts === false} data-testid="auth-go">{busy ? "One moment" : T[2]}</button>
          <div className="au-alt">{mode === "signup" ? <span>Have an account? <a href="/signin" onClick={(e) => go("signin", e)}>Sign in</a></span> : <><span>New here? <a href="/signup" onClick={(e) => go("signup", e)}>Create an account</a></span>{mode === "signin" ? <a href="/signin?forgot=1" onClick={(e) => go("reset", e)}>Forgot password</a> : <a href="/signin" onClick={(e) => go("signin", e)}>Back to sign in</a>}</>}</div>
        </form>)}</div>
    </main>
  );
}
