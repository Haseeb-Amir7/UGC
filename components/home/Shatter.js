"use client";
import { useEffect, useRef } from "react";
import { px, U } from "./media";
import { mountGL, loadImage, texFrom, COVER_GLSL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";

// How it works: a product photo cracks into glass shards that drift apart through depth,
// spin, and land again as the finished ad. One mesh, all motion in the vertex shader.
const VERT = /* glsl */`
  attribute vec3 aC; attribute vec3 aR; attribute vec3 aAx;
  uniform float uK; uniform float uTime;
  varying vec2 vUv; varying float vSwap; varying float vLit;
  mat3 rot(vec3 a, float t){ a = normalize(a); float s = sin(t), c = cos(t), o = 1. - c;
    return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s,  o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s,  o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
  void main(){
    float d = length(aC.xy) * .18 + aR.x * .25;            // centre breaks first
    float k = clamp((uK - d * .35) / .74, 0., 1.);
    float e = sin(k * 3.14159);                              // apart, then back together
    e = e * e * (3. - 2. * e);
    vec3 local = position - aC;
    vec3 p = rot(aAx, k * 6.28318 + e * aR.z * .6) * local;
    vec3 off = vec3(aC.xy * (.55 + aR.y * .6), 0.) + vec3((aR.xy - .5) * 1.6, (aR.z - .3) * 7.5);
    off.y += sin(uTime * .7 + aR.x * 9.) * .08 * e;
    p += aC + off * e;
    vUv = uv; vSwap = smoothstep(.42, .58, k + (aR.y - .5) * .12);
    vLit = .82 + .18 * (1. - e) + .18 * e * aR.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uA; uniform sampler2D uB; uniform float uSA; uniform float uIA; uniform float uIB; uniform float uE;
  varying vec2 vUv; varying float vSwap; varying float vLit;
  ${COVER_GLSL}
  void main(){
    vec3 a = texture2D(uA, coverUv(vUv, uSA, uIA)).rgb, b = texture2D(uB, coverUv(vUv, uSA, uIB)).rgb;
    vec3 c = mix(a, b, vSwap) * vLit;
    gl_FragColor = vec4(c, 1.);
  }`;

function shards(cols, rows, W, H) {
  // jittered grid split into triangles: each triangle is one shard
  const pts = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
    const edge = x === 0 || y === 0 || x === cols || y === rows;
    const jx = edge && (x === 0 || x === cols) ? 0 : (Math.random() - 0.5) * 0.7, jy = edge && (y === 0 || y === rows) ? 0 : (Math.random() - 0.5) * 0.7;
    pts.push([(x + jx) / cols, (y + jy) / rows]);
  }
  const at = (x, y) => pts[y * (cols + 1) + x], tris = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x, y + 1), d = at(x + 1, y + 1);
    if (Math.random() < 0.5) tris.push([a, b, d], [a, d, c]); else tris.push([a, b, c], [b, d, c]);
  }
  const n = tris.length * 3, P = new Float32Array(n * 3), UV = new Float32Array(n * 2), C = new Float32Array(n * 3), R = new Float32Array(n * 3), AX = new Float32Array(n * 3);
  tris.forEach((t, i) => {
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
    const r = [Math.random(), Math.random(), Math.random()], ax = [Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 0.4];
    t.forEach((v, j) => {
      const k = i * 3 + j;
      P.set([(v[0] - 0.5) * W, (v[1] - 0.5) * H, 0], k * 3); UV.set([v[0], v[1]], k * 2);
      C.set([(cx - 0.5) * W, (cy - 0.5) * H, 0], k * 3); R.set(r, k * 3); AX.set(ax, k * 3);
    });
  });
  return { P, UV, C, R, AX };
}

const LINES = ["Your product photo.", "We take it apart.", "And rebuild it as the ad."];

export default function Shatter() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0);
  usePinProgress(box, (p) => { prog.current = p; const el = box.current; if (!el) return; el.style.setProperty("--p", p.toFixed(4)); el.dataset.s = String(p < 0.25 ? 0 : p < 0.62 ? 1 : 2); });
  useEffect(() => {
    const el = stage.current; if (!el) return;
    let gl, alive = true;
    (async () => {
      gl = await mountGL(el, { fov: 32 });
      if (!gl || !alive) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl;
      const W = 3.2, H = 4;
      const s = shards(gl.small ? 10 : 16, gl.small ? 13 : 20, W, H);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(s.P, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(s.UV, 2));
      geo.setAttribute("aC", new THREE.BufferAttribute(s.C, 3)); geo.setAttribute("aR", new THREE.BufferAttribute(s.R, 3)); geo.setAttribute("aAx", new THREE.BufferAttribute(s.AX, 3));
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uA: { value: new THREE.Texture() }, uB: { value: new THREE.Texture() }, uSA: { value: W / H }, uIA: { value: 0.8 }, uIB: { value: 0.8 }, uE: { value: 0 } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh); gl.track(geo, mat);
      [[U.serum, "uA", "uIA"], [U.serumHand, "uB", "uIB"]].forEach(([id, t, a]) => loadImage(px(id, gl.small ? 900 : 1400)).then((img) => {
        if (!img || !alive) return; const tx = texFrom(THREE, img); mat.uniforms[t].value = tx; mat.uniforms[a].value = img.naturalWidth / img.naturalHeight; gl.track(tx);
      }));
      cam.position.set(0, 0, 9);
      gl.onResize = (w, h) => { const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * 9, vw = vh * (w / h); mesh.scale.setScalar(Math.min((vh * 0.78) / H, (vw * 0.8) / W)); mesh.position.x = w > 900 ? vw * 0.16 : 0; mesh.position.y = w > 900 ? 0 : vh * 0.08; };
      gl.onResize(gl.size.w, gl.size.h);
      let k = 0, mx = 0, my = 0, ex = 0, ey = 0;
      const onMove = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onMove, { passive: true }); gl.track({ dispose: () => window.removeEventListener("pointermove", onMove) });
      gl.onFrame((t) => {
        const p = prog.current;
        // whole photo (0-.12), break + drift (.12-.55), reassemble as the ad (.55-.88), hold
        const target = p < 0.12 ? 0 : p > 0.88 ? 1 : (p - 0.12) / 0.76;
        k += (target - k) * 0.07;
        mat.uniforms.uK.value = k; mat.uniforms.uTime.value = t;
        ex += (mx - ex) * 0.05; ey += (my - ey) * 0.05;
        const e = Math.sin(k * Math.PI);
        mesh.rotation.y = ex * (0.25 + e * 0.5) + e * 0.35; mesh.rotation.x = ey * (0.15 + e * 0.3) - e * 0.12;
      });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  return (
    <section className="sh" id="how" ref={box} data-s="0" data-testid="shatter">
      <div className="sh-pin">
        <div className="sh-gl" ref={stage} aria-hidden="true" />
        <div className="sh-copy">
          <span className="ed-kicker">How it works</span>
          <div className="sh-lines">{LINES.map((l, i) => <h2 key={l} className={`sh-line l${i}`}><span>0{i + 1}</span>{l}</h2>)}</div>
        </div>
      </div>
    </section>
  );
}
