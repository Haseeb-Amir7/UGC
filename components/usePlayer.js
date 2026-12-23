"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { makeState, paint } from "@/lib/templates/media";

// Preview transport: the audio clock leads and the pictures follow. Paused, every clip sits on its exact frame.
export function usePlayer({ look, W, H, media, texts, accent, words, points, env, D, noZoom, music, voice, level, locked, native }) {
  const cv = useRef(null), L = useRef({ t: 0, dirty: true }), [play, setPlay] = useState(false), [t, setT] = useState(0), [on, setOn] = useState(false);
  const S = useMemo(() => { if (!on || !cv.current || !look || !media.length) return null; const s = makeState({ tpl: look, g: cv.current.getContext("2d", { alpha: false }), W: W / 2, H: H / 2, media, texts, accent, bpm: look.bpm, words, points, env, D, tail: look.tail }); s.noZoom = noZoom; return s; }, [on, look, W, H, media, texts, accent, words, points, env, D, noZoom]);
  const ref = useCallback((el) => { cv.current = el; setOn(!!el); }, []);
  useEffect(() => { L.current.S = S; L.current.dirty = true; if (L.current.t > D) L.current.t = 0; }, [S, D]);
  useEffect(() => {
    if (!play || !S || native) return; let a = true, raf = 0, ac = null, base = 0, nodes = []; const q = L.current;
    (async () => {
      const mus = music ? await music() : null; if (!a) return; ac = new AudioContext(); await ac.resume().catch(() => {});
      const from = (at) => { nodes.forEach((n) => { try { n.stop(); } catch {} }); nodes = []; base = ac.currentTime - at; [[mus, level], [voice, 1]].forEach(([buf, gain]) => { if (!buf || at >= buf.duration) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = gain; s.connect(g).connect(ac.destination); s.start(0, at); nodes.push(s); }); }; from(q.t); let shown = -1;
      const loop = () => { if (!a) return; let now = ac.currentTime - base; if (now >= D) { now = 0; from(0); } q.t = now; paint(q.S, now); for (const [m, w] of q.S.want) { if (m.kind !== "video") continue; const end = now > D - look.tail; if (end) { if (!m.el.paused) m.el.pause(); } else if (m.el.paused) m.el.play().catch(() => {}); if (Math.abs(m.el.currentTime - w) > (end ? 0.05 : 0.18) && !m.el.seeking) m.el.currentTime = w; } if (Math.abs(now - shown) > 0.1) { shown = now; setT(now); } raf = requestAnimationFrame(loop); }; loop();
    })();
    return () => { a = false; cancelAnimationFrame(raf); nodes.forEach((n) => { try { n.stop(); } catch {} }); ac?.close().catch(() => {}); media.forEach((m) => m.el.pause?.()); };
  }, [play, S, music, voice, level, native]); // eslint-disable-line react-hooks/exhaustive-deps
  // nothing is cut: play the visitor's file itself, picture and sound together, and draw the words over it
  const ready = !!S;
  useEffect(() => {
    if (!play || !native || !ready || !media[0]) return; const el = media[0].el, q = L.current; let a = true, raf = 0, shown = -1; el.loop = false; el.muted = false; if (q.t >= D - 0.1) q.t = 0; if (Math.abs(el.currentTime - q.t) > 0.04) el.currentTime = q.t;
    el.play().catch(() => { if (!a) return; el.muted = true; el.play().catch(() => a && setPlay(false)); });
    const loop = () => { if (!a) return; if (!el.seeking) { if (el.ended || el.currentTime >= D - 0.02) { el.currentTime = 0; el.play().catch(() => {}); } q.t = Math.min(el.currentTime, D); } paint(q.S, q.t); if (Math.abs(q.t - shown) > 0.1) { shown = q.t; setT(q.t); } raf = requestAnimationFrame(loop); }; loop();
    return () => { a = false; cancelAnimationFrame(raf); el.pause(); el.muted = true; };
  }, [play, native, ready, media, D]);
  useEffect(() => { if (play || !S || locked) return; let a = true, raf = 0; const q = L.current; q.dirty = true; const loop = () => { if (!a) return; if (q.dirty) { q.dirty = false; paint(q.S, q.t); for (const [m, w] of q.S.want) if (m.kind === "video" && Math.abs(m.el.currentTime - w) > 0.03) { m.el.addEventListener("seeked", () => { q.dirty = true; }, { once: true }); m.el.currentTime = w; } } raf = requestAnimationFrame(loop); }; loop(); return () => { a = false; cancelAnimationFrame(raf); }; }, [play, S, locked]);
  const seek = (v) => { const was = play; setPlay(false); L.current.t = v; L.current.dirty = true; setT(v); if (was) setTimeout(() => setPlay(true), 0); };
  return { ref, play, setPlay, t, seek, ready: !!S, refresh: () => { L.current.dirty = true; } };
}
