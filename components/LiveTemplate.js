"use client";
import { useEffect, useRef } from "react";
import { loadFonts } from "@/lib/templates/kit";
import { defaults } from "@/lib/templates/list";
import { openDemo, makeState, paint, demoMask } from "@/lib/templates/media";

// A template playing for real in a small canvas (the same code that exports the MP4), so previews
// can never promise something the tool does not make. One shared clock draws all visible cards.
const live = new Set(); let raf = 0, last = 0, cur = 0;
function tick(now) {
  raf = live.size ? requestAnimationFrame(tick) : 0; if (now - last < 38 || document.hidden) return; last = now;
  const on = [...live].filter((c) => c.on()); const t0 = performance.now();
  for (let i = 0; i < on.length; i++) { const c = on[(cur + i) % on.length]; c.draw(now / 1000); if (performance.now() - t0 > 13) { cur = (cur + i + 1) % on.length; return; } } cur = 0;
}
const join = (c) => { live.add(c); if (!raf) raf = requestAnimationFrame(tick); return () => live.delete(c); };
const users = new Map(); // how many visible cards need each clip
const hold = (m, d) => { if (m.kind !== "video") return; const n = Math.max(0, (users.get(m.el) || 0) + d); users.set(m.el, n); if (n) m.el.play?.().catch(() => {}); else m.el.pause?.(); };

export const planOf = (tpl, n, texts, bpm = tpl.bpm) => tpl.dur ? tpl.dur(Math.max(1, n), 60 / bpm, texts) : tpl.script.at(-1).e + 0.9;

export default function LiveTemplate({ tpl, media = null, accent, still = false, enabled, w = 360, words = null, texts = null, points = null, ratio = 16 / 9 }) {
  const ref = useRef(null), en = useRef(enabled); en.current = enabled;
  useEffect(() => {
    const c = ref.current, g = c.getContext("2d", { alpha: false }); let S = null, vis = false, held = false, alive = true, leave = null, ms = [], t0 = 0;
    const active = () => vis && !still && (en.current ? en.current() : true);
    const sync = () => { const want = active() && !!S; if (want !== held) { held = want; ms.forEach((m) => hold(m, want ? 1 : -1)); if (want && !t0) t0 = performance.now() / 1000 - tpl.poster * S.D; } };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; sync(); if (vis) start(); }, { rootMargin: "80px" }); io.observe(c);
    let started = false;
    async function start() {
      if (started) return; started = true;
      const [, ...got] = await Promise.all([loadFonts(), ...(media?.length ? media.slice(0, tpl.max).map(async (m) => m) : tpl.demo.map((d) => openDemo(d).catch(() => null)))]); if (!alive) return;
      ms = got.filter(Boolean); const ws = words?.length ? words : tpl.script || [], T = { ...defaults(tpl), ...(texts || {}) }, D = tpl.cap ? Math.min(ws.at(-1).e + 0.5, 9) : tpl.tail ? Math.min(ws.at(-1).e + 0.4, 14) + tpl.tail : planOf(tpl, Math.max(ms.length, 1), T); await loadFonts(Object.values(T).join(" ") + ws.map((q) => q.w).join(" ")); if (!alive) return;
      S = makeState({ tpl, g, W: c.width, H: c.height, media: ms, texts: T, accent: accent || tpl.accent, bpm: tpl.bpm, words: ws, points: points || tpl.demoPoints || [], tail: tpl.tail || 0, D, mask: tpl.demoMask && !media?.length && ms[0] ? demoMask(ms[0]) : null });
      paint(S, D * tpl.poster); c.dataset.ready = "1"; sync();
      if (!still) leave = join({ on: () => { sync(); return held; }, draw: (now) => paint(S, Math.max(0, now - t0) % D) });
    }
    return () => { alive = false; leave?.(); io.disconnect(); if (held) ms.forEach((m) => hold(m, -1)); };
  }, [tpl, media, accent, still, words, texts, points]);
  return <canvas ref={ref} width={w} height={Math.round(w * ratio)} className="lt" aria-hidden="true" />;
}
