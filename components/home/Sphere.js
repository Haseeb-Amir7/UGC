"use client";
import { useRef } from "react";
import { useScene, clamp } from "./World";
import { program, M4, rnd } from "@/components/fx/quads";
import { usePin } from "@/lib/ui/clock";

// Hundreds of shots pull into one photo, then open into a room of ads around you. All motion is
// worked out on the graphics chip from one number, the scroll.
const VS = `in vec2 q; in vec3 aA,aB,aC; in vec4 aR; in vec4 aS; in vec4 aL; in float aK; uniform mat4 uVP; uniform float uT, uTime, uOff; out vec2 vO, vB, vU; out float vM, vD; flat out float vR2, vK;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){ float sd=aS.w, k1=smoothstep(0.,1.,clamp((uT-sd*.45)/.55,0.,1.)), k2=smoothstep(0.,1.,clamp((uT-1.-sd*.45)/.55,0.,1.)), sp=uTime*.05; vec3 a=ry(sp)*aA, c=ry(-sp*.6)*aC, p=mix(mix(a,aB,k1),c,k2); p+=vec3(0.,(sd-.5)*1.4,1.6)*sin(k1*3.14159)*(1.-k2)+vec3(0.,0.,2.2)*sin(k2*3.14159);
 float yaw=mix(mix(aR.x+sp,0.,k1),aR.z-sp*.6,k2), pit=mix(mix(aR.y,0.,k1),aR.w,k2), s=mix(mix(aS.x,aS.y,k1),aS.z,k2); vec4 v=uVP*vec4(p+ry(yaw)*(rx(pit)*vec3(q*s,0.)),1.); vD=v.w; v.y+=uOff*v.w; gl_Position=v; vec2 u=vec2(q.x+.5,.5-q.y); float n=mod(aK,16.); vO=(vec2(mod(n,4.),floor(n/4.))+vec2(u.x,.22+u.y*.5634))/4.; vB=aL.xy+u*aL.zw; vM=k1*(1.-k2); vU=u; vR2=mix(.09,.015,vM); vK=aK; }`;
const FS = `in vec2 vO,vB,vU; in float vM,vD; flat in float vR2,vK; uniform sampler2D uA,uB; uniform float uFar,uIn; out vec4 o; void main(){ vec2 q=abs(vU-.5)-(.5-vR2); if(length(max(q,0.))>vR2) discard; vec3 c=mix(texture(uA,vO).rgb,texture(uB,vB).rgb,vM); c=mix(c,vec3(.043,.043,.039),smoothstep(uFar*.45,uFar,vD)*.9); o=vec4(c,1.)*uIn; }`;
export default function Sphere({ children }) {
  const box = useRef(null), a = useRef(null), b = useRef(null);
  usePin(box, ({ p }) => { if (a.current) a.current.style.opacity = Math.max(0, 1 - Math.abs(p - 0.36) / 0.15).toFixed(3); if (b.current) { const o = clamp((p - 0.74) / 0.14); b.current.style.opacity = o.toFixed(3); b.current.style.pointerEvents = o > 0.4 ? "auto" : ""; b.current.style.visibility = o < 0.01 ? "hidden" : ""; } });
  useScene(box, (S, A) => {
    const G = S.gl, P = program(G, VS, FS), small = S.small, cols = small ? 12 : 24, rows = small ? 18 : 14, N = cols * rows, cell = small ? 0.34 : 0.36, gw = cols * cell, gh = rows * cell, gold = Math.PI * (3 - Math.sqrt(5)), R = 8.5, st = 22, D = new Float32Array(N * st);
    // the photo is wide, so a tall screen shows the middle of it
    const ph = 1456 / 818, ar = gw / gh, uw = ar < ph ? ar / ph : 1, uh = ar < ph ? 1 : ph / ar;
    for (let i = 0; i < N; i++) { const r1 = rnd(i), r2 = rnd(i + 999), r3 = rnd(i + 4242), th = i * gold, rad = 2.2 + Math.sqrt(i / N) * (small ? 5 : 8.5), cx = i % cols, cy = Math.floor(i / cols), y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      D.set([Math.cos(th) * rad, (r1 - 0.5) * 1.6 + Math.sin(th) * rad * 0.22, Math.sin(th) * rad * 0.55 - 3.5, (cx + 0.5) * cell - gw / 2, gh / 2 - (cy + 0.5) * cell - 0.05, 0, x * R, y * R * 0.8, z * R, (r2 - 0.5) * 0.9, (r3 - 0.5) * 0.5, Math.atan2(-x, -z), Math.asin(y * 0.8), 0.5 + r1 * 0.45, cell * (small ? 1.004 : 0.985), small ? 1.05 : 1.25, (cx / cols) * 0.6 + r2 * 0.4, (1 - uw) / 2 + (cx / cols) * uw, (1 - uh) / 2 + (cy / rows) * uh, uw / cols, uh / rows, i], i * st); }
    const vao = G.createVertexArray(), pl = G.createBuffer(), ib = G.createBuffer(); G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, pl); G.bufferData(G.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), G.STATIC_DRAW); G.enableVertexAttribArray(P.a("q")); G.vertexAttribPointer(P.a("q"), 2, G.FLOAT, false, 0, 0); G.bindBuffer(G.ARRAY_BUFFER, ib); G.bufferData(G.ARRAY_BUFFER, D, G.STATIC_DRAW); let o = 0; for (const [n, z] of [["aA", 3], ["aB", 3], ["aC", 3], ["aR", 4], ["aS", 4], ["aL", 4], ["aK", 1]]) { const l = P.a(n); if (l >= 0) { G.enableVertexAttribArray(l); G.vertexAttribPointer(l, z, G.FLOAT, false, st * 4, o * 4); G.vertexAttribDivisor(l, 1); } o += z; } G.bindVertexArray(null);
    let big = null, T = 0; const img = new Image(); img.src = "/home/phones.webp"; img.decode().then(() => { if (!G.isContextLost()) big = S.texture(img); }).catch(() => {});
    return { frame({ p, off, vh, t, f, m }) {
      if (!A.A || !big) return; const pr = 0.04 + p * 0.94, want = pr < 0.33 ? pr / 0.33 : pr < 0.5 ? 1 : Math.min(2, 1 + (pr - 0.5) / 0.38); T += (want - T) * Math.min(1, 0.1 * f); const inn = clamp(T - 1), k = inn * inn * (3 - 2 * inn), asp = S.W / S.H, tan = Math.tan((20 * Math.PI) / 180), fit = Math.max(gw / (2 * tan * asp), gh / (2 * tan)) * 1.06, out = T < 1 ? 13 + (fit - 13) * Math.min(1, T) : fit, fov = ((40 + k * 22) * Math.PI) / 180, e = 1 - Math.min(1, T) * (1 - k);
      let vp = M4.mul(M4.persp(fov, asp, 0.05, 80), M4.move(-m.x * (1 - k) * 0.8, m.y * (1 - k) * 0.5, -(out * (1 - k) + 0.01))); vp = M4.mul(vp, M4.mul(M4.ry(m.x * 0.25 * e + k * m.x * 0.9), M4.rx(m.y * 0.12 * e + k * m.y * 0.4)));
      G.enable(G.DEPTH_TEST); G.useProgram(P.p); G.bindVertexArray(vao); G.activeTexture(G.TEXTURE1); G.bindTexture(G.TEXTURE_2D, big); G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, A.A); G.uniform1i(P.u("uA"), 0); G.uniform1i(P.u("uB"), 1); G.uniformMatrix4fv(P.u("uVP"), false, vp); G.uniform1f(P.u("uT"), T); G.uniform1f(P.u("uTime"), t); G.uniform1f(P.u("uOff"), (-2 * off) / S.H); G.uniform1f(P.u("uFar"), 18 + (1 - k) * 14); G.uniform1f(P.u("uIn"), clamp(1.25 - Math.abs(off) / vh)); G.drawArraysInstanced(G.TRIANGLE_STRIP, 0, 4, N); G.disable(G.DEPTH_TEST); G.bindVertexArray(null);
    } };
  });
  return <section className="sp1 pn" ref={box} data-testid="sphere"><div className="pn-in"><h2 className="sp1-a" ref={a}>One photo in.</h2><div className="sp1-b" ref={b}><h2>A whole campaign out.</h2>{children}</div></div></section>;
}
