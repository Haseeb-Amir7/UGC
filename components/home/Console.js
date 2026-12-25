"use client";
import { useEffect, useRef, useState } from "react";
import { mountGL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";
import { BONE, INK, LIME, STEEL, legend, makeKey, plate, shadow, disposeAll } from "@/components/fx/device";
import { makeReel, makeStrip, KEYS, B, BPM } from "./reelscreen";

// The hero: the whole product as one machine. Press a key and the reel on its screen really changes.
// Scrolling turns it, opens it up layer by layer, and closes it again.
const STEPS = [
  ["Watch the reel, not a timeline", "The screen shows your finished video from the first second. There is nothing to learn."],
  ["Eight jobs, one tap each", "Cuts, camera angles, face lock, speed, colour, beat, captions and sound. What an editor does by hand."],
  ["The part that thinks", "It cuts your footage fourteen ways, marks every version, and hands you the best one."],
  ["Edited on your device", "Your video files are never uploaded. There is no queue and no watermark."],
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (k) => k * k * (3 - 2 * k), seg = (p, a, b) => ease(clamp((p - a) / (b - a))), mix = (a, b, k) => a + (b - a) * k;
// where every part sits. The machine is wide on a desk and tall in a hand.
const WIDE = { W: 8, D: 5, screen: [-2.62, 0, 2.3, 4.09], strip: [1.24, -2.0, 4.6, 0.42], key: (i) => [-0.52 + (i % 4) * 1.17, -0.76 + Math.floor(i / 4) * 1.15], k: 1.02, jog: [-0.34, 1.66, 0.6], go: [2.6, 1.68, 1.9, 0.98], knobs: [[0.9, 1.4], [0.9, 1.94]] };
const TALL = { W: 5.3, D: 8.7, screen: [-1.02, -1.62, 2.76, 4.91], strip: [0, 1.36, 4.76, 0.42], key: (i) => [-1.83 + (i % 4) * 1.22, 2.3 + Math.floor(i / 4) * 1.22], k: 1.08, jog: [1.52, -3.02, 0.78], go: [1.52, -0.3, 1.5, 1.3], knobs: [[1.12, -1.62], [1.92, -1.62]] };

export default function Console() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0), api = useRef(null), [on, setOn] = useState({}), [step, setStep] = useState(-1), [ready, setReady] = useState(false);
  usePinProgress(box, (p) => { prog.current = p; const q = p < 0.27 ? -1 : p > 0.9 ? 4 : Math.min(3, Math.floor((p - 0.27) / 0.15)); setStep(q); box.current?.style.setProperty("--p", p.toFixed(4)); });
  useEffect(() => {
    const el = stage.current; let gl, alive = true, clean = () => {};
    (async () => {
      const [{ RoundedBoxGeometry: RB }, m] = await Promise.all([import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), mountGL(el, { fov: 28, pbr: true })]);
      gl = m; if (!gl || !alive) { gl?.destroy(); setReady(true); return; } const { THREE, scene, cam, renderer } = gl, still = matchMedia("(prefers-reduced-motion: reduce)").matches, tall = el.clientWidth < 760, L = tall ? TALL : WIDE;
      const tilt = new THREE.Group(), spin = new THREE.Group(), layer = Object.fromEntries(["base", "board", "body", "ctrl", "keys", "screen"].map((k) => { const g = new THREE.Group(); spin.add(g); return [k, g]; })); tilt.add(spin); scene.add(tilt);
      const mat = (color, roughness, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...o }), add = (g, geo, m2, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m2); q.position.set(x, y, z); g.add(q); return q; }, flat = (g, w, d, r, m2, x, y, z) => { const q = add(g, plate(THREE, w, d, r), m2, x, y, z); q.rotation.x = -Math.PI / 2; return q; };
      // shell
      add(layer.body, new RB(L.W, 0.42, L.D, 8, 0.2), mat(BONE, 0.5, { clearcoat: 0.25, clearcoatRoughness: 0.5 })); add(layer.base, new RB(L.W - 0.1, 0.34, L.D - 0.1, 6, 0.16), mat(0x2b2b27, 0.5), 0, -0.36, 0);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { add(layer.base, new THREE.CylinderGeometry(0.24, 0.27, 0.14, 28), mat(LIME, 0.5), x * (L.W / 2 - 0.7), -0.58, z * (L.D / 2 - 0.7)); const s = add(layer.body, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), mat(STEEL, 0.3, { metalness: 1 }), x * (L.W / 2 - 0.24), 0.215, z * (L.D / 2 - 0.24)); add(layer.body, new THREE.BoxGeometry(0.1, 0.012, 0.018), mat(0x33322e, 0.6), s.position.x, 0.227, s.position.z).rotation.y = x * z * 0.7; }
      // board with traces and running light
      const bc = document.createElement("canvas"); bc.width = 1024; bc.height = Math.round((1024 * L.D) / L.W); { const g = bc.getContext("2d"); g.fillStyle = "#1b2411"; g.fillRect(0, 0, bc.width, bc.height); g.lineWidth = 2.4; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { let x = Math.round(rnd() * 32) * 32, y = Math.round((rnd() * bc.height) / 32) * 32; g.strokeStyle = `rgba(212,255,58,${0.3 + rnd() * 0.5})`; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { const l = (1 + Math.floor(rnd() * 4)) * 32, a = Math.floor(rnd() * 4); x += [l, 0, -l, l][a]; y += [0, l, 0, l][a]; g.lineTo(x, y); } g.stroke(); g.fillStyle = "rgba(212,255,58,.55)"; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); } }
      const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const bm = mat(0xffffff, 0.45, { map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.55 }); add(layer.board, new RB(L.W - 0.5, 0.07, L.D - 0.5, 3, 0.03), mat(0x1a2110, 0.6)); flat(layer.board, L.W - 0.56, L.D - 0.56, 0.1, bm, 0, 0.04, 0);
      const chip = (x, z, w, d, text) => { const t = legend(THREE, { icon: "", text, bg: "#0f0f0e", ink: "#d4ff3a", w: w * 1.6, d: d * 1.6, px: 200 }); add(layer.board, new RB(w, 0.18, d, 3, 0.03), mat(0x131312, 0.35), x, 0.12, z); flat(layer.board, w - 0.06, d - 0.06, 0.03, mat(0xffffff, 0.4, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 }), x, 0.212, z); }; chip(0, 0, 1.9, 1.5, "Brain"); for (const [x, z] of [[-L.W * 0.3, -L.D * 0.28], [L.W * 0.31, -L.D * 0.26], [L.W * 0.3, L.D * 0.28], [-L.W * 0.31, L.D * 0.27]]) add(layer.board, new RB(0.7, 0.15, 0.5, 3, 0.03), mat(0x1b1b19, 0.35), x, 0.1, z);
      const spark = Array.from({ length: 10 }, (_, i) => { const s = add(layer.board, new THREE.SphereGeometry(0.045, 10, 10), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }), 0, 0.09, 0); s.userData = { a: (i / 10) * 6.283, h: i % 2 }; return s; });
      // screen
      const reel = makeReel(gl.small ? 252 : 324, gl.small ? 448 : 576), rt = new THREE.CanvasTexture(reel.c); rt.colorSpace = THREE.SRGBColorSpace; rt.generateMipmaps = false; rt.minFilter = THREE.LinearFilter; const [sx, sz, sw, sd] = L.screen;
      add(layer.screen, new RB(sw + 0.24, 0.18, sd + 0.24, 5, 0.08), mat(0x0d0d0c, 0.25, { clearcoat: 1 }), sx, 0.27, sz); flat(layer.screen, sw, sd, 0.13, new THREE.MeshBasicMaterial({ map: rt, toneMapped: false }), sx, 0.364, sz); const glass = flat(layer.screen, sw + 0.1, sd + 0.1, 0.14, mat(0xffffff, 0.05, { transparent: true, opacity: 0.1, metalness: 0, clearcoat: 1 }), sx, 0.372, sz); glass.renderOrder = 2;
      const strip = makeStrip(), st = new THREE.CanvasTexture(strip.c); st.colorSpace = THREE.SRGBColorSpace; add(layer.ctrl, new RB(L.strip[2] + 0.12, 0.08, L.strip[3] + 0.12, 3, 0.04), mat(0x0d0d0c, 0.3), L.strip[0], 0.24, L.strip[1]); flat(layer.ctrl, L.strip[2], L.strip[3], 0.07, new THREE.MeshBasicMaterial({ map: st, toneMapped: false }), L.strip[0], 0.284, L.strip[1]);
      // wheel, knobs
      const jog = new THREE.Group(); jog.position.set(L.jog[0], 0.24, L.jog[1]); layer.ctrl.add(jog); const R = L.jog[2], steel = mat(STEEL, 0.24, { metalness: 1 }); add(layer.ctrl, new THREE.CylinderGeometry(R + 0.08, R + 0.08, 0.05, 56), mat(0x0d0d0c, 0.5), L.jog[0], 0.225, L.jog[1]);
      const lathe = new THREE.LatheGeometry([[0, 0.2], [R * 0.68, 0.17], [R * 0.76, 0.22], [R * 0.95, 0.22], [R, 0.17], [R, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 72); steel.side = THREE.DoubleSide; const wheel = add(jog, lathe, steel); add(jog, new THREE.CylinderGeometry(R * 0.17, R * 0.17, 0.02, 28), mat(0x2a2a27, 0.6), R * 0.42, 0.2, 0); add(jog, new RB(R * 0.03, 0.02, R * 0.16, 2, 0.008), mat(LIME, 0.4, { emissive: LIME, emissiveIntensity: 0.6 }), 0, 0.225, -R * 0.86); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; add(jog, new THREE.BoxGeometry(0.018, 0.13, 0.03), steel, Math.cos(a) * R, 0.09, Math.sin(a) * R).rotation.y = -a; }
      const knob = L.knobs.map(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, 0.32, z); layer.ctrl.add(g); add(g, new THREE.CylinderGeometry(0.17, 0.19, 0.24, 32), mat(i ? BONE : INK, 0.45)); add(g, new RB(0.03, 0.02, 0.15, 2, 0.008), mat(i ? INK : LIME, 0.4), 0, 0.125, -0.08); return g; });
      // keys
      add(layer.keys, new RB(L.k * 4 + 0.62, 0.05, L.k * 2 + 0.36, 3, 0.02), mat(0x12120f, 0.75), (L.key(0)[0] + L.key(3)[0]) / 2, 0.215, (L.key(0)[1] + L.key(7)[1]) / 2);
      const keys = KEYS.map(([id, name], i) => { const pale = i === 2 || i === 5, map = legend(THREE, { icon: id, text: name, ...(pale ? { bg: "#e9e6dc", ink: "#141412" } : {}) }), k = makeKey(THREE, RB, { w: L.k, d: L.k, color: pale ? BONE : INK, map }), [x, z] = L.key(i); k.position.set(x, 0.41, z); k.userData.id = id; const led = add(k.userData.cap, new RB(0.2, 0.03, 0.05, 2, 0.012), new THREE.MeshBasicMaterial({ color: 0x55534c, toneMapped: false }), 0, 0.185, -L.k * 0.4); k.userData.led = led.material; layer.keys.add(k); return k; });
      const gm = legend(THREE, { icon: "go", text: tall ? "Make" : "Make it", bg: "#d4ff3a", ink: "#0b0b0a", w: L.go[2], d: L.go[3] }), go = makeKey(THREE, RB, { w: L.go[2], d: L.go[3], h: 0.42, color: LIME, map: gm }); go.position.set(L.go[0], 0.44, L.go[1]); go.userData.id = "go"; layer.keys.add(go); const all = [...keys, go], hits = all.flatMap((k) => [k.userData.box, k.userData.face]).concat(wheel);
      const sh = shadow(THREE, L.W * 1.5, L.D * 1.6, 0.85); sh.position.y = -0.75; spin.add(sh);
      const k1 = new THREE.DirectionalLight(0xfff3df, 1.9), k2 = new THREE.DirectionalLight(0xd4ff3a, 0.9); k1.position.set(-4, 6, 6); k2.position.set(6, -1, -3); scene.add(k1, k2);
      renderer.compile(scene, cam);
      /* state */
      let auto = true, idle = 0, ptr = null, ex = 0, ey = 0, mx = 0, my = 0, spinV = 0, angle = 0, last = 0, P = 0, ac = null, sound = null, t0 = 0; const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
      const publish = () => setOn({ ...reel.on });
      async function audio(want) { if (!want) { sound?.stop(); sound = null; return; } try { const { renderTrack } = await import("@/lib/templates/sound"); ac ||= new AudioContext(); await ac.resume(); const buf = await renderTrack("bhangra", BPM, 16 * B); if (!alive || !reel.on.sound) return; const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = buf; n.loop = true; g.gain.value = 0.5; n.connect(g).connect(ac.destination); n.start(0, last % (16 * B)); sound?.stop(); sound = n; } catch { reel.on.sound = false; publish(); } }
      function press(id, user) { const k = all.find((x) => x.userData.id === id); if (!k) return; k.userData.down = 1; setTimeout(() => { k.userData.down = 0; }, 150); if (id === "go") { if (user) setTimeout(() => { location.href = "/editor"; }, 260); return; } reel.on[id] = !reel.on[id]; if (id === "sound") audio(reel.on.sound); publish(); }
      const touch = (id) => { if (auto) { auto = false; } idle = performance.now(); press(id, true); }; api.current = touch;
      // the machine plays itself until somebody touches it
      const script = ["cut", "angle", "colour", "beat", "speed", "words"]; let q = 0; const demo = setInterval(() => { if (document.hidden || el.dataset.vis !== "1") return; if (!auto) { if (performance.now() - idle > 20000 && !reel.on.sound) { auto = true; q = 0; for (const k of KEYS) reel.on[k[0]] = false; publish(); } return; } if (q < script.length) press(script[q]); else if (q === script.length + 5) { for (const [k] of KEYS) if (reel.on[k]) press(k); q = -2; } q++; }, 1150);
      const pick = (e) => { const r = el.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam); const h = ray.intersectObjects(hits, false)[0]; return h ? (h.object === wheel ? "jog" : h.object.userData.key.userData.id) : null; };
      const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (ptr?.id === "jog") { const dx = e.clientX - ptr.x; ptr.x = e.clientX; angle += dx * 0.02; spinV = dx * 0.02; reel.scrub(dx * 0.012); auto = false; idle = performance.now(); return; } if (e.pointerType === "mouse" && e.target === renderer.domElement) { const h = pick(e); el.dataset.hot = h ? "1" : "0"; all.forEach((k) => { k.userData.hover = k.userData.id === h; }); } };
      const dn = (e) => { const id = pick(e); ptr = { id, x: e.clientX, y: e.clientY }; if (id && id !== "jog") all.find((k) => k.userData.id === id).userData.down = 0.7; if (id === "jog") el.setPointerCapture?.(e.pointerId); }, up = (e) => { if (ptr?.id && ptr.id !== "jog") { all.forEach((k) => { k.userData.down = 0; }); if (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) < 12) touch(ptr.id); } ptr = null; }, off = () => { all.forEach((k) => { k.userData.down = 0; }); ptr = null; };
      const typed = (e) => { if (/input|textarea|select/i.test(e.target.tagName) || e.metaKey || e.ctrlKey || el.dataset.vis !== "1") return; const n = "12345678".indexOf(e.key); if (n >= 0) touch(KEYS[n][0]); };
      addEventListener("pointermove", mv, { passive: true }); el.addEventListener("pointerdown", dn); addEventListener("pointerup", up); addEventListener("pointercancel", off); addEventListener("keydown", typed);
      const io = new IntersectionObserver(([e]) => { el.dataset.vis = e.isIntersecting ? "1" : "0"; if (e.isIntersecting) reel.load(); reel.setLive(e.isIntersecting && !still); if (!e.isIntersecting && sound) { reel.on.sound = false; audio(false); publish(); } }); io.observe(el);
      // framing: the machine always fits, on a wide short laptop and on a phone
      let dist = 12, vw = 1, vh = 1; gl.onResize = (w, h) => { const a = w / h; vh = tall ? Math.max(6.4 / a, 15.4) : Math.max(15.4 / a, 7.3); vw = vh * a; dist = vh / (2 * Math.tan((cam.fov * Math.PI) / 360)); cam.position.set(0, 0, dist); }; gl.onResize(gl.size.w, gl.size.h);
      const GAP = { screen: 2.3, keys: 1.5, ctrl: 0.75, body: 0.3, board: -0.8, base: -1.7 }, FOCUSL = ["screen", "keys", "board", "base"], ORDER = ["base", "board", "body", "ctrl", "keys", "screen"]; let cy = 0;
      let tick = 0; gl.onFrame((t) => {
        const dt = Math.min(0.05, t - t0); t0 = t; last = t; P += (prog.current - P) * Math.min(1, dt * 7); if (still) P = prog.current; ex += (mx - ex) * 0.06; ey += (my - ey) * 0.06;
        const open = seg(P, 0.17, 0.3) * (1 - seg(P, 0.86, 0.95)), now = P < 0.27 || P > 0.88 ? -1 : Math.min(3, Math.floor((P - 0.27) / 0.15)), end = seg(P, 0.86, 1), intro = still ? 1 : 1 - Math.exp(-t * 2.4);
        tilt.rotation.x = mix(mix(tall ? 1.12 : 1.0, 0.52, open), 1.18, end) + ey * 0.16 + (1 - intro) * -0.7; spin.rotation.y = mix(tall ? -0.16 : -0.3, 0.62, open) * (1 - end * 0.7) + ex * 0.34 + (1 - intro) * 1.1; tilt.rotation.z = (tall ? 0 : 0.03) * (1 - open);
        tilt.position.set(tall ? 0 : mix(vw * 0.215, vw * 0.17, open) * (1 - end), (tall ? mix(-vh * 0.135, vh * 0.12, open) + end * vh * 0.165 : mix(0.02, 0, open) + end * 0.45) + Math.sin(t * 0.8) * 0.05 * (1 - open), 0); const sc = (tall ? mix(1, 0.8, open) : mix(1, 0.86, open)) * (1 - end * (tall ? 0.12 : 0.1)) * (0.86 + 0.14 * intro); tilt.scale.setScalar(sc);
        const at = now < 0 ? 2 : ORDER.indexOf(FOCUSL[now]); let mid = 0; for (const k in layer) { const n = ORDER.indexOf(k), far = now < 0 ? 0 : n > at ? 1.55 : n < at ? -0.75 : 0, y = (GAP[k] + far) * open - (k === "board" ? 0.17 * (1 - open) : 0); if (n === at) mid = y; layer[k].position.y += (y - layer[k].position.y) * Math.min(1, dt * 6); layer[k].visible = open < 0.02 || Math.abs(n - at) < 4; } cy += (mid * 0.62 * open - cy) * Math.min(1, dt * 5); spin.position.y = -cy; sh.visible = open < 0.5;
        const s = reel.draw(t); if (!gl.small || tick % 2) rt.needsUpdate = true; if (tick++ % 2) { strip.draw(s.t, reel.on); st.needsUpdate = true; }
        for (const k of all) { const u = k.userData, a = reel.on[u.id], g = u.down ? 0.17 * u.down : a ? 0.07 : u.hover ? -0.03 : 0; u.cap.position.y += (-g - u.cap.position.y) * Math.min(1, dt * 24); if (u.led) u.led.color.setHex(a ? LIME : 0x55534c); u.top.emissiveIntensity += ((a ? 0.35 : u.hover ? 0.22 : 0.05) - u.top.emissiveIntensity) * 0.15; } go.userData.top.emissiveIntensity = 0.12 + (reel.on.beat ? 0.3 * s.hit : 0.08 * Math.sin(t * 2.4) + 0.08);
        spinV *= 0.94; if (ptr?.id !== "jog") angle += spinV + dt * (reel.on.speed ? 1.6 : 0.5); jog.rotation.y = -angle; knob[0].rotation.y = reel.on.colour ? -1.1 : 0.4; knob[1].rotation.y = reel.on.beat ? -0.9 - 0.3 * s.hit : 0.8;
        if (open > 0.01) spark.forEach((o) => { const a = o.userData.a + t * (o.userData.h ? 0.9 : -0.7), r = o.userData.h ? 0.42 : 0.3; o.position.x = clamp(Math.cos(a) * 1.4, -1, 1) * L.W * r; o.position.z = clamp(Math.sin(a) * 1.4, -1, 1) * L.D * r; }); bm.emissiveIntensity = 0.45 + (now === 2 ? 0.5 + 0.2 * Math.sin(t * 6) : 0);
      });
      setReady(true);
      clean = () => { clearInterval(demo); removeEventListener("pointermove", mv); el.removeEventListener("pointerdown", dn); removeEventListener("pointerup", up); removeEventListener("pointercancel", off); removeEventListener("keydown", typed); io.disconnect(); sound?.stop(); ac?.close(); reel.destroy(); disposeAll(scene); };
    })();
    return () => { alive = false; clean(); gl?.destroy(); };
  }, []);
  return (
    <section className="mc" ref={box} data-step={step} data-testid="hero">
      <div className="mc-pin">
        <div className={`mc-gl ${ready ? "in" : ""}`} ref={stage} />
        <div className="mc-copy">
          <h1><span>Raw in.</span><em>Reel out.</em></h1>
          <p>Upload your clips or a product photo. Editside cuts, lights and finishes them for you, free.</p>
          <div className="mc-cta"><a href="/editor" className="btn-key">Edit my video</a><a href="/studio" className="btn-line">Shoot my product</a></div>
          <small className="mc-hint">Press the keys. The reel on the screen changes.</small>
        </div>
        <div className="mc-steps" aria-hidden={step < 0 || step > 3}>{STEPS.map(([h, p], i) => <div key={h} className={step === i ? "on" : ""}><h2>{h}</h2><p>{p}</p></div>)}</div>
        <div className="mc-end" aria-hidden={step !== 4}><h2>Now put your footage in it.</h2><a href="/editor" className="btn-key">Edit my video</a></div>
        <div className="mc-a11y" role="group" aria-label="Try the edits">{KEYS.map(([id, n]) => <button key={id} type="button" aria-pressed={!!on[id]} onClick={() => api.current?.(id)}>{n}</button>)}</div>
      </div>
    </section>
  );
}
