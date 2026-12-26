"use client";
import { useEffect, useRef, useState } from "react";
import { useScene, dust, clamp, ease } from "./World";
import { seg } from "@/components/fx/quads";
import { cell, clip, picture, sheet, SHOTS } from "./footage";

// The headline is an input. Whatever is typed is drawn in twelve caption styles on a carousel of
// real clips, with the same code that draws captions in the tool.
const PICK = ["pop", "block", "neon", "poster", "bubble", "slam", "marker", "drop", "echo", "flip", "shine", "scribble"], NAMES = ["Pop", "Block", "Neon", "Poster", "Bubble", "Slam", "Marker", "Drop", "Echo", "Flip", "Shine", "Handwritten"], N = 12, STEP = (Math.PI * 2) / N, TW = 252, TH = 448, FIRST = "Type anything here", ON = ["steps", "coat", "unbox", "colour", "shoes", "board"];
const timed = (s) => { let t = 0.2; return s.trim().split(/\s+/).slice(0, 14).map((w, i, a) => { const d = 0.26 + Math.min(0.3, w.length * 0.03), o = { w, s: t, e: t + d, k: w.length === Math.max(...a.map((x) => x.length)) }; t += d + 0.05; return o; }); };
export default function Words() {
  const [v, setV] = useState(FIRST), [at, setAt] = useState(0), box = useRef(null), stage = useRef(null), T = useRef({ say: FIRST, a: 0, v: 0, goal: null, drag: null, moved: 0 });
  useEffect(() => { const id = setTimeout(() => { T.current.say = v.trim() || FIRST; T.current.dirty = true; }, 220); return () => clearTimeout(id); }, [v]);
  useScene(box, (S, A) => {
    const s = T.current, far = dust(S.small ? 18 : 46, 3), L = S.layers(TW, TH, N), cards = PICK.map((id, i) => ({ id, i, S: null, has: false })); let next = 0, shown = -1, K = null, alive = true, beat = 0, free = 0;
    const c = document.createElement("canvas"); c.width = TW; c.height = TH; const g = c.getContext("2d", { alpha: false });
    const fill = () => { const q0 = performance.now(); setTimeout(() => (window.__fl ||= []).push(+(performance.now() - q0).toFixed(0))); for (const k of cards) if (K) { const ws = timed(s.say); k.D = Math.min(ws.at(-1).e + 0.9, 9); k.S = K.makeState({ tpl: k.tpl, g, W: TW, H: TH, media: [k.m], texts: K.defaults(k.tpl), accent: k.tpl.accent, bpm: 100, words: ws, D: k.D }); k.has = false; } };
    sheet().then(async (img) => { if (!img || !alive) return; for (const k of cards) { const q = SHOTS.find((z) => z.id === ON[k.i % 6]); k.m = picture(img, q.cell, q.id); g.drawImage(cell(img, q.cell), 0, 0, TW, TH); L.put(k.i, c); }
      const [{ STYLES, card }, { makeState, paint }, { defaults }, { loadFonts }] = await Promise.all([import("@/lib/templates/capstyles"), import("@/lib/templates/media"), import("@/lib/templates/list"), import("@/lib/templates/kit")]); await loadFonts(FIRST); if (!alive) return; K = { makeState, paint, defaults }; for (const k of cards) k.tpl = card(STYLES.find((z) => z.id === k.id)); fill();
      for (const id of ON) { const m = await clip(id); if (!alive || !m) return; m.el.playbackRate = 1; for (const k of cards) if (k.m.id === id) { k.m = m; if (k.S) k.S = null; } fill(); } });
    const play = (on) => { for (const k of cards) if (k.m?.kind === "video") { const want = on && k.front > 0.55; if (want && k.m.el.paused) k.m.el.play().catch(() => {}); } if (!on) for (const k of cards) if (k.m?.kind === "video" && !k.m.el.paused) k.m.el.pause(); };
    return {
      frame({ p, off, vh, t, dt, f, m }) {
        const come = clamp(1 - off / vh), e = ease(clamp(come * 0.45 + p * 5.5)), leave = ease(seg(p, 0.8, 1)), here = off === 0; if (s.dirty) { s.dirty = false; fill(); }
        if (s.drag == null) { if (s.goal != null) { let d = ((s.goal - s.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; s.a += d * 0.1 * f; if (Math.abs(d) < 0.004) s.goal = null; } else { s.v += (-0.00011 - s.v) * 0.04 * f; s.a += s.v * dt; } }
        const ang = s.a - p * 2.4 - (1 - e) * 2.6, h = Math.min(vh * (S.small ? 0.47 : 0.545), 540), w = h * 0.5625, R = w * (S.small ? 1.9 : 2.45) * (1 + (1 - e) * 1.3 + leave * 0.5), cy = -vh * (S.small ? 0.02 : 0.055), floor = cy - h / 2 - 8, order = []; S.begin(); far(S, t, { light: 0.42, op: clamp(come * 1.4), turn: p * 0.7, open: (1 - e) * 0.4 });
        for (const k of cards) { const a = (((k.i * STEP + ang) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI, fr = Math.cos(a), lift = (1 - e) * (-240 - k.i * 46), z = (fr - 1) * R + leave * (S.d * 0.9 + k.i * 20), x = Math.sin(a) * R * (1 + leave * 0.6), y = cy + lift + Math.sin(t * 0.8 + k.i) * 3 * e; k.front = fr; k.a = a; const n = clamp((fr + 1) / 2), light = 0.12 + 0.88 * n ** 2.4, op = clamp(e * 3 - k.i * 0.1) * (1 - ease(seg(z, S.d * 0.45, S.d * 0.8))), back = fr < 0; k.hit = [x, y, z, w, h]; if (z > S.d * 0.9) continue;
          S.add(x, y, z, a, 0, 0, w, h, 18, 0, 0, 1, 1, back ? light * 0.7 : light, op, 2 + k.i); if (!S.small && leave < 0.5) S.addMirror(floor, x, y, z, a, 0, 0, w, h, 18, 0, 0, 1, 1, light * 0.9, op * (1 - leave * 2), 2 + k.i); order.push(k); }
        S.draw(S.view({ rx: 0.075 * e + m.y * 0.05, ry: m.x * 0.12, pivot: -R }), { A: A.A, B: A.B, L: L.t, off, fog: [S.d + R * 2.6, S.d + R * 2.6 + Math.max(900, S.W * 1.2)], floor: [floor, 0.3, h * 0.42] });
        // repaint one card per frame, the front ones most often
        if (K && here) { order.sort((a, b) => b.front - a.front); const fresh = order.find((k) => k.front > -0.2 && !k.has), k = fresh || order[beat % 3 === 2 ? (next++ % 4) + 1 : 0]; if (k?.S && performance.now() > free) { beat++; const t0 = performance.now(); try { K.paint(k.S, k.has ? (t * 0.9 + k.i * 0.7) % k.D : k.D * 0.45); L.put(k.i, c); k.has = true; } catch { /* next frame */ } (window.__pt ||= []).push([k.id, +(performance.now() - t0).toFixed(1)]); const now = performance.now(); free = now + Math.min(160, Math.max(12, (now - t0) * 3)); } } play(here);
        const top = ((Math.round(-ang / STEP) % N) + N) % N; if (top !== shown) { shown = top; setAt(top); }
      },
      free() { alive = false; for (const k of cards) if (k.m?.kind === "video") k.m.el.pause(); },
    };
  });
  useEffect(() => {
    const st = stage.current, s = T.current, dn = (e) => { if (e.button) return; s.drag = e.clientX; s.moved = 0; s.goal = null; }, mv = (e) => { if (s.drag == null) return; const d = e.clientX - s.drag; s.drag = e.clientX; s.moved += Math.abs(d); s.a += d * 0.0042; s.v = d * 0.00022; }, up = (e) => { if (s.drag != null && s.moved < 6) { const x = (e.clientX - innerWidth / 2) / innerWidth; if (Math.abs(x) > 0.08) { const n = Math.max(1, Math.min(3, Math.round(Math.abs(x) * (innerWidth < 760 ? 4 : 7)))); s.goal = s.a - Math.sign(x) * n * STEP; } } s.drag = null; };
    st.addEventListener("pointerdown", dn); addEventListener("pointermove", mv, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up); return () => { st.removeEventListener("pointerdown", dn); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, []);
  const turn = (d) => { const s = T.current; s.goal = (s.goal ?? s.a) - d * STEP; };
  return (
    <section className="wd pn" ref={box} data-testid="words"><div className="pn-in">
      <div className="hw pn-top"><h2 className="wd-h"><span className="wd-size" aria-hidden="true">{v || FIRST}</span><input value={v} maxLength={44} onChange={(e) => setV(e.target.value)} onFocus={(e) => v === FIRST && e.target.select()} aria-label="Type words to see them as captions" spellCheck="false" data-testid="words-input" /></h2></div>
      <div className="pn-stage" ref={stage} data-testid="words-stage" />
      <div className="hw pn-foot"><div className="ar"><button type="button" onClick={() => turn(-1)} aria-label="Previous style"><Arrow /></button><button type="button" onClick={() => turn(1)} aria-label="Next style"><Arrow r /></button></div><b key={at} aria-live="polite">{NAMES[at]}</b><a href="/auto?for=captions" className="btn-key">Caption my video</a></div>
    </div></section>
  );
}
export const Arrow = ({ r }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={r ? { rotate: "180deg" } : undefined}><path d="M19 12H5 M11 6l-6 6 6 6" /></svg>;

