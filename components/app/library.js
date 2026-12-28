"use client";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/lib/engine/account";

// Everything the person has made: what is in this browser, plus what their account keeps from other devices.
const count = (p) => (p.runs ? p.runs.reduce((a, r) => a + (r.items?.length || 0), 0) : p.images?.length || 0), coverOf = (p) => p.runs?.flatMap((r) => r.items || [])[0]?.blob || p.images?.[0]?.blob || p.product;
const day = (t) => new Date(t).toLocaleDateString([], { day: "numeric", month: "short" });
export function useLibrary() {
  const me = useMe(), [list, setL] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(null), urls = useRef(new Map());
  const url = (id, b) => { if (!urls.current.has(id)) urls.current.set(id, URL.createObjectURL(b)); return urls.current.get(id); };
  async function load(user) {
    const st = await import("@/lib/engine/store"), [P, A] = await Promise.all([st.listProjects().catch(() => []), st.listAds().catch(() => [])]), mine = (x) => !x.owner || x.owner === user?.id;
    const local = [...P.filter(mine).map((p) => ({ id: p.id, kind: "shoot", name: p.name, at: p.updatedAt, n: count(p), img: coverOf(p) })), ...A.filter(mine).map((a) => ({ id: a.id, kind: "video", name: a.name || "Video", at: a.createdAt, aspect: a.aspect, len: a.duration, vid: a.blob }))]; const show = (more) => setL([...local, ...more].sort((a, b) => b.at - a.at)); show([]);
    if (user) try { const { listCloud, pushLocal } = await import("@/lib/engine/cloud"), have = new Set(local.map((x) => x.id)); show((await listCloud()).items.filter((i) => !have.has(i.id)).map((i) => ({ id: i.id, kind: i.kind, name: i.name, at: +new Date(i.updated_at), n: i.count, aspect: i.aspect, len: +i.duration || null, thumb: i.thumb, away: true }))); pushLocal().catch(() => {}); /* anything that was made before signing in, or while offline */ } catch { setErr("Your online work could not be loaded. What is on this device is here."); }
  }
  useEffect(() => { if (me.user !== undefined) load(me.user); }, [me.user]); useEffect(() => { const m = urls.current; return () => { m.forEach((u) => URL.revokeObjectURL(u)); m.clear(); }; }, []);
  async function open(x) { if (x.kind !== "shoot") return; setBusy(x.id); setErr(""); try { if (x.away) { const { openCloud } = await import("@/lib/engine/cloud"); await openCloud(x.id); } const st = await import("@/lib/engine/store"); await st.setHandoff({ projectId: x.id }, "open"); location.href = "/studio?from=dashboard"; } catch (e) { setErr(e.message); setBusy(null); } }
  async function remove(x) { setL((l) => l.filter((y) => y.id !== x.id)); const st = await import("@/lib/engine/store"); await (x.kind === "shoot" ? st.deleteProject(x.id) : st.deleteAd(x.id)); }
  return { me, list, err, busy, url, open, remove };
}

export function Card({ x, lib }) {
  const [ask, setAsk] = useState(false), src = x.vid ? lib.url(x.id, x.vid) : x.img ? lib.url(x.id, x.img) : x.thumb, info = [x.kind === "shoot" ? `Photoshoot, ${x.n || 0} ${x.n === 1 ? "photo" : "photos"}` : ["Video", x.aspect, x.len && `${x.len} s`].filter(Boolean).join(", "), day(x.at), x.away && x.kind === "video" && "file is on your other device"].filter(Boolean).join(" · ");
  return (
    <article className="lb" data-testid="dash-project"><div className="lb-pic">
      {x.vid ? <video src={src} muted loop playsInline preload="metadata" onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play().catch(() => {}) : e.currentTarget.pause())} aria-label={`Play ${x.name}`} /> : x.kind === "shoot" ? <button type="button" onClick={() => lib.open(x)} disabled={!!lib.busy} aria-label={`Open ${x.name}`}>{src && <img src={src} alt="" />}</button> : src ? <img src={src} alt="" /> : null}
      {lib.busy === x.id && <span className="lb-busy">Opening</span>}
      <div className="lb-do">{x.vid && <a href={src} download={`${x.name.replace(/[^\w-]+/g, "-")}.mp4`} aria-label={`Download ${x.name}`}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg></a>}{ask ? <button type="button" className="yes" onClick={() => lib.remove(x)} onBlur={() => setAsk(false)} autoFocus>Delete?</button> : <button type="button" onClick={() => setAsk(true)} aria-label={`Delete ${x.name}`}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg></button>}</div></div>
      <b>{x.name}</b><small>{info}</small>
    </article>
  );
}
export const Skeletons = ({ n = 5 }) => <div className="lb-grid" aria-hidden="true">{Array.from({ length: n }, (_, i) => <div key={i} className="lb skel"><div className="lb-pic" /></div>)}</div>;
