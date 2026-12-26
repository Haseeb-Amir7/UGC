"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { drawFrame, needs, needsMask, makeStage } from "@/lib/editor/draw";
import { segs, total } from "@/lib/editor/doc";
import { rateAt } from "@/lib/editor/director";
import { mix, soundKey } from "@/lib/editor/sound";
import { getCutter } from "@/lib/templates/media";

// Live preview. Sound leads, pictures follow. Every recording has two players: while one runs, the
// other already waits on the first frame of the next clip, so cuts do not stutter.
export function usePreview({ doc, assets, W, H, trackOf, env, onTick, locked, quiet = false }) {
  const cv = useRef(null), Z = useRef({ t: 0, dirty: true, pool: new Map(), extra: new Map(), mask: null, maskT: -1 }), [play, setPlay] = useState(false), [t, setT] = useState(0), live = useRef({}); live.current = { doc, assets, trackOf, env, onTick, locked };
  const pw = Math.round(W / 2), ph = Math.round(H / 2);
  useEffect(() => { const z = Z.current; z.R?.free(); z.R = makeStage(pw, ph); z.dirty = true; return () => { z.R?.free(); z.R = null; }; }, [pw, ph]);
  useEffect(() => { const z = Z.current; z.dirty = true; const D = total(doc); if (z.t > D) { z.t = Math.max(0, D - 0.05); setT(z.t); } }, [doc, assets, trackOf, env, locked]);
  const twin = (m) => { const z = Z.current; let p = z.pool.get(m.id); if (!p) { const b = m.el.cloneNode(); b.muted = true; b.loop = false; b.playsInline = true; b.preload = "auto"; b.crossOrigin = "anonymous"; b.src = m.src; m.el.loop = false; m.el.muted = true; z.pool.set(m.id, (p = { els: [m.el, b], now: 0, ready: null, clip: null })); for (const e of p.els) for (const n of ["seeked", "loadeddata"]) e.addEventListener(n, () => { z.dirty = true; }); } return p; };
  const other = (id, m) => { const z = Z.current; let e = z.extra.get(id); if (!e) { e = m.el.cloneNode(); e.muted = true; e.loop = true; e.playsInline = true; e.crossOrigin = "anonymous"; e.src = m.src; e.preload = "auto"; for (const n of ["seeked", "loadeddata"]) e.addEventListener(n, () => { z.dirty = true; }); z.extra.set(id, e); } return e; };

  // one tick: put every needed player in place, then paint
  const step = useCallback((running) => {
    const z = Z.current, { doc, assets, trackOf, env } = live.current, g = cv.current?.getContext("2d", { alpha: false }); if (!g || !z.R || !doc.clips.length) return true; const list = needs(doc, z.t), F = new Map(), S = segs(doc); let wait = false; const used = new Set();
    for (const q of list) { const m = assets.get(q.a); if (!m) continue; if (m.kind === "photo") { F.set(q.key, m); continue; }
      if (q.key === "main") { const p = twin(m), pr = S[q.i - 1]; if (p.clip !== q.clip.id) { const flows = pr && p.clip === pr.c.id && pr.c.a === q.a && Math.abs(pr.c.e - q.clip.s) < 0.03; if (!flows && p.ready === q.clip.id) { p.els[p.now].pause(); p.now ^= 1; } p.clip = q.clip.id; p.ready = null; } const e = p.els[p.now]; used.add(e); if (running) { const sg = S[q.i], v = Math.min(4, Math.max(0.1, q.clip.speed * (q.clip.curve ? rateAt(q.clip.curve, (z.t - sg.t) / sg.d) : 1))); if (Math.abs(e.playbackRate - v) > (q.clip.curve ? 0.04 : 0.0001)) e.playbackRate = v; if (Math.abs(e.currentTime - q.src) > 0.16 * Math.max(1, v) && !e.seeking) e.currentTime = q.src; if (e.paused) e.play().catch(() => {}); } else { if (!e.paused) e.pause(); if (Math.abs(e.currentTime - q.src) > 0.02 && !e.seeking) e.currentTime = q.src; } if (e.seeking || e.readyState < 2) wait = true; F.set("main", { el: e, w: m.w, h: m.h, id: m.id });
        const nx = S[q.i + 1]; if (running && nx && S[q.i].t + S[q.i].d - z.t < 1.4) { const nm = assets.get(nx.c.a); if (nm?.kind === "video" && !(nx.c.a === q.a && Math.abs(nx.c.s - q.clip.e) < 0.03)) { const np = twin(nm), same = nm === m; if (np.ready !== nx.c.id) { const w = same ? np.els[np.now ^ 1] : np.els[np.now ^ 1]; w.pause(); w.currentTime = nx.c.s; np.ready = nx.c.id; } } } }
      else { const e = other(q.key, m), w = q.src % Math.max(0.1, m.dur - 0.05); used.add(e); if (running) { if (e.paused) e.play().catch(() => {}); if (Math.abs(e.currentTime - w) > 0.3 && !e.seeking) e.currentTime = w; } else { if (!e.paused) e.pause(); if (Math.abs(e.currentTime - w) > 0.03 && !e.seeking) e.currentTime = w; } F.set(q.key, { el: e, w: m.w, h: m.h }); } }
    for (const p of z.pool.values()) p.els.forEach((e) => { if (!used.has(e) && !e.paused) e.pause(); }); for (const e of z.extra.values()) if (!used.has(e) && !e.paused) e.pause();
    if (wait && z.painted) return false; // keep the last good picture until the new one is there
    const main = F.get("main"), want = main && needsMask(doc, z.t, trackOf); if (want && !z.noCut && !z.cutting && (running || z.maskAt !== z.t)) { z.cutting = true; const id = main.id, when = z.t; getCutter().then((c) => c(main, "live")).then((r) => { z.mask = r; z.maskFor = id; z.maskAt = when; if (!z.running) z.dirty = true; }).catch(() => { z.noCut = true; z.dirty = true; }).finally(() => { z.cutting = false; }); }
    drawFrame(z.R, g, doc, z.t, { get: (k) => F.get(k), mask: want && z.mask && z.maskFor === main.id ? z.mask : null, trackOf, env }); z.painted = true; return true;
  }, []);

  useEffect(() => { // paused: repaint only when something changed
    if (play || locked) return; let on = true, raf = 0; const z = Z.current; z.running = false; z.dirty = true; const loop = () => { if (!on) return; if (z.dirty) { z.dirty = false; step(false); } raf = requestAnimationFrame(loop); }; loop(); return () => { on = false; cancelAnimationFrame(raf); };
  }, [play, locked, step]);

  const sound = soundKey(doc) + [...assets.values()].map((m) => (m.buf ? 1 : 0) + (m.clean ? 2 : 0)).join("");
  useEffect(() => {
    if (!play || locked) return; const z = Z.current; let on = true, raf = 0, ac = null, node = null, base = 0; z.running = true;
    (async () => { const { doc, assets } = live.current, key = sound; let buf = quiet ? null : z.buf; if (!quiet && z.bufKey !== key) { buf = await mix(doc, (id) => assets.get(id)).catch(() => null); if (!on) return; z.buf = buf; z.bufKey = key; } ac = quiet ? { get currentTime() { return performance.now() / 1000; }, close: async () => {} } : new AudioContext(); await ac.resume?.().catch(() => {}); if (!on) { ac.close(); return; } if (z.t >= total(doc) - 0.08) z.t = 0;
      const from = (at) => { try { node?.stop(); } catch {} base = ac.currentTime - at; if (!buf || at >= buf.duration) return; node = ac.createBufferSource(); node.buffer = buf; node.connect(ac.destination); node.start(0, at); }; from(z.t); let shown = -1; z.from = from;
      const loop = () => { if (!on) return; const D = total(live.current.doc); let now = ac.currentTime - base; if (now >= D) { now = 0; from(0); } z.t = now; step(true); live.current.onTick?.(now, true); if (Math.abs(now - shown) > 0.12) { shown = now; setT(now); } raf = requestAnimationFrame(loop); }; loop(); })();
    return () => { on = false; z.from = null; z.running = false; cancelAnimationFrame(raf); try { node?.stop(); } catch {} ac?.close().catch(() => {}); for (const p of z.pool.values()) p.els.forEach((e) => e.pause()); for (const e of z.extra.values()) e.pause(); setT(z.t); };
  }, [play, sound, locked, step, quiet]);
  const seek = useCallback((v) => { const z = Z.current, D = total(live.current.doc); z.t = Math.min(Math.max(0, v), Math.max(0, D - 0.02)); z.dirty = true; z.from?.(z.t); setT(z.t); live.current.onTick?.(z.t, false); }, []);
  const refresh = useCallback(() => { Z.current.dirty = true; }, []), now = useCallback(() => Z.current.t, []);
  const buffer = useCallback(async () => { const z = Z.current, { doc, assets } = live.current; if (z.bufKey !== sound) { z.buf = await mix(doc, (id) => assets.get(id)); z.bufKey = sound; } return z.buf; }, [sound]);
  useEffect(() => () => { for (const p of Z.current.pool.values()) { p.els[1].removeAttribute("src"); p.els[1].load(); } }, []);
  return { ref: cv, pw, ph, play, setPlay, t, seek, now, refresh, buffer };
}
