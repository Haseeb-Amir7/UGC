"use client";
import { useEffect } from "react";
// One clock for the whole page: smooth scroll first, then everything that moves with it.
// Sizes are read once and again only when the page changes shape, never while scrolling.
const jobs = new Set(), pins = new Set(); let raf = 0, last = 0, lenis = null, ro = null, vh = 1;
function tick(now) {
  raf = jobs.size || pins.size || lenis ? requestAnimationFrame(tick) : 0; const dt = Math.min(64, now - last || 16); last = now; if (document.hidden) return;
  lenis?.raf(now); const y = window.scrollY; for (const p of pins) { if (y !== p.y) { p.y = y; p.fn(state(p, y)); } } for (const j of jobs) j(now / 1000, dt, y);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
export function state(p, y = window.scrollY) { const run = Math.max(1, p.h - vh), off = y < p.top ? p.top - y : y > p.top + run ? p.top + run - y : 0; return { p: Math.min(1, Math.max(0, (y - p.top) / run)), off, vh, near: Math.abs(off) < vh * 1.05 }; }
const measure = () => { vh = document.documentElement.clientHeight || innerHeight; if (window.visualViewport && innerWidth < 821) vh = innerHeight; const y = scrollY; for (const p of pins) { const r = p.el.getBoundingClientRect(); p.top = r.top + y; p.h = r.height; p.y = -1; } };
export const onFrame = (fn) => { jobs.add(fn); wake(); return () => jobs.delete(fn); };
export function pin(el, fn) { const p = { el, fn, top: 0, h: 1, y: -1 }; pins.add(p); if (!ro) { ro = new ResizeObserver(measure); ro.observe(document.documentElement); ro.observe(document.body); addEventListener("resize", measure); } measure(); wake(); return { p, off: () => pins.delete(p) }; }
export function usePin(ref, fn) { useEffect(() => { const k = pin(ref.current, fn); return k.off; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []); }
export async function smooth(box = null) { // box: a page that scrolls inside its own frame
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const { default: Lenis } = await import("lenis"); lenis = new Lenis({ ...(box ? { wrapper: box, content: box.firstElementChild || box } : {}), lerp: 0.11, wheelMultiplier: 1, touchMultiplier: 1.2, autoRaf: false, allowNestedScroll: true }); window.__lenis = lenis; wake(); return () => { lenis?.destroy(); lenis = null; window.__lenis = null; };
}
export const scrollTo = (y) => (window.__lenis ? window.__lenis.scrollTo(y) : window.scrollTo({ top: y, behavior: "smooth" }));
