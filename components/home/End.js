"use client";
import { useRef } from "react";
import { useScene, cover, clamp, ease, rnd } from "./World";

// The footage from the opening comes back and circles the drop area. Hold files over it and the
// frames are pulled in.
export default function End({ onFiles }) {
  const box = useRef(null), T = useRef({ over: 0, pull: 0 });
  useScene(box, (S, A) => {
    const small = S.small, n = small ? 44 : 110, F = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, z: i / n, r: rnd(i), s: 58 + rnd(i + 40) * 70, c: i % 24, roll: (rnd(i + 9) - 0.5) * 0.3 }));
    return { frame({ p, off, vh, t, f, m }) {
      const s = T.current; s.pull += ((s.over ? 1 : 0) - s.pull) * 0.08 * f; const come = clamp(1 - Math.abs(off) / vh), e = ease(clamp(come * 0.8 + p)), W = Math.max(S.W, 620), Rx = small ? W * 0.62 : Math.min(W * 0.42, 660), Ry = small ? vh * 0.42 : vh * 0.44; S.begin();
      for (const o of F) { const q = (o.z + t * 0.022 + p * 0.55) % 1, z = -2600 + q * 3300, k = 1 + (1 - e) * 1.4, a = o.a + q * 2.4 + t * 0.03, R = (1.02 + o.r * 0.55) * k * (1 - s.pull * 0.75 * ease(clamp((z + 1600) / 1600))), x = Math.cos(a) * Rx * R, y = Math.sin(a) * Ry * R, op = clamp(q * 6) * clamp((1 - q) * 5) * clamp(e * 1.4); if (z > S.d * 0.8) continue; S.add(x, y, z, -Math.cos(a) * 0.75, Math.sin(a) * 0.55, o.roll, o.s, o.s * 1.62, 7, ...(o.c < 16 ? cover(o.c, 4, 4, 0.617) : cover(o.c - 16, 4, 2, 0.617)), 0.4 + 0.6 * q, op, o.c < 16 ? 0 : 1); }
      S.draw(S.view({ ry: m.x * 0.16, rx: m.y * 0.1 }), { A: A.A, B: A.B, off, fog: [S.d + 200, S.d + 2700] });
    } };
  });
  return (
    <section className="end1 pn" ref={box}><div className="pn-in">
      <label onDragOver={(e) => { e.preventDefault(); T.current.over = 1; }} onDragLeave={() => { T.current.over = 0; }} onPointerEnter={(e) => { if (e.pointerType === "mouse") T.current.over = 0.45; }} onPointerLeave={() => { T.current.over = 0; }} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }} data-testid="end-drop"><input type="file" multiple accept="video/*,image/*" onChange={(e) => onFiles(e.target.files)} /><h2>Drop your clips here</h2><span className="btn-key">Choose files</span></label>
    </div></section>
  );
}
