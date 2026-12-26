"use client";
import { createContext, useContext, useEffect, useRef } from "react";
import { createStage, cover, clamp, mix, ease, rnd } from "@/components/fx/quads";
import { onFrame, pin } from "@/lib/ui/clock";
import { sheet, SHEET2 } from "./footage";

// One fixed canvas behind everything under the hero. Each section puts its own scene in it, so the
// page is one continuous space, one graphics context and one clock.
const Ctx = createContext(null);
export default function World({ children }) {
  const cv = useRef(null), api = useRef(null); if (!api.current) api.current = { scenes: new Set(), S: null };
  useEffect(() => {
    const A = api.current, S = createStage(cv.current); A.S = S; if (!S) { cv.current.dataset.fallback = "1"; return; } const size = () => { S.size(document.documentElement.clientWidth, cv.current.clientHeight); A.scenes.forEach((s) => s.fit?.()); }; size(); const ro = new ResizeObserver(size); ro.observe(cv.current);
    let mx = 0, my = 0, drawn = false; const m = { x: 0, y: 0 }, mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; addEventListener("pointermove", mv, { passive: true });
    A.need = () => (A.tex ||= Promise.all([sheet(), sheet(SHEET2)]).then(([a, b]) => { if (!a || S.gl.isContextLost()) return; A.A = S.texture(a); A.B = b ? S.texture(b) : null; }));
    const off = onFrame((t, dt) => {
      const on = [...A.scenes].filter((s) => s.st?.near); if (!on.length) { if (drawn) { S.clear(); drawn = false; } return; } m.x += (mx - m.x) * 0.06; m.y += (my - m.y) * 0.06; S.pace(dt); S.clear(); drawn = true;
      for (const s of on) { if (!s.made) { s.made = true; A.need(); s.scene = s.make(S, A) || {}; s.fit = s.scene.fit; s.fit?.(); } s.scene.frame?.({ ...s.st, t, dt, f: dt / 16.7, m }); }
    });
    return () => { off(); ro.disconnect(); removeEventListener("pointermove", mv); A.scenes.forEach((s) => { s.scene?.free?.(); s.made = false; }); A.tex = null; S.free(); };
  }, []);
  return <Ctx.Provider value={api.current}><canvas className="wo" ref={cv} aria-hidden="true" />{children}</Ctx.Provider>;
}
// make(stage, world) -> { frame({ p, off, vh, t, dt, f, m }), fit, free }
export function useScene(ref, make) {
  const A = useContext(Ctx), mk = useRef(make); mk.current = make;
  useEffect(() => { const s = { make: (...a) => mk.current(...a), st: null }, k = pin(ref.current, (st) => { s.st = st; }); A.scenes.add(s); return () => { k.off(); A.scenes.delete(s); s.scene?.free?.(); }; }, [A, ref]);
}
// loose frames far behind a scene, the same ones that open the page
export function dust(n, seed = 0, spread = 1) {
  const D = Array.from({ length: n }, (_, i) => ({ a: i * 2.399 + seed, r: 0.55 + rnd(i + seed) * 0.9, y: (rnd(i + seed + 30) - 0.5) * 1.15, s: 46 + rnd(i + seed + 60) * 74, yaw: (rnd(i + seed + 90) - 0.5) * 1.4, pit: (rnd(i + seed + 120) - 0.5) * 0.5, c: i % 24, v: 0.6 + rnd(i + 7) }));
  return (S, t, { light = 0.4, op = 1, turn = 0, lift = 0, open = 0, z0 = -0.75, from = null } = {}) => { const W = Math.max(S.W, 700) * spread; for (const o of D) { const a = o.a + t * 0.03 * o.v + turn, R = W * o.r * (1 + open), x = Math.cos(a) * R, z = Math.sin(a) * R * 0.6 + W * z0, y = o.y * S.H + Math.sin(t * 0.4 + o.a) * 10 + lift * o.v * S.H; if (z > -W * 0.28) continue; const q = S.d / (S.d - z), sx = (x * q) / S.W, sy = (y * q) / S.H; if (Math.abs(sx) > 0.6 || Math.abs(sy) > 0.62 || (from != null && sx < from) || (S.small ? sy > 0.27 : sx < 0.02 && sy > 0.2)) continue; S.add(x, y, z, o.yaw + Math.sin(t * 0.2 + o.a) * 0.2, o.pit, 0, o.s, o.s * 1.62, 7, ...(o.c < 16 ? cover(o.c, 4, 4, 0.617) : cover(o.c - 16, 4, 2, 0.617)), light, op, o.c < 16 ? 0 : 1); } };
}
export { cover, clamp, mix, ease, rnd };
