"use client";
import { useEffect, useRef } from "react";
import { px, U, TUB } from "./media";
import { mountGL, PAPER, makeAtlas, ATLAS_GLSL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";

// Every format, every feed: a carpet of real ads stretching to the horizon. The camera glides low
// over it, slow swells roll through, and scrolling lifts the camera into an overhead view.
const SHOTS = [U.budsCase, U.serum, U.shoeBeige, U.perfOrange, U.watchRound, U.sunGold, U.holdJar, U.camera,
  U.perfHand, U.phonesYellow, U.jar, U.shoeColor, U.budsDark, U.holdBottle, TUB.hold, U.perfPink];

const VERT = /* glsl */`
  attribute vec2 aGrid; attribute float aCell; attribute float aR;
  uniform float uTime; uniform float uTravel; uniform vec2 uSize; uniform float uAmp; uniform vec2 uMouse;
  varying vec2 vUv; varying float vCell; varying float vDepth; varying float vLift;
  void main(){
    // wrap rows so the carpet never ends while the camera travels
    float z = mod(aGrid.y * 1.18 - uTravel, uSize.y) - uSize.y * .75;
    float x = (aGrid.x - uSize.x * .5) * 1.18;
    float h = sin(x * .35 + uTime * .7) * .35 + sin(z * .28 - uTime * .9 + x * .1) * .45 + sin((x + z) * .6 + uTime * 1.3) * .12;
    h *= uAmp;
    vec2 d = vec2(x, z) - uMouse; float m = exp(-dot(d, d) * .05);
    h += m * 1.1;
    // tiles tilt with the slope of the swell
    float sx = cos(x * .35 + uTime * .7) * .35 * .35 * uAmp, sz = cos(z * .28 - uTime * .9 + x * .1) * .45 * .28 * uAmp;
    vec3 p = vec3(position.x, 0., -position.y);
    p.y += p.x * sx + (-p.z) * sz;
    vec3 world = vec3(x, h, z) + p;
    vec4 mv = modelViewMatrix * vec4(world, 1.);
    vUv = uv; vCell = aCell; vDepth = -mv.z; vLift = clamp(h * .5 + .5, 0., 1.);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uAtlas; uniform vec3 uPaper; uniform float uFar;
  varying vec2 vUv; varying float vCell; varying float vDepth; varying float vLift;
  ${ATLAS_GLSL}
  void main(){
    vec2 q = abs(vUv - .5) - .42; if (length(max(q, 0.)) > .08) discard;
    vec3 c = texture2D(uAtlas, atlasUv(vCell, vUv)).rgb * (.8 + .25 * vLift);
    // hairline of light so dark photos keep their edge on black
    vec2 rq = min(vUv, 1. - vUv); c += .16 * smoothstep(.022, .0, min(rq.x, rq.y));
    c = mix(c, uPaper, smoothstep(uFar * .35, uFar, vDepth));
    gl_FragColor = vec4(c, 1.);
  }`;

export default function Carpet() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0);
  usePinProgress(box, (p) => { prog.current = p; box.current?.style.setProperty("--p", p.toFixed(4)); });
  useEffect(() => {
    const el = stage.current; if (!el) return;
    let gl, alive = true;
    (async () => {
      gl = await mountGL(el, { fov: 45 });
      if (!gl || !alive) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl;
      const cols = gl.small ? 22 : 40, rows = gl.small ? 26 : 36, N = cols * rows;
      const plane = new THREE.PlaneGeometry(1, 1.25);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = plane.index; geo.setAttribute("position", plane.getAttribute("position")); geo.setAttribute("uv", plane.getAttribute("uv"));
      const grid = new Float32Array(N * 2), cell = new Float32Array(N), r = new Float32Array(N);
      for (let i = 0; i < N; i++) { grid.set([i % cols, Math.floor(i / cols)], i * 2); cell[i] = (i * 7 + Math.floor(i / cols) * 3) % SHOTS.length; r[i] = Math.random(); }
      geo.setAttribute("aGrid", new THREE.InstancedBufferAttribute(grid, 2)); geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cell, 1)); geo.setAttribute("aR", new THREE.InstancedBufferAttribute(r, 1));
      geo.instanceCount = N;
      const atlas = makeAtlas(THREE, SHOTS.map((id) => px(id, gl.small ? 300 : 480)), gl.small ? 1024 : 2048);
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { uAtlas: { value: atlas }, uTime: { value: 0 }, uTravel: { value: 0 }, uSize: { value: new THREE.Vector2(cols, rows * 1.18) }, uAmp: { value: 1 },
          uPaper: { value: new THREE.Vector3(...PAPER) }, uFar: { value: 34 }, uMouse: { value: new THREE.Vector2(0, -999) } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh); gl.track(plane, geo, mat, atlas);
      let sp = 0, mx = 0, my = 0, ex = 0;
      const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
      const onMove = (e) => { const rr = el.getBoundingClientRect(); mx = ((e.clientX - rr.left) / rr.width) * 2 - 1; my = -((e.clientY - rr.top) / rr.height) * 2 + 1; };
      window.addEventListener("pointermove", onMove, { passive: true }); gl.track({ dispose: () => window.removeEventListener("pointermove", onMove) });
      gl.onFrame((t) => {
        sp += (prog.current - sp) * 0.06; ex += (mx - ex) * 0.04;
        // low glide at first, rising to an overhead view as you scroll
        const h = 2.2 + sp * 9, back = 9 - sp * 5;
        cam.position.set(ex * 1.5, h, back);
        cam.lookAt(ex * 0.8, 0, back - 9 - sp * 2);
        mat.uniforms.uTime.value = t;
        mat.uniforms.uTravel.value = t * 0.9 + sp * 24;
        mat.uniforms.uAmp.value = 1 - sp * 0.45;
        ray.setFromCamera(new THREE.Vector2(mx, my), cam);
        if (ray.ray.intersectPlane(floor, hit)) mat.uniforms.uMouse.value.lerp(new THREE.Vector2(hit.x, hit.z), 0.12);
      });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  return (
    <section className="cp2" id="formats" ref={box} data-testid="carpet">
      <div className="cp2-pin">
        <div className="cp2-gl" ref={stage} aria-hidden="true" />
        <div className="cp2-copy">
          <span className="ed-kicker">Every format</span>
          <h2>As many ads<br /><i>as your feed can take.</i></h2>
          <p>9:16 for Reels and TikTok, 4:5 for the feed, 1:1 for your shop. Made in minutes, not weeks.</p>
        </div>
      </div>
    </section>
  );
}
