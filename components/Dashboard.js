"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCredits, view, fmtIn } from "@/lib/engine/credits";
import { useMe } from "@/lib/engine/account";
import { Cap } from "@/components/SiteNav";
import { TOOLS } from "@/lib/ui/tools";

// Everything the person has made: what is in this browser, plus what their account keeps from other devices.
const count = (p) => (p.runs ? p.runs.reduce((a, r) => a + (r.items?.length || 0), 0) : p.images?.length || 0), coverOf = (p) => p.runs?.flatMap((r) => r.items || [])[0]?.blob || p.images?.[0]?.blob || p.product;
const greet = () => { const h = new Date().getHours(); return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }, day = (t) => new Date(t).toLocaleDateString([], { day: "numeric", month: "short" });
export default function Dashboard() {
  const me = useMe(), v = view(useCredits()), u = v.user, [L, setL] = useState(null), [f, setF] = useState("all"), [busy, setBusy] = useState(null), [ask, setAsk] = useState(null), [err, setErr] = useState(""), urls = useRef(new Map());
  const mk = (id, b) => { if (!urls.current.has(id)) urls.current.set(id, URL.createObjectURL(b)); return urls.current.get(id); };
  async function load(user) {
    const st = await import("@/lib/engine/store"), [P, A] = await Promise.all([st.listProjects().catch(() => []), st.listAds().catch(() => [])]), mine = (x) => !x.owner || x.owner === user?.id;
    const local = [...P.filter(mine).map((p) => ({ id: p.id, kind: "shoot", name: p.name, at: p.updatedAt, n: count(p), img: coverOf(p), raw: p })), ...A.filter(mine).map((a) => ({ id: a.id, kind: "video", name: a.name || "Video", at: a.createdAt, aspect: a.aspect, len: a.duration, vid: a.blob, raw: a }))]; const show = (more) => setL([...local, ...more].sort((a, b) => b.at - a.at)); show([]);
    if (user) try { const { listCloud } = await import("@/lib/engine/cloud"), have = new Set(local.map((x) => x.id)); show((await listCloud()).items.filter((i) => !have.has(i.id)).map((i) => ({ id: i.id, kind: i.kind, name: i.name, at: +new Date(i.updated_at), n: i.count, aspect: i.aspect, len: +i.duration || null, thumb: i.thumb, away: true }))); const { pushLocal } = await import("@/lib/engine/cloud"); pushLocal().catch(() => {}); /* anything that was made before signing in, or while offline */ } catch { setErr("Your online work could not be loaded. What is on this device is here."); }
  }
  useEffect(() => { if (me.user !== undefined) load(me.user); }, [me.user]); useEffect(() => { const m = urls.current; return () => { m.forEach(URL.revokeObjectURL); m.clear(); }; }, []);
  async function open(x) { if (x.kind !== "shoot") return; setBusy(x.id); setErr(""); try { if (x.away) { const { openCloud } = await import("@/lib/engine/cloud"); await openCloud(x.id); } const st = await import("@/lib/engine/store"); await st.setHandoff({ projectId: x.id }, "open"); location.href = "/studio?from=dashboard"; } catch (e) { setErr(e.message); setBusy(null); } }
  async function remove(x) { setAsk(null); setL((l) => l.filter((y) => y.id !== x.id)); const st = await import("@/lib/engine/store"); await (x.kind === "shoot" ? st.deleteProject(x.id) : st.deleteAd(x.id)); }
  const list = useMemo(() => (L || []).filter((x) => f === "all" || x.kind === f), [L, f]), both = L && new Set(L.map((x) => x.kind)).size > 1, name = me.user?.name?.split(" ")[0];
  return (
    <main className="pj" data-testid="dashboard">
      <header><div><h1>{greet()}{name ? `, ${name}` : ""}.</h1><p>{L === null ? "Loading your work" : L.length ? `${L.length} saved ${L.length === 1 ? "project" : "projects"}.` : "Whatever you make is kept here."}</p></div>
        <div className="pj-cr" data-testid="dash-credits"><b>{u?.left ?? 30}</b><span>credits left<small>{u?.resetAt ? `Full again in ${fmtIn(u.resetAt - Date.now())}` : `${u?.limit ?? 30} free every ${v.windowHours || 5} hours`}</small></span></div></header>
      <nav className="pj-new" aria-label="Start something">{TOOLS.map((t) => <a key={t.id} href={t.href}><Cap n={t.id} /><span><b>{t.name}</b><small>{t.desc}</small></span></a>)}</nav>
      {me.user === null && me.accounts && <p className="pj-note"><span>Your work is only in this browser. Make a free account to keep it and open it on your phone too.</span><a href="/signup?next=/dashboard" className="btn-line sm">Create account</a></p>}
      {err && <p className="pj-err" role="alert">{err}</p>}
      {both && <div className="pj-f" role="radiogroup" aria-label="Show">{[["all", "All"], ["shoot", "Shoots"], ["video", "Videos"]].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={f === k} onClick={() => setF(k)}>{l}</button>)}</div>}
      {L === null ? <div className="pj-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="pj-card skel" />)}</div> : !L.length ? <div className="pj-empty"><h2>Nothing here yet.</h2><p>Give the editor a few raw clips. The finished reel lands on this page.</p><a href="/editor" className="btn-key">Make my first reel</a></div> : (
        <div className="pj-grid">{list.map((x) => { const src = x.vid ? mk(x.id, x.vid) : x.img ? mk(x.id, x.img) : x.thumb; return (
          <article key={x.id} className="pj-card" data-testid="dash-project"><div className="pj-pic" data-tilt="9">
            {x.vid ? <video src={src} muted loop playsInline preload="metadata" controls={false} onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play() : e.currentTarget.pause())} aria-label={`Play ${x.name}`} /> : x.kind === "shoot" ? <button type="button" onClick={() => open(x)} disabled={!!busy} aria-label={`Open ${x.name}`}>{src && <img src={src} alt="" />}</button> : src ? <img src={src} alt="" /> : null}
            {busy === x.id && <span className="pj-busy">Opening</span>}</div>
            <div className="pj-cap"><div><b>{x.name}</b><small>{[x.kind === "shoot" ? `${x.n || 0} photos` : [x.aspect, x.len && `${x.len} s`].filter(Boolean).join(", "), day(x.at), x.away && x.kind === "video" && "file is on your other device"].filter(Boolean).join(" · ")}</small></div>
              <div className="pj-do">{x.vid && <a href={src} download={`${x.name.replace(/[^\w-]+/g, "-")}.mp4`} aria-label={`Download ${x.name}`}><svg viewBox="0 0 24 24" width="19" height="19"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg></a>}{ask === x.id ? <button type="button" className="yes" onClick={() => remove(x)} onBlur={() => setAsk(null)} autoFocus>Delete?</button> : <button type="button" onClick={() => setAsk(x.id)} aria-label={`Delete ${x.name}`}><svg viewBox="0 0 24 24" width="19" height="19"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg></button>}</div></div>
          </article>); })}</div>)}
    </main>
  );
}
