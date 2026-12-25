"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/lib/engine/account";
import { TOOLS } from "@/lib/ui/tools";
import { ICONS } from "@/components/fx/device";

export const Ico = ({ n, s = 22, w = 1.7 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[n].map((d) => <path key={d} d={d} />)}</svg>;
// a key cap drawn with css: same object as the 3D ones, for menus
export const Cap = ({ n, tone, s = 24 }) => <i className={`kc ${tone}`} aria-hidden="true"><Ico n={n} s={s} /></i>;
const D = { home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z", grid: "M4 4h7v16H4z M14 4h6v7h-6z M14 14h6v6h-6z", box: "M4 8l2-4h12l2 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M4 8h16 M10 12h4", me: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4.5 20a7.5 7.5 0 0 1 15 0", plus: "M12 5v14 M5 12h14" };
const Line = ({ d, s = 23, w = 1.7 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const first = (u) => (u.name || u.email)[0].toUpperCase();

export default function SiteNav({ home = false, credits = null }) {
  const path = usePathname(), me = useMe(), [open, setOpen] = useState(false), [solid, setSolid] = useState(false), box = useRef(null), shut = useRef(0), tool = TOOLS.find((t) => t.href === path && t.id !== "templates");
  useEffect(() => { if (!home) return; const f = () => setSolid(scrollY > 60); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [home]);
  useEffect(() => { if (!open) return; const k = (e) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector(".nv-t")?.focus(); } }, d = (e) => { if (!box.current?.contains(e.target)) setOpen(false); }; addEventListener("keydown", k); addEventListener("pointerdown", d); return () => { removeEventListener("keydown", k); removeEventListener("pointerdown", d); }; }, [open]);
  const mouse = (e) => e.pointerType === "mouse", LINKS = [["/templates", "Templates"], ["/pricing", "Pricing"], ["/dashboard", "Projects"]];
  return (
    <header className={`nv ${home ? "at-home" : "at-app"} ${solid ? "solid" : ""} ${open ? "open" : ""}`} data-testid="nav" ref={box}>
      <a href="/" className="h-logo" aria-label="Editside home"><img src="/editside-mark.svg" alt="" width="30" height="30" className="lm-mark" /><b className="lm-word">Editside</b></a>
      <nav aria-label="Main" onPointerLeave={(e) => { if (mouse(e)) shut.current = setTimeout(() => setOpen(false), 180); }} onPointerEnter={() => clearTimeout(shut.current)}>
        <button type="button" className={`nv-t ${tool ? "on" : ""}`} aria-expanded={open} aria-controls="nv-menu" onClick={(e) => { if (e.detail === 0 || !matchMedia("(hover: hover)").matches) setOpen((o) => !o); else setOpen(true); }} onPointerEnter={(e) => mouse(e) && setOpen(true)} data-testid="nav-tools">{tool ? tool.name : "Tools"}<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        {LINKS.map(([h, l]) => <a key={h} href={h} className={path === h ? "on" : ""} aria-current={path === h ? "page" : undefined} onPointerEnter={(e) => mouse(e) && setOpen(false)}>{l}</a>)}
        <div className="nv-menu" id="nv-menu" inert={!open} data-testid="nav-menu"><div>{TOOLS.map((t, i) => <a key={t.id} href={t.href} style={{ "--i": i }} aria-current={path === t.href ? "page" : undefined}><Cap n={t.id} tone={t.tone} /><span><b>{t.name}</b><small>{t.desc}</small></span></a>)}</div></div>
      </nav>
      <div className="nv-r">{credits}{me.user ? <a href="/account" className="nv-me" aria-label="Your account" data-testid="nav-me">{first(me.user)}</a> : <a href="/signin" className="nv-in" data-testid="nav-signin">Sign in</a>}{home ? <a href="/editor" className="btn-key sm">Start free</a> : !me.user && <a href="/signup" className="btn-key sm">Sign up</a>}</div>
    </header>
  );
}

// phones: five places, with the thing people came for in the middle
export function Dock({ home = false }) {
  const path = usePathname(), me = useMe(), [open, setOpen] = useState(false), dlg = useRef(null), y0 = useRef(null), [dy, setDy] = useState(0);
  useEffect(() => { const d = dlg.current; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  const tab = (href, l, d, extra) => <a href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined} {...extra}>{d}<span>{l}</span></a>, tool = TOOLS.some((t) => t.href === path && t.id !== "templates");
  return <>
    <nav className={`mdock ${home ? "float" : ""}`} aria-label="App" data-testid="dock">
      {tab("/", "Home", <Line d={D.home} />)}{tab("/templates", "Templates", <Line d={D.grid} />)}
      <button type="button" className={`mdock-go ${tool ? "at" : ""}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Create" data-testid="dock-create"><i><Line d={D.plus} s={26} w={2.2} /></i></button>
      {tab("/dashboard", "Projects", <Line d={D.box} />)}{tab(me.user ? "/account" : "/signin", me.user ? "Account" : "Sign in", me.user ? <em>{first(me.user)}</em> : <Line d={D.me} />)}
    </nav>
    <dialog className="msheet" ref={dlg} onClose={() => { setOpen(false); setDy(0); }} onClick={(e) => { if (e.target === dlg.current) setOpen(false); }} aria-label="Create" data-testid="dock-sheet">
      <div className="msheet-in" style={dy ? { transform: `translateY(${dy}px)`, transition: "none" } : undefined}>
        <div className="msheet-grab" onPointerDown={(e) => { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (y0.current != null) setDy(Math.max(0, e.clientY - y0.current)); }} onPointerUp={() => { if (dy > 90) setOpen(false); y0.current = null; setDy(0); }} onPointerCancel={() => { y0.current = null; setDy(0); }}><i /><b>What are we making?</b></div>
        <div className="msheet-keys">{TOOLS.map((t, i) => <a key={t.id} href={t.href} style={{ "--i": i }}><Cap n={t.id} tone={t.tone} s={30} /><b>{t.name}</b></a>)}</div>
        <button type="button" className="btn-line" onClick={() => setOpen(false)}>Close</button>
      </div>
    </dialog>
  </>;
}
