"use client";
import { useEffect, useRef } from "react";
import { createStage, program, M4, cover, clamp, mix, ease, seg, rnd } from "@/components/fx/quads";
import { onFrame } from "@/lib/ui/clock";
import { SHOTS } from "./footage";

// The edit side. Raw clips drift in from the left, tilted, grey and uneven, exactly as they come off a
// phone. One line stands in the room. Whatever crosses it comes out cut to size, graded and designed.
// The line follows the pointer, so the visitor does the editing. On scroll it sweeps the whole room and
// the finished clips are dealt into the timeline of the editor below.
const CLIPS = ["steps", "coat", "unbox", "colour", "shoes", "board", "serum"], N = CLIPS.length, CW = 432, CH = 768, WIDE = (36 * Math.PI) / 180, PACE = 0.36;
const VS = "in vec2 q; uniform mat4 uM; out vec2 v; void main(){ v=vec2(q.x+.5,.5-q.y); gl_Position=uM*vec4(q,0.,1.); }";
const FS = `in vec2 v; uniform sampler2D uW, uE; uniform float uC, uO, uB, uR, uL, uF, uT; uniform vec4 uU; uniform vec2 uS; out vec4 o;
void main(){ vec2 p=(v-.5)*uS; float s=smoothstep(-.6,.6,gl_FragCoord.x-uL), near=exp(-abs(gl_FragCoord.x-uL)/(uS.x*.05+6.)), r=uR*mix(.45,1.,s);
 vec2 k=abs(p)-(uS*.5-r); float d=length(max(k,0.))+min(max(k.x,k.y),0.)-r, aa=max(fwidth(d),1e-4), a=(1.-smoothstep(-aa,aa*.2,d))*uO; if(a<.004) discard;
 vec2 t=v; t.x+=near*(1.-s)*.006*sin(v.y*60.+uT*7.); t=mix(vec2(.5)+(t-.5)*1.,vec2(.5)+(t-.5)*.94,s); vec3 c=texture(uW,uU.xy+t*uU.zw).rgb; float l=dot(c,vec3(.3,.59,.11));
 vec3 raw=mix(vec3(l),c,.1)*.8+.06, fin=mix(vec3(l),c,1.14); fin=mix(fin,fin*fin*(3.-2.*fin),.4); c=mix(raw*uB,fin,s);
 vec4 e=texture(uE,vec2((uC+v.x)/7.,(v.y+step(s,.5))*.5)); float f=uF*mix(.8,1.,s); c=mix(c,e.rgb,e.a*f);
 c+=vec3(.86,1.,.42)*near*mix(.5,.22,s)*step(.01,uF); o=vec4(c*a,a); }`;
const pic = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => ok(null); i.src = u; });
export const load = () => (load.p ||= Promise.all([pic("/home/screen.webp"), pic("/home/edits.webp")]));

export default function Edge({ prog, slots, seen, pad, strip, line }) { // slots() -> [{ x, y, w, h, shot }] in the pinned screen
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, el = cv.parentElement, S = createStage(cv, { max: 1.6 }); if (!S) { el.dataset.fallback = "1"; return; } const G = S.gl, P = program(G, VS, FS), vao = G.createVertexArray(), vb = G.createBuffer(), small = S.small, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; let alive = true;
    G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, vb); G.bufferData(G.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), G.STATIC_DRAW); const loc = P.a("q"); G.enableVertexAttribArray(loc); G.vertexAttribPointer(loc, 2, G.FLOAT, false, 0, 0); G.bindVertexArray(null);
    const tex = [], vid = []; let edits = null, ready = false, born = 0, slotsNow = [], R = { x: 0, y: 0, w: 1, h: 1 }, turn = 0; const put = (i, src) => { G.activeTexture(G.TEXTURE0); if (!tex[i]) { tex[i] = S.texture(src, { mip: false }); return; } G.bindTexture(G.TEXTURE_2D, tex[i]); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, G.RGBA, G.UNSIGNED_BYTE, src); };
    load().then(async ([img, ed]) => {
      if (!img || !ed || !alive) return; for (let i = 0; i < N; i++) { const c = document.createElement("canvas"); c.width = CW; c.height = CH; c.getContext("2d").drawImage(img, (i % 4) * CW, Math.floor(i / 4) * CH, CW, CH, 0, 0, CW, CH); put(i, c); } edits = S.texture(ed); ready = true; cv.dataset.ready = "1";
      if (reduce) return; await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
      for (let i = 0; i < N; i++) { if (!alive) return; await new Promise((r) => { const v = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.src = `/home/s-${CLIPS[i]}.mp4`; v.onloadeddata = () => { vid[i] = v; r(); }; v.onerror = r; setTimeout(r, 12000); }); }
    });
    const mod = (i) => ((i % N) + N) % N; let pos = 0.35, push = 0, drag = null, sp = prog.current, mx = 0, my = 0, ex = 0, ey = 0, shown = true, hover = false;
    const fit = () => { S.size(el.clientWidth, el.clientHeight); slotsNow = slots() || []; const b = strip.current; if (b) R = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; }; fit(); let again = 0; const ro = new ResizeObserver(() => { clearTimeout(again); again = setTimeout(fit, 60); }); ro.observe(el); if (strip.current) ro.observe(strip.current); const refit = () => { slotsNow = slots() || []; }; addEventListener("resize", refit);
    const mv = (e) => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; hover = true; } if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; push = d / (R.h * 0.5); }, dn = (e) => { if (!e.button) drag = { x: e.clientX }; }, up = () => { drag = null; };
    const pd = pad.current; addEventListener("pointermove", mv, { passive: true }); pd?.addEventListener("pointerdown", dn); addEventListener("pointerup", up); addEventListener("pointercancel", up); const quiet = () => vid.forEach((v) => v?.pause());
    const off = onFrame((t, dt) => {
      if (!seen.current) { if (shown) { S.clear(); shown = false; quiet(); } return; } const f = dt / 16.7; sp += (prog.current - sp) * (reduce ? 1 : 1 - 0.84 ** f); if (sp > 0.997) { if (shown) { S.clear(); shown = false; quiet(); if (line.current) line.current.style.opacity = 0; } return; } if (!ready) return; shown = true; S.pace(dt); if (!slotsNow.length) slotsNow = slots() || [];
      const W = S.W, H = S.H, sec = dt / 1000, idle = 1 - ease(seg(sp, 0, 0.14)); born += dt; ex += (mx - ex) * 0.06 * f; ey += (my - ey) * 0.05 * f;
      // slows as a clip meets the line, moves on after it: the pulse of an edit
      if (!reduce) pos += (drag ? 0 : PACE * idle * (1 - 0.55 * Math.cos(2 * Math.PI * pos))) * sec + push; push *= drag ? 0 : 0.9 ** f;
      const come = reduce ? 1 : 1 - (1 - clamp((born - 250) / 1700)) ** 4, home = small ? 0.4 : 0.45, sweep = ease(seg(sp, 0.01, 0.2)), edge = mix(mix(W * 1.04, W * (home + (small ? 0 : ex * 0.3)), come), -W * 0.3, sweep), shift = (edge - W * home) * (1 - sweep), h = R.h * (small ? 0.94 : 0.95), w = h * 0.5625, gap = Math.max(10, h * 0.03), cyF = H / 2 - (R.y + h / 2), k0 = small ? 0 : (shift / W) * 1.3 * come, d = H / 2 / Math.tan(WIDE / 2);
      const view = M4.mul(M4.persp(WIDE, W / H, 5, d + 6000), M4.mul(M4.move(0, 0, -d), M4.mul(M4.rx(ey * 0.05 * idle), M4.ry(ex * 0.07 * idle)))), list = [], from = Math.floor(-pos - 9), to = Math.ceil(-pos + (W * 1.3) / (w + gap) + 4), c0 = Math.round(-pos + 1.6);
      for (let i = from; i <= to; i++) {
        const u = i + pos - k0, c = mod(-i), n = rnd(c + 3), m = rnd(c + 31), z = ease(clamp(u + 0.95)), past = Math.max(0, u), before = Math.min(0, u), wob = Math.sin(t * 0.5 + c * 2.1) * (1 - z), size = mix(0.54 + n * 0.14, 1, z);
        // spacing eases from loose to exact, and is continuous where a clip meets the line
        const x = edge - W / 2 + past * (w + gap) + before * w * 0.74 + (n - 0.5) * w * 0.3 * (1 - z), y = mix(cyF + (m - 0.5) * h * 0.42 + wob * 12, cyF, z), zz = mix(-160 - m * 360, 0, z), yaw = mix((n - 0.5) * 1.1 + 0.3, 0, z), roll = mix((m - 0.5) * 0.34 + wob * 0.03, 0, z);
        if (x < -W * 0.95 || x > W * 0.62 + w) { if (!(sp > 0.02 && Math.abs(i - c0) <= 3)) continue; }
        const near = Math.abs(i - c0) <= 3, base = { c, x, y, z: zz, yaw, roll, w: w * size, h: h * size, b: mix(0.72 + n * 0.28, 1, z), r: h * 0.032, op: 1, f: 1, uv: null }, ts = sp > 0.02 && near ? slotsNow.filter((s) => s.shot === CLIPS[c]) : [];
        if (sp <= 0.02) { list.push(base); continue; }
        if (!ts.length) { const k = ease(seg(sp, 0.12, 0.42)); if (k < 1) list.push({ ...base, z: zz - 700 * k, y: y - k * h * 0.1, op: 1 - k }); continue; }
        const order = (i - c0 + 3) / 6; ts.forEach((s, j) => { const k = ease(clamp((sp - 0.13 - order * 0.14 - (j / ts.length) * 0.08) / 0.56)), sw = Math.sin(k * Math.PI), tx = s.x + s.w / 2 - W / 2, ty = H / 2 - s.y - s.h / 2, ww = mix(base.w, s.w, k), hh = mix(base.h, s.h, k); if (j && k <= 0) return; list.push({ ...base, x: mix(x, tx, k), y: mix(y, ty, k) + sw * H * 0.06, z: mix(zz, 0, k) + sw * 90 + j * 0.4, yaw: yaw * (1 - k) + sw * 0.45 * (i % 2 ? 1 : -1), roll: roll * (1 - k), w: ww, h: hh, r: mix(base.r, 7, k), op: 1 - clamp((sp - 0.95) / 0.05), f: 1 - clamp(k * 3), uv: cover(0, 1, 1, ww / hh) }); });
      }
      // only the clips somebody can see play, and one new picture is sent to the chip per frame
      const front = new Set(list.filter((p) => sp < 0.6 && p.x + p.w / 2 > edge - W / 2 - w * 0.6 && Math.abs(p.x) < W / 2 + p.w / 2).map((p) => p.c)); vid.forEach((v, i) => { if (!v) return; if (front.has(i)) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); });
      for (let j = 0; j < N; j++) { const i = (turn + j) % N, v = vid[i]; if (!v || v.paused || v.currentTime === v.last || v.readyState < 2) continue; v.last = v.currentTime; try { put(i, v); } catch { /* next frame */ } turn = i + 1; break; }
      list.sort((p, q) => p.z - q.z || q.x - p.x); S.clear(); G.disable(G.DEPTH_TEST); G.useProgram(P.p); G.bindVertexArray(vao); G.uniform1i(P.u("uW"), 0); G.uniform1i(P.u("uE"), 1); G.activeTexture(G.TEXTURE1); G.bindTexture(G.TEXTURE_2D, edits); G.activeTexture(G.TEXTURE0); G.uniform1f(P.u("uL"), (edge / W) * G.drawingBufferWidth); G.uniform1f(P.u("uT"), t);
      for (const p of list) { const q = p.uv || [0, 0, 1, 1]; let m = M4.mul(M4.move(p.x, p.y, p.z), M4.ry(p.yaw)); if (p.roll) m = M4.mul(m, M4.rz(p.roll)); m = M4.mul(m, M4.scale(p.w, p.h, 1)); G.uniformMatrix4fv(P.u("uM"), false, M4.mul(view, m)); G.uniform4f(P.u("uU"), q[0], q[1], q[2], q[3]); G.uniform2f(P.u("uS"), p.w, p.h); G.bindTexture(G.TEXTURE_2D, tex[p.c]); G.uniform1f(P.u("uC"), p.c); G.uniform1f(P.u("uO"), p.op); G.uniform1f(P.u("uB"), p.b); G.uniform1f(P.u("uR"), p.r); G.uniform1f(P.u("uF"), p.f); G.drawArrays(G.TRIANGLE_STRIP, 0, 4); }
      G.bindVertexArray(null); if (line.current) { line.current.style.transform = `translate3d(${edge.toFixed(1)}px,0,0)`; line.current.style.opacity = clamp(come * 2) * (1 - ease(seg(sp, 0.1, 0.2))); }
    });
    return () => { alive = false; off(); quiet(); ro.disconnect(); clearTimeout(again); removeEventListener("resize", refit); removeEventListener("pointermove", mv); pd?.removeEventListener("pointerdown", dn); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); S.free(); };
  }, [prog, slots, seen, pad, strip, line]);
  return <canvas className="s1-gl" ref={ref} aria-hidden="true" />;
}
