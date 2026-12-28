"use client";
import { useEffect, useRef } from "react";
import { createStage, program, M4, cover, clamp, mix, ease, seg } from "@/components/fx/quads";
import { onFrame } from "@/lib/ui/clock";
import { SHOTS } from "./footage";

// A folding screen as wide as the window, made of real clips joined at the hinges. On the beat one
// panel opens flat: its colour comes up, the clip plays and a caption lands on it, then the next.
// On scroll the same panels shrink and are dealt into the timeline of the editor below.
const CLIPS = ["steps", "coat", "unbox", "colour", "shoes", "board", "serum"], WORDS = ["We", "cut", "your", "clips", "to", "the", "beat"], N = CLIPS.length, CW = 432, CH = 768, BEAT = (60 / 122) * 4, FOLD = 0.98, WIDE = (42 * Math.PI) / 180;
const VS = "in vec2 q; uniform mat4 uM; uniform vec2 uZ; out vec2 v; out float z; void main(){ v=vec2(q.x+.5,.5-q.y); z=mix(uZ.x,uZ.y,v.x); gl_Position=uM*vec4(q,0.,1.); }";
const FS = `in vec2 v; in float z; uniform sampler2D uW; uniform int uK; uniform float uG, uO, uB, uR, uD; uniform vec4 uU; uniform vec2 uS; out vec4 o;
void main(){ if(uK==1){ vec4 t=texture(uW,v); float a=t.a*uO; o=vec4(t.rgb*a,a); return; }
 vec2 p=(v-.5)*uS, k=abs(p)-(uS*.5-uR); float d=length(max(k,0.))+min(max(k.x,k.y),0.)-uR, aa=max(fwidth(d),1e-4), a=(1.-smoothstep(-aa,aa*.2,d))*uO; if(a<.004) discard;
 vec3 c=texture(uW,uU.xy+v*uU.zw).rgb; float l=dot(c,vec3(.3,.59,.11)); vec3 raw=mix(vec3(l),c,.62)*.88+.035, fin=mix(vec3(l),c,1.12); fin=mix(fin,fin*fin*(3.-2.*fin),.35); c=mix(raw,fin,.35+.65*uG);
 c*=uB*mix(1.,.36+.74*smoothstep(-1.05,.55,z),uD); o=vec4(c*a,a); }`;
// Cinematic room behind the clips: a soft key light that follows the cursor, faint volumetric streaks,
// depth haze, a sparing lime rim low-left, film grain and a vignette. Drawn once a frame as a full-screen pass.
const BGVS = "void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }";
const BGFS = `uniform vec2 uRes, uMouse; uniform float uT, uCome, uFade; out vec4 o;
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 p=uv-.5; p.x*=uRes.x/uRes.y;
 vec2 key=vec2(.30+uMouse.x*.26+sin(uT*.15)*.03, .60+uMouse.y*.16+cos(uT*.11)*.02);
 float kd=length(p-key); vec3 light=vec3(.20,.20,.185)*exp(-kd*kd*2.4);
 vec2 dir=normalize(p-key+1e-4); float ray=0.; for(int i=1;i<=5;i++){ vec2 sp=p-dir*float(i)*.11; ray+=exp(-dot(sp-key,sp-key)*3.2); }
 light+=vec3(.12,.12,.11)*ray*.05;
 light+=vec3(.42,.52,.08)*exp(-length(p-vec2(-.62,-.46))*3.3)*.10;
 light+=max(0.,h21(uv*uRes*.5+fract(uT)*vec2(91.7,73.3))-.5)*.03;
 light*=.4+.6*uCome;
 float vig=smoothstep(.52,1.16,length(p*vec2(.92,1.06)))*.5;
 float f=uFade; o=vec4(max(light,0.)*f, vig*f); }`;
export const load = () => (load.p ||= new Promise((ok) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => ok(null); i.src = "/home/screen.webp"; }));

export default function Screen({ prog, slots, seen, pad }) { // slots() -> [{ x, y, w, h, shot }] in the pinned screen
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, el = cv.parentElement, S = createStage(cv, { max: 1.6 }); if (!S) { el.dataset.fallback = "1"; return; } const G = S.gl, P = program(G, VS, FS), BG = program(G, BGVS, BGFS), bgvao = G.createVertexArray(), vao = G.createVertexArray(), vb = G.createBuffer(), small = S.small, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; let alive = true;
    G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, vb); G.bufferData(G.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), G.STATIC_DRAW); const loc = P.a("q"); G.enableVertexAttribArray(loc); G.vertexAttribPointer(loc, 2, G.FLOAT, false, 0, 0); G.bindVertexArray(null);
    const tex = [], put = (i, src) => { G.activeTexture(G.TEXTURE0); if (!tex[i]) { tex[i] = S.texture(src, { mip: false }); return; } G.bindTexture(G.TEXTURE_2D, tex[i]); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, G.RGBA, G.UNSIGNED_BYTE, src); }, first = [], words = [], vid = [], fresh = []; let ready = false, born = 0, slotsNow = [];
    load().then(async (img) => {
      if (!img || !alive) return; for (let i = 0; i < N; i++) { const c = document.createElement("canvas"); c.width = CW; c.height = CH; c.getContext("2d").drawImage(img, (i % 4) * CW, Math.floor(i / 4) * CH, CW, CH, 0, 0, CW, CH); first.push(c); put(i, c); } ready = true; cv.dataset.ready = "1";
      await Promise.race([document.fonts?.load('800 100px "Host Grotesk"').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]); if (!alive) return;
      for (const w of WORDS) { const c = document.createElement("canvas"); c.width = 768; c.height = 320; const g = c.getContext("2d"); g.font = '800 250px "Host Grotesk", Arial'; if ("letterSpacing" in g) g.letterSpacing = "-8px"; const f = Math.min(250, (250 * 690) / g.measureText(w).width); g.font = `800 ${f}px "Host Grotesk", Arial`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 34; g.shadowOffsetY = 6; g.fillStyle = "#fcfbf7"; g.fillText(w, 384, 160); words.push(S.texture(c)); }
      if (reduce) return; await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
      for (const i of [1, 2, 3, 4, 5, 6, 0]) { if (!alive) return; await new Promise((r) => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = `/home/s-${CLIPS[i]}.mp4`; v.onloadeddata = () => { v.playbackRate = Math.min(1, v.duration / (BEAT * 0.95)); vid[i] = v; r(); }; v.onerror = r; setTimeout(r, 12000); }); }
    });
    const mod = (i) => ((i % N) + N) % N; let pos = 0, goal = 0, wait = 0, live = null, drag = null, sp = prog.current, mx = 0, my = 0, ex = 0, ey = 0, shown = true, box = null;
    const open = (n) => { goal = n; wait = 0; const i = mod(n), v = vid[i], a = mod(n + 3), b = mod(n - 3); live?.pause(); live = null; if (fresh[a]) { fresh[a] = 0; put(a, first[a]); } if (fresh[b]) { fresh[b] = 0; put(b, first[b]); } if (v) { try { v.currentTime = 0; } catch { /* starts where it is */ } live = v; v.idx = i; v.last = -1; v.play().catch(() => {}); } };
    const fit = () => { S.size(el.clientWidth, el.clientHeight); slotsNow = slots() || []; }; fit(); let again = 0; const ro = new ResizeObserver(() => { clearTimeout(again); again = setTimeout(fit, 60); }); ro.observe(el); const refit = () => { slotsNow = slots() || []; }; addEventListener("resize", refit);
    const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (!drag) return; drag.d = e.clientX - drag.x; if (box) goal = drag.g - drag.d / (box.w * 0.8); }, dn = (e) => { if (e.button) return; drag = { x: e.clientX, g: goal, d: 0 }; }, up = () => { if (!drag) return; const d = drag; drag = null; if (Math.abs(d.d) > 8) open(Math.abs(d.d) > 40 && Math.round(goal) === d.g ? d.g - Math.sign(d.d) : Math.round(goal)); else if (box) { const x = d.x - S.W / 2; const hit = box.list.find((b) => x >= b.a && x <= b.b); if (hit) open(hit.i); } };
    const pd = pad.current; addEventListener("pointermove", mv, { passive: true }); pd?.addEventListener("pointerdown", dn); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    const off = onFrame((t, dt) => {
      if (!seen.current) { if (shown) { S.clear(); shown = false; live?.pause(); } return; } const f = dt / 16.7; sp += (prog.current - sp) * (reduce ? 1 : 1 - 0.84 ** f); if (sp > 0.997) { if (shown) { S.clear(); shown = false; live?.pause(); } return; } if (!ready) return; shown = true; S.pace(dt); if (!slotsNow.length) slotsNow = slots() || [];
      const W = S.W, H = S.H, idle = sp < 0.03; born += dt; ex += (mx - ex) * 0.05 * f; ey += (my - ey) * 0.05 * f; if (idle && !drag && !reduce) { wait += dt / 1000; if (wait > BEAT) open(Math.round(goal) + 1); else if (live?.paused && !live.ended) live.play().catch(() => {}); } else if (!idle && !drag && goal % 1) goal = Math.round(goal);
      if (live && live.currentTime !== live.last && live.readyState > 1) { live.last = live.currentTime; try { put(live.idx, live); fresh[live.idx] = 1; } catch { /* next frame */ } } pos += (goal - pos) * (1 - 0.865 ** f);
      const h = small ? H * 0.64 : H * 1.0, w = h * 0.5625, cx = small ? 0 : W * 0.16, cy = small ? H * 0.135 : H * -0.005, come = 1 - (1 - clamp(born / 1500)) ** 4, away = ease(seg(sp, 0.02, 0.3)), k0 = Math.floor(pos), far = Math.ceil(W / (w * 0.5)) + 3, from = k0 - far, to = k0 + far, X = [0], Z = [0], O = [], A = [];
      for (let i = from; i <= to; i++) { const op = ease(clamp(1 - Math.abs(i - pos))), a = (i % 2 ? 1 : -1) * mix(mix(1.5, FOLD, come), 0.04, op * come), n = X.length - 1; O.push(op); A.push(a); X.push(X[n] + w * Math.cos(a)); Z.push(Z[n] + w * Math.sin(a)); }
      // the chain is held at the middle of the open panel, averaged over one panel so it never jerks
      let ax = 0, az = 0; for (let j = 0; j <= 8; j++) { const u = pos + j / 8 - from, n = Math.min(X.length - 2, Math.floor(u)), r = u - n; ax += mix(X[n], X[n + 1], r) / 9; az += mix(Z[n], Z[n + 1], r) / 9; }
      const d = H / 2 / Math.tan(WIDE / 2), view = M4.mul(M4.persp(WIDE, W / H, 5, d + 6000), M4.mul(M4.move(0, 0, -d), M4.mul(M4.rx((ey * 0.06 + 0.035) * (1 - away)), M4.ry((ex * 0.12 - 0.13) * (1 - away))))), span = w * Math.sin(FOLD) * 0.5, list = [], c0 = Math.round(goal), hits = [];
      for (let i = from; i <= to; i++) {
        const n = i - from, c = mod(i), a = A[n], op = O[n], x = (X[n] + X[n + 1]) / 2 - ax + cx, z = (Z[n] + Z[n + 1]) / 2 - az + op * 46, near = Math.abs(i - c0) <= 3, j = SHOTS.findIndex((s) => s.id === CLIPS[c]); if (Math.abs(x) > W * 1.1 + w && !(sp > 0.05 && near)) continue; const side = a > 0 ? 1 : 0.6, light = mix(side, 1.04, op), pr = d / (d - z), hw = (Math.cos(a) * w * pr) / 2; hits.push({ i, a: x * pr - hw, b: x * pr + hw });
        const base = { c, x, y: cy, z, yaw: -a, w, h, z0: (Z[n] - az) / span, z1: (Z[n + 1] - az) / span, light, g: op, op: 1, r: 0, uv: null, i, deep: 1 };
        if (sp < 0.04) { list.push(base); if (op > 0.02 && words[c] && !reduce) list.push({ ...base, word: c, o: op }); continue; }
        const ts = near && j >= 0 ? slotsNow.filter((s) => s.shot === CLIPS[c]) : []; const order = (i - c0 + 3) / 6;
        if (!ts.length) { const k = ease(seg(sp, 0.04, 0.4)); if (k < 1) list.push({ ...base, x: x + Math.sign(i - c0 || 1) * W * 0.5 * k, z: z - 500 * k, op: 1 - k, light: light * (1 - k * 0.6) }); if (op > 0.02 && k < 0.2 && words[c]) list.push({ ...base, word: c, o: op * (1 - k * 5) }); continue; }
        ts.forEach((s, m) => { const k = ease(clamp((sp - 0.05 - order * 0.16 - (m / ts.length) * 0.1) / 0.58)), sw = Math.sin(k * Math.PI), tx = s.x + s.w / 2 - W / 2, ty = H / 2 - s.y - s.h / 2, ww = mix(w, s.w, k), hh = mix(h, s.h, k); if (m && k <= 0) return; list.push({ ...base, x: mix(x, tx, k), y: mix(cy, ty, k) + sw * H * 0.07, z: mix(z, 0, k) + sw * 90 + m * 0.4, yaw: -a * (1 - k) + sw * 0.5 * (i % 2 ? 1 : -1), w: ww, h: hh, light: mix(light, 1, k), g: mix(op, 0, k), r: 7 * k, op: 1 - clamp((sp - 0.95) / 0.05), uv: cover(0, 1, 1, ww / hh), deep: 1 - k, late: k }); });
        const wo = op * (1 - seg(sp, 0.03, 0.12)); if (wo > 0.02 && words[c]) list.push({ ...base, word: c, o: wo });
      }
      box = { w, list: hits }; list.sort((p, q) => (p.word != null) - (q.word != null) || p.z - q.z); S.clear(); G.disable(G.DEPTH_TEST);
      G.useProgram(P.p); G.bindVertexArray(vao); G.activeTexture(G.TEXTURE0); G.uniform1i(P.u("uW"), 0);
      for (const p of list) { const isW = p.word != null, pw = isW ? p.w * (small ? 1 : 0.98) : p.w, ph = isW ? (pw * 320) / 768 : p.h, zoom = 1 + 0.05 * p.g + (isW ? 0.35 * (1 - ease(clamp(p.o * 1.25))) : 0); let m = M4.mul(M4.move(p.x, p.y, p.z), M4.ry(p.yaw)); if (isW) m = M4.mul(m, M4.move(0, -p.h * (small ? 0.12 : 0.13), 64)); m = M4.mul(m, M4.scale(isW ? pw * zoom : pw, isW ? ph * zoom : ph, 1)); G.uniformMatrix4fv(P.u("uM"), false, M4.mul(view, m)); G.uniform1i(P.u("uK"), isW ? 1 : 0); G.uniform2f(P.u("uZ"), p.z0, p.z1);
        if (isW) { G.bindTexture(G.TEXTURE_2D, words[p.word]); G.uniform1f(P.u("uO"), clamp(p.o * 1.5 - 0.4) * come); } else { const q = p.uv || [0, 0, 1, 1], s = 1 / (1 + 0.05 * p.g); G.uniform4f(P.u("uU"), q[0] + (q[2] * (1 - s)) / 2, q[1] + (q[3] * (1 - s)) / 2, q[2] * s, q[3] * s); G.uniform2f(P.u("uS"), p.w, p.h); G.bindTexture(G.TEXTURE_2D, tex[p.c]); G.uniform1f(P.u("uG"), p.g); G.uniform1f(P.u("uO"), p.op * clamp(come * 2)); G.uniform1f(P.u("uB"), p.light); G.uniform1f(P.u("uR"), p.r); G.uniform1f(P.u("uD"), p.deep); } G.drawArrays(G.TRIANGLE_STRIP, 0, 4); }
      const bgF = 1 - ease(seg(sp, 0, 0.16)); if (bgF > 0.003) { G.useProgram(BG.p); G.bindVertexArray(bgvao); G.uniform2f(BG.u("uRes"), G.drawingBufferWidth, G.drawingBufferHeight); G.uniform2f(BG.u("uMouse"), ex, ey); G.uniform1f(BG.u("uT"), born / 1000); G.uniform1f(BG.u("uCome"), clamp(come * 1.3)); G.uniform1f(BG.u("uFade"), bgF); G.drawArrays(G.TRIANGLES, 0, 3); }
      G.bindVertexArray(null);
    });
    return () => { alive = false; off(); live?.pause(); ro.disconnect(); clearTimeout(again); removeEventListener("resize", refit); removeEventListener("pointermove", mv); pd?.removeEventListener("pointerdown", dn); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); S.free(); };
  }, [prog, slots, seen, pad]);
  return <canvas className="s1-gl" ref={ref} aria-hidden="true" />;
}
