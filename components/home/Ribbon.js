"use client";
import { useEffect, useRef, useState } from "react";
import { px, U, TUB } from "./media";
import { mountGL, PAPER, makeAtlas, ATLAS_GLSL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";

// Selected work on a Möbius ribbon: real shots chained along a loop with a half twist, slowly
// turning around the headline. Scroll drives the rotation and the tilt of the loop.
const SHOTS = [
  [U.budsCase, "Earbuds"], [U.serum, "Skincare"], [U.shoeBeige, "Sneakers"], [U.perfOrange, "Fragrance"],
  [U.watchRound, "Watch"], [U.sunGold, "Sunglasses"], [U.holdJar, "Skincare UGC"], [U.camera, "Camera"],
  [U.perfHand, "Fragrance in hand"], [U.phonesYellow, "Headphones"], [U.jar, "Skincare"], [U.shoeColor, "Sneakers"],
  [U.budsDark, "Earbuds"], [U.holdBottle, "Skincare in hand"], [TUB.hold, "Supplements on model"], [U.perfPink, "Fragrance"],
];

const VERT = /* glsl */`
  attribute float aTh; attribute float aCell;
  uniform float uR; uniform float uTwist; uniform float uTime;
  varying vec2 vUv; varying float vCell; varying float vDepth; varying float vFace;
  void main(){
    float th = aTh;
    vec3 radial = vec3(cos(th), 0., sin(th)), tangent = vec3(-sin(th), 0., cos(th)), up = vec3(0., 1., 0.);
    float tw = th * .5 * uTwist + sin(uTime * .3 + th * 2.) * .04;
    vec3 yAx = up * cos(tw) + radial * sin(tw);
    vec3 centre = radial * uR + up * sin(th * 2. + uTime * .4) * .12;
    vec3 p = centre + tangent * position.x + yAx * position.y;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vUv = uv; vCell = aCell; vDepth = -mv.z;
    vFace = dot(normalize(cross(tangent, yAx)), normalize(-mv.xyz));
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uAtlas; uniform vec3 uPaper; uniform float uNear; uniform float uFar;
  varying vec2 vUv; varying float vCell; varying float vDepth; varying float vFace;
  ${ATLAS_GLSL}
  void main(){
    vec2 uv = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y);
    vec2 q = abs(vUv - .5) - .44; if (length(max(q, 0.)) > .06) discard;
    vec3 c = texture2D(uAtlas, atlasUv(vCell, uv)).rgb;
    c *= .78 + .22 * abs(vFace);
    // hairline of light so dark photos keep their edge on black
    vec2 rq = min(vUv, 1. - vUv); c += .16 * smoothstep(.022, .0, min(rq.x, rq.y));
    c = mix(c, uPaper, smoothstep(uNear, uFar, vDepth) * .75);
    gl_FragColor = vec4(c, 1.);
  }`;

export default function Ribbon() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0);
  const [front, setFront] = useState(0);
  usePinProgress(box, (p) => { prog.current = p; box.current?.style.setProperty("--p", p.toFixed(4)); });
  useEffect(() => {
    const el = stage.current; if (!el) return;
    let gl, alive = true;
    (async () => {
      gl = await mountGL(el, { fov: 34 });
      if (!gl || !alive) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl;
      const N = gl.small ? 26 : 34, R = gl.small ? 3.1 : 4.4, tileW = (2 * Math.PI * R) / N * 0.94;
      const plane = new THREE.PlaneGeometry(tileW, tileW * 1.25, 1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = plane.index; geo.setAttribute("position", plane.getAttribute("position")); geo.setAttribute("uv", plane.getAttribute("uv"));
      const th = new Float32Array(N), cellA = new Float32Array(N);
      for (let i = 0; i < N; i++) { th[i] = (i / N) * Math.PI * 2; cellA[i] = i % SHOTS.length; }
      geo.setAttribute("aTh", new THREE.InstancedBufferAttribute(th, 1)); geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cellA, 1));
      geo.instanceCount = N;
      const atlas = makeAtlas(THREE, SHOTS.map(([id]) => px(id, gl.small ? 300 : 520)), gl.small ? 1024 : 2048);
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { uAtlas: { value: atlas }, uR: { value: R }, uTwist: { value: 1 }, uTime: { value: 0 }, uPaper: { value: new THREE.Vector3(...PAPER) }, uNear: { value: 9 }, uFar: { value: 20 } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      const group = new THREE.Group(); group.add(mesh); scene.add(group); gl.track(plane, geo, mat, atlas);
      cam.position.set(0, 0, gl.small ? 17 : 13);
      let sp = 0, ex = 0, ey = 0, mx = 0, my = 0, shown = -1;
      const onMove = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onMove, { passive: true }); gl.track({ dispose: () => window.removeEventListener("pointermove", onMove) });
      gl.onFrame((t) => {
        sp += (prog.current - sp) * 0.07; ex += (mx - ex) * 0.05; ey += (my - ey) * 0.05;
        const rot = t * 0.08 + sp * Math.PI * 1.6;
        group.rotation.set(0.42 - sp * 0.3 + ey * 0.2, rot + ex * 0.3, -0.12 + ex * 0.05);
        mat.uniforms.uTime.value = t;
        // which tile is nearest the viewer (front, lower part of the loop)
        group.updateMatrixWorld();
        let idx = 0, bz = -1e9; const v = new THREE.Vector3();
        for (let i = 0; i < N; i++) { v.set(Math.cos(th[i]) * R, 0, Math.sin(th[i]) * R).applyMatrix4(group.matrixWorld); if (v.z > bz) { bz = v.z; idx = i; } }
        const c = idx % SHOTS.length;
        if (c !== shown) { shown = c; setFront(c); }
      });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  return (
    <section className="rb" id="work" ref={box} data-testid="ribbon">
      <div className="rb-pin">
        <div className="rb-gl" ref={stage} aria-hidden="true" />
        <div className="rb-copy">
          <span className="ed-kicker">Selected work</span>
          <h2>A season of shoots.<br /><i>One photo each.</i></h2>
          <p className="rb-cap" aria-live="polite"><span>{String(front + 1).padStart(2, "0")}</span>{SHOTS[front][1]}</p>
        </div>
      </div>
    </section>
  );
}
