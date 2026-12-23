"use client";
import { useEffect, useRef } from "react";
import { px, U } from "./media";
import { mountGL, loadImage, texFrom, COVER_GLSL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";

// Capabilities as a kinetic billboard: a wall of tiles that flips in a diagonal wave, each flip
// revealing the next capability's photo. Front faces show the current photo, back faces the next.
const CAPS = [
  { id: U.perfOrange, n: "I", t: "Product photography", d: "Studio sets, colour and still life, lit like a campaign." },
  { id: U.holdJar, n: "II", t: "UGC and models", d: "Creator-style shots with the same face in every frame." },
  { id: U.shoeBeige, n: "III", t: "Video ads", d: "Vertical ads with motion, captions and voice." },
  { id: U.budsCase, n: "IV", t: "Retouch and cleanup", d: "Logos, dates and stray text lifted off your own shots." },
];

const VERT = /* glsl */`
  attribute vec2 aCell; attribute float aDelay;
  uniform vec2 uGrid; uniform float uF; uniform float uTime; uniform vec2 uMouse;
  varying vec2 vUv; varying vec2 vBack; varying float vShade;
  void main(){
    float a = 3.14159 * smoothstep(0., 1., clamp(uF * 1.7 - aDelay * .7, 0., 1.));
    float c = cos(a), s = sin(a);
    vec3 p = position;
    p = vec3(p.x * c, p.y, -p.x * s);                       // flip around the tile's vertical axis
    p.z += s * .35;                                          // tiles lift toward you mid-flip
    // gentle breathing + a ripple that follows the cursor
    vec2 centre = (aCell + .5) / uGrid - .5;
    float m = exp(-dot(centre - uMouse, centre - uMouse) * 18.);
    p.z += sin(uTime * .8 + aDelay * 6.) * .015 + m * .18;
    vec2 cell = vec2(1.) / uGrid;
    vec3 at = vec3((aCell.x + .5) * cell.x * uGrid.x - uGrid.x * .5, (aCell.y + .5) * cell.y * uGrid.y - uGrid.y * .5, 0.);
    vUv = (aCell + uv) / uGrid; vBack = (aCell + vec2(1. - uv.x, uv.y)) / uGrid;
    vShade = 1. - .38 * s;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at * 1.0 + p, 1.);
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uA; uniform sampler2D uB; uniform float uSA; uniform float uIA; uniform float uIB;
  varying vec2 vUv; varying vec2 vBack; varying float vShade;
  ${COVER_GLSL}
  void main(){
    vec3 c = gl_FrontFacing ? texture2D(uA, coverUv(vUv, uSA, uIA)).rgb : texture2D(uB, coverUv(vBack, uSA, uIB)).rgb;
    gl_FragColor = vec4(c * vShade, 1.);
  }`;

export default function Billboard() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0);
  usePinProgress(box, (p) => {
    prog.current = p; const el = box.current; if (!el) return;
    el.style.setProperty("--p", p.toFixed(4));
    el.dataset.c = String(Math.min(3, Math.floor(p * 3 + 0.5)));
  });
  useEffect(() => {
    const el = stage.current; if (!el) return;
    let gl, alive = true;
    (async () => {
      gl = await mountGL(el, { fov: 30 });
      if (!gl || !alive) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl;
      const cols = gl.small ? 7 : 14, rows = gl.small ? 10 : 8, N = cols * rows;
      const gap = 0.035;
      const plane = new THREE.PlaneGeometry(1 - gap, 1 - gap);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = plane.index; geo.setAttribute("position", plane.getAttribute("position")); geo.setAttribute("uv", plane.getAttribute("uv"));
      const cell = new Float32Array(N * 2), delay = new Float32Array(N);
      for (let i = 0; i < N; i++) { const x = i % cols, y = Math.floor(i / cols); cell.set([x, y], i * 2); delay[i] = (x / cols) * 0.65 + (1 - y / rows) * 0.25 + Math.random() * 0.1; }
      geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cell, 2)); geo.setAttribute("aDelay", new THREE.InstancedBufferAttribute(delay, 1));
      geo.instanceCount = N;
      const tex = CAPS.map(() => new THREE.Texture()), asp = CAPS.map(() => 0.8);
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { uGrid: { value: new THREE.Vector2(cols, rows) }, uF: { value: 0 }, uTime: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) },
          uA: { value: tex[0] }, uB: { value: tex[1] }, uSA: { value: cols / rows }, uIA: { value: 0.8 }, uIB: { value: 0.8 } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      const group = new THREE.Group(); group.add(mesh); scene.add(group); gl.track(plane, geo, mat);
      CAPS.forEach((c, k) => loadImage(px(c.id, gl.small ? 1000 : 1800)).then((img) => { if (!img || !alive) return; tex[k].image = img; tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 4; tex[k].needsUpdate = true; asp[k] = img.naturalWidth / img.naturalHeight; gl.track(tex[k]); }));
      cam.position.set(0, 0, 10);
      gl.onResize = (w, h) => { const vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * 10, vw = vh * (w / h); group.scale.setScalar(Math.min((vh * 0.8) / rows, (vw * (gl.small ? 0.92 : 0.62)) / cols)); group.position.x = gl.small ? 0 : vw * 0.14; };
      gl.onResize(gl.size.w, gl.size.h);
      let sp = 0, mx = 9, my = 9, ex = 0, ey = 0;
      const onMove = (e) => { const r = el.getBoundingClientRect(); ex = (e.clientX - r.left) / r.width - 0.5; ey = (e.clientY - r.top) / r.height - 0.5;
        // cursor in board space for the ripple
        const s = group.scale.x, vh = 2 * Math.tan((cam.fov * Math.PI) / 360) * 10, vw = vh * (r.width / r.height);
        mx = ((ex * vw - group.position.x) / s) / cols; my = ((-ey * vh) / s) / rows; };
      window.addEventListener("pointermove", onMove, { passive: true }); gl.track({ dispose: () => window.removeEventListener("pointermove", onMove) });
      let tx = 0, ty = 0;
      gl.onFrame((t) => {
        // 4 photos, 3 flips; each flip happens in the middle third of its segment so photos hold
        sp += (Math.min(1, Math.max(0, prog.current)) * 3 - sp) * 0.07;
        const seg = Math.min(2, Math.floor(sp)), f = sp - seg, flip = Math.min(1, Math.max(0, (f - 0.2) / 0.6));
        const done = sp >= 3 - 1e-3;
        mat.uniforms.uA.value = tex[done ? 3 : seg]; mat.uniforms.uB.value = tex[done ? 3 : seg + 1];
        mat.uniforms.uIA.value = asp[done ? 3 : seg]; mat.uniforms.uIB.value = asp[done ? 3 : seg + 1];
        mat.uniforms.uF.value = done ? 0 : flip; mat.uniforms.uTime.value = t;
        mat.uniforms.uMouse.value.lerp(new THREE.Vector2(mx, my), 0.12);
        tx += (ey * 0.18 - tx) * 0.05; ty += (ex * 0.28 - ty) * 0.05;
        group.rotation.x = tx; group.rotation.y = -0.12 + ty;
      });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  return (
    <section className="bb" id="capabilities" ref={box} data-c="0" data-testid="billboard">
      <div className="bb-pin">
        <div className="bb-gl" ref={stage} aria-hidden="true" />
        <div className="bb-copy">
          <span className="ed-kicker">Capabilities</span>
          <div className="bb-list">
            {CAPS.map((c, i) => (
              <div className={`bb-item i${i}`} key={c.n}><span>{c.n}</span><h3>{c.t}</h3><p>{c.d}</p>{i === 3 && <a href="/cleanup">Open the watermark remover →</a>}</div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
