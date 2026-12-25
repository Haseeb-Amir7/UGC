"use client";
import { usePathname } from "next/navigation";
import Cursor from "@/components/fx/Cursor";
import Tilt from "@/components/fx/Tilt";
import { useEffect, useRef, useState } from "react";
import { installFetchWatcher, refreshCredits, useCredits, view, fmtIn, fmtAt } from "@/lib/engine/credits";

const TABS = [
  { href: "/", label: "Home", icon: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/dashboard", label: "Desk", icon: "M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z" },
  { href: "/studio", label: "Shoot", icon: "M4 7h3l2-2h6l2 2h3v12H4z M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" },
  { href: "/editor", label: "Create", icon: "M4 5h16v9H4z M4 18h16 M9 16v4" },
  { href: "/video", label: "Video", icon: "M4 6h12v12H4z M16 10l4-2v8l-4-2z" },
  { href: "/auto", label: "Captions", icon: "M4 12h2 M8 7v10 M12 4v16 M16 8v8 M20 12h-1" },
  { href: "/templates", label: "Edits", icon: "M4 4h7v16H4z M14 4h6v7h-6z M14 14h6v6h-6z" },
  { href: "/cleanup", label: "Clean", icon: "M4 20l6-6 M14 4l6 6-8 8-6-6z M17 2v3 M21 6h-3" },
  { href: "/pricing", label: "Plans", icon: "M4 12l8-8h7v7l-8 8z M15.5 8.5h.01" },
];
const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/studio", label: "Photoshoot" },
  { href: "/editor", label: "Create video" },
  { href: "/video", label: "Video ads" },
  { href: "/auto", label: "Captions" },
  { href: "/templates", label: "Templates" },
  { href: "/cleanup", label: "Watermark remover" },
  { href: "/pricing", label: "Pricing" },
];

export function Bolt({ s = 14 }) { return <svg viewBox="0 0 24 24" width={s} height={s} aria-hidden="true"><path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.6z" fill="currentColor" /></svg>; }

function Ring({ pct }) {
  const r = 8, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 20 20" width="20" height="20" className="ring" aria-hidden="true"><circle cx="10" cy="10" r={r} className="ring-bg" /><circle cx="10" cy="10" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} /></svg>;
}

function CreditsPanel({ v, now, onClose }) {
  const u = v.user;
  return (
    <div className="cpanel" role="dialog" aria-label="Credits" data-testid="credits-panel">
      <div className="cp-head"><b>Your credits</b><button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button></div>
      {u && (
        <div className="cp-user">
          <div className="cp-big"><Bolt s={18} /><span data-testid="credits-left">{u.left}</span><small>/ {u.limit}</small></div>
          <div className="bar"><div style={{ width: `${(u.left / u.limit) * 100}%` }} /></div>
          <p className="muted small">{u.left <= 0 ? <>Limit reached. Refills in <b>{fmtIn(u.resetAt - now)}</b> at {fmtAt(u.resetAt)}.</> : u.resetAt ? <>Full refill in {fmtIn(u.resetAt - now)} ({fmtAt(u.resetAt)}). Every {v.windowHours || 5} hours you get {u.limit} credits.</> : <>{u.limit} credits every {v.windowHours || 5} hours. The timer starts with your first AI image.</>}</p>
        </div>
      )}
      <div className="cp-cost"><span><Bolt s={11} />1</span>Fast or creative photo<span><Bolt s={11} />2</span>Detailed photo<span><Bolt s={11} />3</span>High quality photo<span className="free">0</span>Studio shots and ad variants, always free</div>
      <div className="cp-label">Free engines behind your credits</div>
      {v.pools.map((p) => (
        <div key={p.id} className={`pool ${p.state}`} data-testid={`pool-${p.id}`}>
          <div className="pool-top"><span className={`sdot ${p.state === "ok" || p.state === "low" ? "on" : ""} ${p.state}`} /><b>{p.label}</b>
            <span className="pool-num">{p.state === "off" ? "Not set up" : p.state === "out" ? "Used up" : `≈ ${p.images} images`}</span></div>
          <div className="bar thin"><div style={{ width: `${p.pct * 100}%` }} /></div>
          <div className="muted xsmall">{p.state === "out" ? `Refills ${p.refillAt ? `in ${fmtIn(p.refillAt - now)}` : "soon"}` : p.id === "gateway" ? `refills every 30 days` : `${p.note} · resets in ${fmtIn(p.resetAt - now)}`}{!p.live && p.state !== "off" && p.id !== "gateway" ? " · estimated" : ""}</div>
        </div>
      ))}
      <p className="muted xsmall">Nothing here ever charges money. When an engine runs out it greys out and the next free one takes over.</p>
    </div>
  );
}

export default function AppShell({ children }) {
  const path = usePathname();
  const s = useCredits();
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(false);
  const pop = useRef(null);
  useEffect(() => {
    installFetchWatcher();
    refreshCredits();
    const a = setInterval(() => setNow(Date.now()), 30000);
    const b = setInterval(refreshCredits, 120000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (pop.current && !pop.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f);
  }, [open]);
  const v = { ...view(s, now), windowHours: s.data?.user?.windowHours };
  const u = v.user;
  if (path === "/") return <><Cursor /><Tilt />{children}</>;
  return (
    <div className="shell">
      <header className="topbar2">
        <div className="tb-left">
          <a href="/" className="h-logo" aria-label="Editside home"><img src="/editside-mark.svg" alt="" width="30" height="30" className="lm-mark" /><b className="lm-word">Editside</b></a>
          <nav className="tb-nav" aria-label="App">{NAV.map((n) => <a key={n.href} href={n.href} className={path === n.href ? "active" : ""}>{n.label}</a>)}</nav>
        </div>
        <div className="top-right" ref={pop}>
          <button type="button" className={`credits ${v.userOut ? "out" : ""}`} onClick={() => { setOpen((o) => !o); refreshCredits(); }} data-testid="credits" aria-expanded={open}>
            <Ring pct={u ? u.left / u.limit : 1} /><Bolt /><b>{u ? u.left : "…"}</b><span className="muted">{u?.left <= 0 && u.resetAt ? `refills in ${fmtIn(u.resetAt - now)}` : "credits"}</span>
          </button>
          {open && <CreditsPanel v={v} now={now} onClose={() => setOpen(false)} />}
        </div>
      </header>
      <Cursor /><Tilt /><div className="shell-body" key={path}>{children}</div>
      <nav className="tabbar" aria-label="App">
        {TABS.map((t) => <a key={t.href} href={t.href} className={path === t.href ? "active" : ""}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg><span>{t.label}</span></a>)}
      </nav>
    </div>
  );
}
