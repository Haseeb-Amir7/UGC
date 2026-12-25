"use client";
import { useEffect, useState } from "react";
import PassCard from "@/components/fx/PassCard";
import { auth, useMe } from "@/lib/engine/account";
import { useCredits, view } from "@/lib/engine/credits";

export default function Account() {
  const me = useMe(), v = view(useCredits()), [name, setName] = useState(""), [msg, setMsg] = useState(""), [c, setC] = useState(null), [del, setDel] = useState(null), [err, setErr] = useState("");
  useEffect(() => { if (me.user === null) location.replace("/signin?next=/account"); if (me.user) { setName(me.user.name); import("@/lib/engine/cloud").then((m) => m.listCloud()).then(setC).catch(() => {}); } }, [me.user]); if (!me.user) return <main className="au" />;
  const save = async (e) => { e.preventDefault(); setMsg(""); try { await auth("update", { name }); setMsg("Saved"); } catch (x) { setMsg(x.message); } }, out = async () => { await auth("signout").catch(() => {}); location.href = "/"; }, bye = async (e) => { e.preventDefault(); setErr(""); try { await auth("delete", { password: del }); location.href = "/"; } catch (x) { setErr(x.message); } }, n = (k) => c?.items.filter((i) => i.kind === k).length ?? 0;
  return (
    <main className="au acc" data-testid="account">
      <div className="au-stage"><PassCard name={name} mail={me.user.email} tag="Member" /></div>
      <div className="au-side"><div className="au-form">
        <h1>Your account</h1><p>{me.user.email}</p>
        <dl className="acc-n"><div><dt>Credits</dt><dd>{v.user?.left ?? 30}</dd></div><div><dt>Shoots</dt><dd>{n("shoot")}</dd></div><div><dt>Videos</dt><dd>{n("video")}</dd></div></dl>
        {c?.quota > 0 && <div className="acc-q"><i style={{ width: `${Math.min(100, (c.used / c.quota) * 100)}%` }} /><span>{(c.used / 1048576).toFixed(1)} of {Math.round(c.quota / 1048576)} MB online space used</span></div>}
        <form className="acc-name" onSubmit={save}><div className="au-f"><label htmlFor="acc-name">Name</label><input id="acc-name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setMsg(""); }} /></div><button type="submit" className="btn-line">Save</button></form>{msg && <p className="acc-msg" role="status">{msg}</p>}
        <a href="/dashboard" className="btn-key">Open my projects</a><button type="button" className="btn-line" onClick={out} data-testid="signout">Sign out</button>
        {del === null ? <button type="button" className="acc-del" onClick={() => setDel("")}>Delete my account</button> : <form className="acc-bye" onSubmit={bye}><p>This removes your account and everything saved online. It cannot be undone.</p><div className="au-f"><label htmlFor="acc-pw">Password</label><input id="acc-pw" type="password" autoComplete="current-password" value={del} onChange={(e) => setDel(e.target.value)} />{err && <small role="alert">{err}</small>}</div><div className="au-two"><button type="button" className="btn-line" onClick={() => setDel(null)}>Keep it</button><button type="submit" className="btn-line red">Delete for good</button></div></form>}
      </div></div>
    </main>
  );
}
