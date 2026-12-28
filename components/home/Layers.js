"use client";
import { useEffect, useRef, useState } from "react";
import { useScene, dust, clamp, mix, ease } from "./World";
import { program, M4, seg } from "@/components/fx/quads";

// One real product photo, taken apart in space. The product and its own shadow are lifted off the
// yellow backdrop on the graphics chip, so the set, the words and the position can all be changed.
const SETS = [["#f2b807", "Yellow"], ["#e4573d", "Red"], ["#2f6bff", "Blue"], ["#d9d6cc", "Stone"], ["#7fa58a", "Sage"], ["#e9a3bd", "Pink"]], ROWS = [["product", "Headphones"], ["words", "Words"], ["shadow", "Shadow"], ["set", "Backdrop"]], ORDER = ["set", "shadow", "words", "product"], AR = 1.25;
const VS = "in vec2 q; uniform mat4 uM; uniform float uOff; out vec2 v; void main(){ v=vec2(q.x+.5,.5-q.y); vec4 c=uM*vec4(q,0.,1.); c.y+=uOff*c.w; gl_Position=c; }";
const FS = `in vec2 v; uniform sampler2D uT, uW; uniform int uK; uniform vec3 uC; uniform vec4 uB; uniform vec2 uO; uniform float uA, uE; out vec4 o;
float key(vec3 c){ return 1.-smoothstep(.07,.2,c.r-c.b); } vec2 pic(vec2 p){ return uB.xy+p*uB.zw; } float in1(vec2 p){ return step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.); }
void main(){ vec2 k=abs(v-.5)*vec2(1.25,1.)-(vec2(.625,.5)-.034); float d=length(max(k,0.))+min(max(k.x,k.y),0.)-.034, aa=max(fwidth(d),1e-4), r=1.-smoothstep(-aa,aa*.2,d), line=(1.-smoothstep(aa,aa*2.2,abs(d+aa)))*uE; vec3 c=vec3(0.); float a=0.;
 if(uK==0){ vec2 p=v-vec2(.5,.38); c=uC*(1.06-.5*dot(p,p)); a=1.; }
 else if(uK==1){ vec2 u=v-uO; vec3 t=textureLod(uT,pic(u),1.5).rgb; a=clamp(1.-t.r/.93,0.,1.); a=max(a*a*(3.-2.*a),key(t)*.8)*.78*in1(u); c=vec3(.05,.03,.02); }
 else if(uK==2){ a=texture(uW,v).a; c=vec3(.985,.98,.965); }
 else { vec3 t=texture(uT,pic(v)).rgb; a=key(t); c=vec3(min(t.r,t.b*1.1+.01))*vec3(.99,1.,1.03); }
 a*=uK==3?1.:r; a=max(a,line); c=mix(c,vec3(.95,.94,.92),line); o=vec4(c*a,a)*uA; }`;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export default function Layers() {
  const box = useRef(null), gl = useRef(null), st = useRef({ x: 0, y: 0, dirty: true, hot: null, hit: null }), [set, setSet] = useState(SETS[0][0]), [show, setShow] = useState({ product: 1, words: 1, shadow: 1, set: 1 }), [words, setWords] = useState("LOUD"), [apart, setApart] = useState(null);
  Object.assign(st.current, { set, show, manual: apart }); useEffect(() => { st.current.words = words; st.current.dirty = true; }, [words]);
  useScene(box, (S, A) => {
    const s = st.current, G = S.gl, P = program(G, VS, FS), far = dust(0, 200), vao = G.createVertexArray(), b = G.createBuffer(); G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, b); G.bufferData(G.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), G.STATIC_DRAW); const l = P.a("q"); G.enableVertexAttribArray(l); G.vertexAttribPointer(l, 2, G.FLOAT, false, 0, 0); G.bindVertexArray(null);
    let tex = null, wt = null, open = 1, fan = 0; const wc = document.createElement("canvas"); wc.width = 1024; wc.height = 820; const wg = wc.getContext("2d"), op = { set: 1, shadow: 1, words: 1, product: 1 }, z = { set: 0, shadow: 0, words: 0, product: 0 }, col = hex(SETS[0][0]); const img = new Image(); img.src = "/home/phones.webp"; img.decode().then(() => { if (!G.isContextLost()) tex = S.texture(img); }).catch(() => {}); s.dirty = true; document.fonts?.load('800 100px "Host Grotesk"').then(() => { s.dirty = true; }).catch(() => {});
    const type = () => { s.dirty = false; wg.clearRect(0, 0, 1024, 820); const t = ((s.words || "").trim() || " ").toUpperCase(); if ("letterSpacing" in wg) wg.letterSpacing = "-12px"; wg.font = '800 400px "Host Grotesk"'; const f = Math.min(430, (400 * 930) / wg.measureText(t).width); wg.font = `800 ${f}px "Host Grotesk"`; wg.fillStyle = "#fff"; wg.textAlign = "center"; wg.textBaseline = "middle"; wg.fillText(t, 506, 400); if (wt) G.deleteTexture(wt); wt = S.texture(wc); };
    const stack = (vp, off, M, { c, open: k, a = 1, size, main }) => { ORDER.forEach((n, i) => { const o = main ? op[n] : n === "words" ? 0 : 1; if (o * a < 0.01) return; const lift = (i - 1.5) * (0.012 + k * 0.4) * size + (main ? z[n] : 0) * size, x = main && n === "product" ? s.x * size : 0, y = main && n === "product" ? s.y * size : 0, m = M4.mul(M, M4.mul(M4.move(x, y, lift), M4.scale(size * AR, size, 1)));
      G.uniformMatrix4fv(P.u("uM"), false, M4.mul(vp, m)); G.uniform1i(P.u("uK"), i); G.uniform3f(P.u("uC"), ...c); G.uniform2f(P.u("uO"), main ? s.x / AR : 0, main ? -s.y : 0); G.uniform1f(P.u("uA"), o * a); G.uniform1f(P.u("uE"), main ? clamp(k * 1.4 - 0.1) * 0.55 + (s.hot === n ? 0.6 : 0) : 0); G.drawArrays(G.TRIANGLE_STRIP, 0, 4); if (main && n === "product") s.hit = { size, open: k }; }); };
    return { frame({ p, off, vh, t, f, m }) {
      if (s.dirty) type(); const come = clamp(1 - Math.abs(off) / vh), W = S.W, small = S.small, scr = 1 - ease(seg(p, 0.02, 0.38)), end = ease(seg(p, 0.82, 1)); open += ((s.manual ?? Math.max(scr, off > 0 ? 1 : 0)) - open) * 0.1 * f; fan += (ease(seg(p, 0.42, 0.62)) * (1 - end) - fan) * 0.12 * f; for (const n of ORDER) { op[n] += (s.show[n] - op[n]) * 0.14 * f; z[n] += ((s.hot === n ? 0.12 : 0) - z[n]) * 0.12 * f; } const want = hex(s.set); for (let i = 0; i < 3; i++) col[i] += (want[i] - col[i]) * 0.12 * f;
      S.begin(); far(S, t, { light: 0.36, op: clamp(come * 1.3), turn: 1 + p * 0.8, from: S.small ? null : -0.08 }); S.draw(S.view({ ry: m.x * 0.08, rx: m.y * 0.05 }), { A: A.A, B: A.B, off, fog: [S.d, S.d + Math.max(1400, W * 2)] }); if (!tex || !wt) return;
      const size = small ? Math.min(W / AR * 0.9, vh * 0.44) : Math.min(vh * 0.68, W * 0.4), cx = small ? 0 : W * 0.19, cy = small ? vh * 0.2 : vh * 0.01, vp = S.view({ rx: 0.02 + m.y * 0.08, ry: m.x * 0.1 }); G.disable(G.DEPTH_TEST); G.useProgram(P.p); G.bindVertexArray(vao); G.activeTexture(G.TEXTURE1); G.bindTexture(G.TEXTURE_2D, wt); G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, tex); G.uniform1i(P.u("uT"), 0); G.uniform1i(P.u("uW"), 1); G.uniform1f(P.u("uOff"), (-2 * off) / S.H); G.uniform4f(P.u("uB"), 0.149, 0, 0.702, 1);
      const place = (x, y, zz, yaw, pit, roll) => M4.mul(M4.move(x, y, zz), M4.mul(M4.ry(yaw), M4.mul(M4.rx(pit), M4.rz(roll))));
      // the same product already standing on the other sets, fanned out behind
      if (fan > 0.01) SETS.filter(([c]) => c !== s.set).slice(0, 5).map(([c], i) => { const u = i - 2, k = ease(clamp(fan * 1.8 - Math.abs(u) * 0.3)); return [c, u, k]; }).sort((a, b2) => Math.abs(b2[1]) - Math.abs(a[1])).forEach(([c, u, k]) => stack(vp, off, place(cx + (small ? 0 : W * 0.02) + u * size * (small ? 0.52 : 0.35) * k, cy + (small ? 0.62 : 0.4) * size * k * (1 - Math.abs(u) * 0.11) + Math.sin(t * 0.6 + u) * 4, -size * (0.62 + Math.abs(u) * 0.2), -u * 0.2 * k, 0.05, -u * 0.075 * k), { c: hex(c), open: 0.02, a: k * 0.96, size: size * 0.72 }));
      stack(vp, off, place(cx - end * W * 0.1, cy - fan * size * 0.12 + (1 - come) * -40, end * S.d * 0.25 - (1 - come) * 300, mix(m.x * 0.35, -0.86, open) + end * 0.9, mix(m.y * 0.18, -0.12, open), 0.05 * open), { c: col, open, a: clamp(come * 1.6) * (1 - end * 0.9), size: size * (1 - open * 0.16 - fan * 0.1), main: true }); G.bindVertexArray(null);
    } };
  });
  useEffect(() => { // drag the headphones around on the set
    const el = gl.current, s = st.current; let d = null; const dn = (e) => { const r = el.getBoundingClientRect(), z = s.hit?.size || 400; d = { x: e.clientX, y: e.clientY, a: s.x, b: s.y, z }; if (e.pointerType === "mouse") el.setPointerCapture(e.pointerId); void r; }, mv = (e) => { if (!d) return; s.x = clamp(d.a + (e.clientX - d.x) / d.z, -0.36, 0.36); if (e.pointerType === "mouse") s.y = clamp(d.b - (e.clientY - d.y) / d.z, -0.3, 0.3); }, up = () => { d = null; };
    el.addEventListener("pointerdown", dn); addEventListener("pointermove", mv, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up); return () => { el.removeEventListener("pointerdown", dn); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, []);
  const hot = (k) => ({ onPointerEnter: (e) => { if (e.pointerType === "mouse") st.current.hot = k; }, onPointerLeave: () => { st.current.hot = null; } });
  return (
    <section className="ly pn" ref={box} data-testid="layers"><div className="pn-in"><div className="hw ly-g">
      <div className="ly-l"><h2>One photo. <br />Any set.</h2>
        <ul className="ly-rows">{ROWS.map(([k, n]) => <li key={k} {...hot(k)} className={show[k] ? "" : "off"}><button type="button" aria-pressed={!!show[k]} aria-label={`${show[k] ? "Hide" : "Show"} ${n}`} onClick={() => setShow((s) => ({ ...s, [k]: s[k] ? 0 : 1 }))}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{show[k] ? <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></> : <path d="M3 10c2 3 5.5 5 9 5s7-2 9-5 M7 14l-1.6 2.6 M12 15v3 M17 14l1.6 2.6" />}</svg></button>
          <span>{n}</span>{k === "words" && <input value={words} maxLength={9} onFocus={(e) => e.target.select()} onChange={(e) => setWords(e.target.value)} aria-label="Words behind the product" data-testid="layers-words" />}{k === "set" && <span className="ly-sw">{SETS.map(([c, l]) => <button type="button" key={c} aria-label={l} aria-pressed={set === c} style={{ background: c }} onClick={() => setSet(c)} />)}</span>}</li>)}</ul>
        <div className="ly-b"><a href="/studio" className="btn-key">Shoot my product</a><button type="button" className="btn-line" onClick={() => setApart((a) => (a === 1 ? null : 1))} data-testid="layers-apart">{apart === 1 ? "Put together" : "Take apart"}</button></div></div>
      <div className="ly-gl" ref={gl} role="img" aria-label="Headphones on a coloured set. Drag them to move them." />
    </div></div></section>
  );
}
