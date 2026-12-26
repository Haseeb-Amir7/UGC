"use client";
import { useEffect, useRef, useState } from "react";
import { useScene, dust, clamp, ease } from "./World";
import { program, M4, seg, rnd } from "@/components/fx/quads";

// A photo with a stamp on it. The stamp is made of thousands of loose pieces: they fly in and form
// the letters, and the brush knocks them off, leaving the clean picture.
const VS = "in vec4 aP; in float aA; uniform mat4 uM; uniform float uOff,uPx; out float a; void main(){ vec4 c=uM*vec4(aP.xyz,1.); c.y+=uOff*c.w; gl_Position=c; gl_PointSize=max(1.,uPx*aP.w/c.w); a=aA; }", FS = "in float a; out vec4 o; void main(){ o=vec4(vec3(1.),1.)*a; }";
const PH = 1568 / 759;
export default function Erase() {
  const box = useRef(null), pad = useRef(null), dot = useRef(null), T = useRef({ brush: [], again: 0 }), [done, setDone] = useState(false);
  useScene(box, (S, A) => {
    const s = T.current, G = S.gl, P = program(G, VS, FS), far = dust(S.small ? 14 : 40, 700); let tex = null, n = 0, H = null, X = null, V = null, D = null, st = null, w = 1, h = 1, size = 4, clean = false, born = 0, auto = 0, lit = false; const vao = G.createVertexArray(), b = G.createBuffer();
    const img = new Image(); img.src = "/home/glasses.webp"; img.decode().then(() => { if (!G.isContextLost()) tex = S.texture(img); }).catch(() => {});
    const make = () => { // letters to points
      const small = S.small; w = small ? S.W - 32 : Math.min(1180, S.W - 96, S.H * 0.6 * PH); h = small ? Math.min(S.H * 0.5, w * 1.15) : w / PH; const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = Math.round(w); c.height = Math.round(h); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "center"; let f = 200; g.font = `800 ${f}px "Host Grotesk", Arial`; f = Math.min(h * 0.42, (f * w * 0.8) / g.measureText("SAMPLE").width); g.font = `800 ${f}px "Host Grotesk", Arial`; g.fillText("SAMPLE", w / 2, h / 2); const px = g.getImageData(0, 0, c.width, c.height).data; size = small ? 3.4 : 4; const L = []; for (let y = size / 2; y < h; y += size) for (let x = size / 2; x < w; x += size) if (px[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) L.push(x - w / 2, h / 2 - y);
      n = L.length / 2; H = new Float32Array(L); X = new Float32Array(n * 3); V = new Float32Array(n * 3); st = new Uint8Array(n); D = new Float32Array(n * 5); G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, b); G.bufferData(G.ARRAY_BUFFER, D.byteLength, G.DYNAMIC_DRAW); const p = P.a("aP"), a = P.a("aA"); G.enableVertexAttribArray(p); G.vertexAttribPointer(p, 4, G.FLOAT, false, 20, 0); G.enableVertexAttribArray(a); G.vertexAttribPointer(a, 1, G.FLOAT, false, 20, 16); G.bindVertexArray(null); fly(); };
    const fly = () => { clean = false; born = 0; auto = 0; for (let i = 0; i < n; i++) { const q = rnd(i) * 6.28, r = 300 + rnd(i + 99) * 700; X[i * 3] = H[i * 2] + Math.cos(q) * r; X[i * 3 + 1] = H[i * 2 + 1] + Math.sin(q) * r * 0.7; X[i * 3 + 2] = 200 + rnd(i + 5) * 500; V[i * 3] = V[i * 3 + 1] = V[i * 3 + 2] = 0; st[i] = 0; } setDone(false); };
    document.fonts?.load('800 60px "Host Grotesk"').then(() => { make(); }).catch(() => make()); if (!document.fonts) make();
    const rub = (x, y, vx, vy, r) => { for (let i = 0; i < n; i++) { if (st[i] === 1) continue; const dx = H[i * 2] - x, dy = H[i * 2 + 1] - y, d = Math.hypot(dx, dy); if (d < r) { st[i] = 1; const k = 1 - d / r; V[i * 3] = (dx / (d || 1)) * (1.5 + rnd(i) * 4) + vx * 0.25; V[i * 3 + 1] = (dy / (d || 1)) * (1.5 + rnd(i + 3) * 4) + vy * 0.25 + 1.5; V[i * 3 + 2] = 4 + k * 9 + rnd(i + 8) * 8; } } };
    return { fit: make, frame({ p, off, vh, t, dt, f, m }) {
      const come = clamp(1 - Math.abs(off) / vh), e = ease(clamp(come * 0.55 + p * 4)); S.begin(); far(S, t, { light: 0.34, op: clamp(come * 1.3), turn: 4 + p }); S.draw(S.view({ rx: m.y * 0.05, ry: m.x * 0.08 }), { A: A.A, B: A.B, off, fog: [S.d, S.d + Math.max(1400, S.W * 2)] }); if (!tex || !n) return;
      const lay = 1 - e, rx = lay * -0.95 + m.y * 0.1 * e, ry = m.x * 0.14 * e + lay * 0.25, cy = S.small ? 0 : -vh * 0.05, z = lay * -500, M = M4.mul(M4.move(0, cy - lay * vh * 0.18, z), M4.mul(M4.rx(rx), M4.ry(ry))), vp = M4.mul(S.view(), M), iw = S.small ? (w / h) / PH : 1; const op = clamp(come * 1.8);
      S.begin(); for (let i = 5; i > 0; i--) S.add(0, 0, -i * 3, 0, 0, 0, w, h, 22, 0.05, 0.05, 0.01, 0.01, 0.45, op, 0); S.add(0, 0, 0, 0, 0, 0, w, h, 22, (1 - iw) / 2 + (S.small ? -0.06 : 0), 0, iw, 1, 1, op, 0); S.draw(vp, { A: tex, off });
      s.map = { w, h, cy, rx, ry }; if (s.again !== lit) { lit = s.again; fly(); } if (off === 0) born += dt; const go = seg(born, 0, 900);
      // a first stroke by itself, so it is clear what the picture is for
      if (born > 1700 && auto < 1 && !s.used) { const a0 = auto; auto = Math.min(1, auto + dt / 1300); const at = (k) => [-w * 0.42 + w * 0.36 * k, Math.sin(k * 22) * h * 0.16]; const [x, y] = at(auto), [x0, y0] = at(a0); rub(x, y, x - x0, y - y0, Math.max(26, h * 0.085)); }
      for (const [x, y, vx, vy] of s.brush.splice(0)) rub(x, y, vx, vy, Math.max(28, h * 0.09)); let left = 0;
      for (let i = 0; i < n; i++) { const a = i * 3, o = i * 5; let al = 0.92; if (st[i] === 1) { V[a + 1] -= 0.42 * f; V[a] *= 0.985; X[a] += V[a] * f; X[a + 1] += V[a + 1] * f; X[a + 2] += V[a + 2] * f; al = clamp(1 - (H[i * 2 + 1] - X[a + 1]) / 620) * 0.92; } else { left++; const k = Math.min(1, (0.05 + rnd(i) * 0.1) * f) * go; X[a] += (H[i * 2] - X[a]) * k; X[a + 1] += (H[i * 2 + 1] - X[a + 1]) * k; X[a + 2] += (2 - X[a + 2]) * k; al *= clamp(go * 2); } D[o] = X[a]; D[o + 1] = X[a + 1]; D[o + 2] = X[a + 2]; D[o + 3] = size * (st[i] === 1 ? 1 : 1.04); D[o + 4] = al * op; }
      if (!clean && left < n * 0.045) { clean = true; for (let i = 0; i < n; i++) if (st[i] !== 1) { st[i] = 1; V[i * 3 + 2] = 6; V[i * 3 + 1] = 2; } setDone(true); }
      G.useProgram(P.p); G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, b); G.bufferSubData(G.ARRAY_BUFFER, 0, D); G.uniformMatrix4fv(P.u("uM"), false, vp); G.uniform1f(P.u("uOff"), (-2 * off) / S.H); G.uniform1f(P.u("uPx"), S.d * S.dpr); G.drawArrays(G.POINTS, 0, n); G.bindVertexArray(null);
    } };
  });
  useEffect(() => {
    const el = pad.current, s = T.current, d = dot.current; let last = null, down = false; const at = (e) => { const r = el.getBoundingClientRect(), k = s.map || { w: r.width, h: r.height, cy: 0, rx: 0, ry: 0 }; return [(e.clientX - r.left - r.width / 2) / Math.cos(k.ry), -(e.clientY - r.top - r.height / 2) - k.cy]; };
    const mv = (e) => { const r = el.getBoundingClientRect(), k = s.map; d.style.transform = `translate3d(${e.clientX - r.left}px,${e.clientY - r.top}px,0)`; if (k) d.style.setProperty("--r", `${Math.max(28, k.h * 0.09)}px`); if (!down) return; const q = at(e), l = last || q, m = Math.max(1, Math.ceil(Math.hypot(q[0] - l[0], q[1] - l[1]) / 22)); for (let i = 1; i <= m; i++) s.brush.push([l[0] + ((q[0] - l[0]) * i) / m, l[1] + ((q[1] - l[1]) * i) / m, (q[0] - l[0]) / m, (q[1] - l[1]) / m]); last = q; }, dn = (e) => { s.used = true; down = true; last = null; el.setPointerCapture(e.pointerId); mv(e); }, up = () => { down = false; last = null; };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerdown", dn); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); return () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerdown", dn); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  }, []);
  return (
    <section className="er2 pn" ref={box} data-testid="erase"><div className="pn-in">
      <div className="hw pn-top er2-top"><h2>Rub it out.</h2></div>
      <div className="er2-pad" ref={pad} role="img" aria-label="Photo with a stamp on it. Drag over it to remove the stamp." data-testid="erase-canvas" data-done={done ? 1 : undefined}><i ref={dot} aria-hidden="true" /></div>
      <div className="hw pn-foot">{done && <button type="button" className="btn-line" onClick={() => { T.current.again = {}; T.current.used = true; }}>Again</button>}<a href="/cleanup" className="btn-key">Clean my file</a></div>
    </div></section>
  );
}
