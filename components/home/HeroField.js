"use client";
import { useEffect, useRef } from "react";
import { px, U, TUB } from "./media";

// Hero centrepiece. Hundreds of real product shots orbit in a slow galaxy; scrolling pulls every one
// of them into a single photomosaic of ONE product photo, then bursts them out into a sphere of ads
// that surrounds the camera. "One photo. Every ad." made literal. One instanced draw call, all motion
// computed in the vertex shader from a single scroll uniform, so it stays smooth.
const SHOTS = [U.budsCase, U.serum, U.shoeBeige, U.perfOrange, U.watchRound, U.sunGold, U.holdJar, U.camera,
  U.perfHand, U.phonesClay, U.jar, U.shoeColor, U.budsDark, U.holdBottle, TUB.hold, U.perfPink];
const HERO = U.phonesYellow;

const VERT = /* glsl */`
  attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;
  attribute vec2 aRA; attribute vec2 aRC; attribute vec3 aS; attribute float aCell; attribute vec4 aSlice; attribute float aSeed;
  uniform float uT; uniform float uTime;
  varying vec2 vOwn; varying vec2 vBig; varying float vMix; varying vec2 vUv; varying float vDepth; varying float vRound;
  mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  void main(){
    float k1 = smoothstep(0., 1., clamp((uT - aSeed * .45) / .55, 0., 1.));
    float k2 = smoothstep(0., 1., clamp((uT - 1. - aSeed * .45) / .55, 0., 1.));
    float spin = uTime * .05;
    vec3 a = rotY(spin) * aA;
    vec3 c = rotY(-spin * .6) * aC;
    vec3 p = mix(mix(a, aB, k1), c, k2);
    // a little flourish while flying: arc toward the camera
    p += vec3(0., (aSeed - .5) * 1.4, 1.6) * sin(k1 * 3.14159) * (1. - k2) + vec3(0., 0., 2.2) * sin(k2 * 3.14159);
    float yaw = mix(mix(aRA.x + spin, 0., k1), aRC.x - spin * .6, k2);
    float pitch = mix(mix(aRA.y, 0., k1), aRC.y, k2);
    float s = mix(mix(aS.x, aS.y, k1), aS.z, k2);
    vec3 local = rotY(yaw) * (rotX(pitch) * vec3(position.xy * s, 0.));
    vec4 mv = modelViewMatrix * vec4(p + local, 1.);
    gl_Position = projectionMatrix * mv;
    float col = mod(aCell, 4.), row = floor(aCell / 4.);
    vOwn = (vec2(col, 3. - row) + uv) / 4.;
    vBig = aSlice.xy + uv * aSlice.zw;
    vMix = k1 * (1. - k2);
    vUv = uv; vDepth = -mv.z; vRound = mix(.09, .015, vMix);
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uAtlas; uniform sampler2D uBig; uniform vec3 uPaper; uniform float uFar;
  varying vec2 vOwn; varying vec2 vBig; varying float vMix; varying vec2 vUv; varying float vDepth; varying float vRound;
  void main(){
    vec2 q = abs(vUv - .5) - (.5 - vRound);
    if (length(max(q, 0.)) > vRound) discard;
    vec3 col = mix(texture2D(uAtlas, vOwn).rgb, texture2D(uBig, vBig).rgb, vMix);
    // soft inner edge so tiles read as printed photos
    float edge = smoothstep(0., .04, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
    col += (1. - edge) * .10 * (1. - vMix);
    col = mix(col, uPaper, smoothstep(uFar * .45, uFar, vDepth) * .9);
    gl_FragColor = vec4(col, 1.);
  }`;

function rand(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

export default function HeroField({ progressRef, onReady }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let alive = true, cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      if (!alive) return;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" }); }
      catch { el.dataset.fallback = "1"; return; }
      const small = window.innerWidth < 760;
      renderer.setPixelRatio(Math.min(small ? 1.5 : 1.75, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const paper = new THREE.Color("#0b0b0a");
      renderer.setClearColor(paper, 1);
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 80);

      // ---- formations
      const cols = small ? 12 : 24, rows = small ? 18 : 14, N = cols * rows;
      const cell = small ? 0.34 : 0.36, gw = cols * cell, gh = rows * cell;
      const A = new Float32Array(N * 3), B = new Float32Array(N * 3), C = new Float32Array(N * 3);
      const RA = new Float32Array(N * 2), RC = new Float32Array(N * 2), S = new Float32Array(N * 3);
      const CELL = new Float32Array(N), SLICE = new Float32Array(N * 4), SEED = new Float32Array(N);
      const golden = Math.PI * (3 - Math.sqrt(5)), R = 8.5;
      for (let i = 0; i < N; i++) {
        const r1 = rand(i), r2 = rand(i + 999), r3 = rand(i + 4242);
        // A: tilted spiral galaxy
        const th = i * golden, rad = 2.2 + Math.sqrt(i / N) * (small ? 5 : 8.5);
        A.set([Math.cos(th) * rad, (r1 - 0.5) * 1.6 + Math.sin(th) * rad * 0.22, Math.sin(th) * rad * 0.55 - 3.5], i * 3);
        RA.set([(r2 - 0.5) * 0.9, (r3 - 0.5) * 0.5], i * 2);
        // B: photomosaic grid (row 0 at the top)
        const cx = i % cols, cy = Math.floor(i / cols);
        B.set([(cx + 0.5) * cell - gw / 2, gh / 2 - (cy + 0.5) * cell - 0.15, 0], i * 3);
        SLICE.set([cx / cols, 1 - (cy + 1) / rows, 1 / cols, 1 / rows], i * 4);
        // C: fibonacci sphere around the camera, tiles facing the centre
        const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), ph = i * golden;
        const x = Math.cos(ph) * rr, z = Math.sin(ph) * rr;
        C.set([x * R, y * R * 0.8, z * R], i * 3);
        RC.set([Math.atan2(-x, -z), Math.asin(y * 0.8)], i * 2);
        S.set([0.5 + r1 * 0.45, cell * 0.97, small ? 1.05 : 1.25], i * 3);
        CELL[i] = i % SHOTS.length; SEED[i] = (cx / cols) * 0.6 + r2 * 0.4;
      }
      const geo = new THREE.InstancedBufferGeometry();
      const plane = new THREE.PlaneGeometry(1, 1);
      geo.index = plane.index; geo.setAttribute("position", plane.getAttribute("position")); geo.setAttribute("uv", plane.getAttribute("uv"));
      const ia = (arr, n) => new THREE.InstancedBufferAttribute(arr, n);
      geo.setAttribute("aA", ia(A, 3)); geo.setAttribute("aB", ia(B, 3)); geo.setAttribute("aC", ia(C, 3));
      geo.setAttribute("aRA", ia(RA, 2)); geo.setAttribute("aRC", ia(RC, 2)); geo.setAttribute("aS", ia(S, 3));
      geo.setAttribute("aCell", ia(CELL, 1)); geo.setAttribute("aSlice", ia(SLICE, 4)); geo.setAttribute("aSeed", ia(SEED, 1));
      geo.instanceCount = N;

      // ---- textures: atlas of 16 real shots + the one hero photo, filled in as they arrive
      const mkCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#1c1c1a"; g.fillRect(0, 0, w, h); return [c, g]; };
      const AT = small ? 1024 : 2048, cs = AT / 4;
      const [atC, atG] = mkCanvas(AT, AT), [bgC, bgG] = mkCanvas(small ? 1024 : 2048, Math.round((small ? 1024 : 2048) * (gh / gw)));
      const atlas = new THREE.CanvasTexture(atC), big = new THREE.CanvasTexture(bgC);
      for (const t of [atlas, big]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
      const cover = (g, img, x, y, w, h) => { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k; g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h); };
      const load = (src) => new Promise((ok) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
      let loaded = 0;
      SHOTS.forEach((id, k) => load(px(id, small ? 300 : 520)).then((img) => {
        if (!alive || !img) return; cover(atG, img, (k % 4) * cs, Math.floor(k / 4) * cs, cs, cs); atlas.needsUpdate = true;
        if (++loaded === 6) onReady?.();
      }));
      load(px(HERO, small ? 1100 : 2000)).then((img) => { if (!alive || !img) return; cover(bgG, img, 0, 0, bgC.width, bgC.height); big.needsUpdate = true; });

      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uAtlas: { value: atlas }, uBig: { value: big }, uPaper: { value: new THREE.Vector3(11 / 255, 11 / 255, 10 / 255) }, uFar: { value: 30 } } });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      const world = new THREE.Group(); world.add(mesh); scene.add(world);

      const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let mx = 0, my = 0, ex = 0, ey = 0, t = 0, vis = true, raf = 0; const t0 = performance.now();
      const onMove = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onMove, { passive: true });
      const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }); io.observe(el);
      function frame() {
        const pr = progressRef?.current ?? 0;
        // galaxy -> mosaic (0-.35), hold the mosaic (.35-.5), mosaic -> sphere (.5-.9), hold
        const target = pr < 0.35 ? pr / 0.35 : pr < 0.5 ? 1 : Math.min(2, 1 + (pr - 0.5) / 0.4);
        t += (target - t) * (reduce ? 1 : 0.075);
        ex += (mx - ex) * 0.05; ey += (my - ey) * 0.05;
        mat.uniforms.uT.value = t; mat.uniforms.uTime.value = reduce ? 0 : (performance.now() - t0) / 1000;
        // camera: from outside (galaxy, mosaic) to the centre of the sphere of ads
        const inside = Math.min(1, Math.max(0, t - 1)), k = inside * inside * (3 - 2 * inside);
        const fit = Math.max(gw / (2 * Math.tan((20 * Math.PI) / 180) * cam.aspect), gh / (2 * Math.tan((20 * Math.PI) / 180))) * 1.12;
        const zOut = t < 1 ? 13 + (fit - 13) * Math.min(1, t) : fit;
        cam.position.set(ex * (1 - k) * 0.8, -ey * (1 - k) * 0.5, zOut * (1 - k) + 0.01);
        cam.fov = 40 + k * 22; cam.updateProjectionMatrix();
        cam.lookAt(0, 0, cam.position.z - 10);
        world.rotation.y = ex * 0.25 * (1 - Math.min(1, t) * (1 - k)) + k * ex * 0.9;
        world.rotation.x = ey * 0.12 * (1 - Math.min(1, t) * (1 - k)) + k * ey * 0.4;
        mat.uniforms.uFar.value = 18 + (1 - k) * 14;
        renderer.render(scene, cam);
      }
      function loop() { raf = 0; if (!vis || document.hidden) return; frame(); raf = requestAnimationFrame(loop); }
      raf = requestAnimationFrame(loop);
      const onVis = () => { if (!document.hidden && vis && !raf) raf = requestAnimationFrame(loop); };
      document.addEventListener("visibilitychange", onVis);
      el.dataset.ready = "1";
      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
        geo.dispose(); plane.dispose(); mat.dispose(); atlas.dispose(); big.dispose(); renderer.dispose(); renderer.domElement.remove();
      };
    })();
    return () => { alive = false; cleanup(); };
  }, [progressRef, onReady]);
  return <div ref={box} className="hf-gl" aria-hidden="true" />;
}
