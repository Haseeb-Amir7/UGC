"use client";
import { useEffect, useRef } from "react";

// Lumio's travelling 3D product: a frosted cleansing-oil pump bottle (the same kind of
// product as the real photos on the page). It changes pose with `progress` (0..1, set by
// the parent from scroll): hero turn, full spin, QA scan ring, top view. Lazy, paused
// off-screen, one still frame with reduced motion, CSS fallback without WebGL.
const KEYS = [
  // p,   rotY,  rotX,  rotZ,  x,    y,    zoom, ring
  [0.00, -0.55, 0.10, -0.06, 0.00, 0.00, 1.00, 0],
  [0.30, 0.40, 0.05, 0.08, 0.10, 0.05, 1.10, 0],
  [0.52, 6.68, 0.00, 0.00, 0.00, 0.00, 1.05, 1],
  [0.66, 6.90, 0.10, 0.00, 0.00, 0.00, 1.12, 1],
  [0.84, 7.30, 0.42, -0.18, -0.05, -0.10, 1.20, 0],
  [1.00, 7.90, 0.18, 0.10, 0.00, 0.00, 0.95, 0],
];
const ease = (t) => t * t * (3 - 2 * t);
function pose(p) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = ease(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))));
  return a.map((v, k) => v + (b[k] - v) * t);
}

export default function Bottle3D({ progressRef, className = "" }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let cleanup = () => {}, alive = true;
    (async () => {
      const THREE = await import("three");
      if (!alive) return;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
      catch { el.dataset.fallback = "1"; return; }
      const small = window.innerWidth < 760;
      renderer.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

      // warm studio environment for reflections, rendered once
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new THREE.Scene();
      const rg = new THREE.SphereGeometry(10, 32, 16);
      const rm = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader: "varying vec3 p; void main(){ vec3 d=normalize(p); float y=d.y; vec3 c=mix(vec3(0.62,0.58,0.52),vec3(0.98,0.96,0.92),smoothstep(-0.3,0.7,y)); c+=vec3(1.0,0.97,0.9)*smoothstep(0.9,1.0,dot(d,normalize(vec3(-0.7,0.6,0.5))))*3.5; c+=vec3(0.85,1.0,0.4)*smoothstep(0.93,1.0,dot(d,normalize(vec3(0.9,0.2,-0.4))))*1.6; gl_FragColor=vec4(c,1.0);}" });
      room.add(new THREE.Mesh(rg, rm));
      const env = pmrem.fromScene(room, 0.03);
      scene.environment = env.texture; rg.dispose(); rm.dispose();

      // bottle body: rounded-rectangle extrusion with soft bevels
      const W = 0.62, D = 0.36, H = 1.7, R = 0.14;
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2 + R, -D / 2); shape.lineTo(W / 2 - R, -D / 2); shape.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + R);
      shape.lineTo(W / 2, D / 2 - R); shape.quadraticCurveTo(W / 2, D / 2, W / 2 - R, D / 2); shape.lineTo(-W / 2 + R, D / 2);
      shape.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - R); shape.lineTo(-W / 2, -D / 2 + R); shape.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + R, -D / 2);
      const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 8, curveSegments: 24 });
      bodyGeo.rotateX(-Math.PI / 2); bodyGeo.translate(0, 0, 0);
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xfff2b8, roughness: 0.42, metalness: 0, transmission: small ? 0 : 0.96, thickness: 0.5, ior: 1.48,
        transparent: true, opacity: small ? 0.82 : 1, clearcoat: 1, clearcoatRoughness: 0.25, envMapIntensity: 1.3, attenuationColor: new THREE.Color(0xf6c445), attenuationDistance: 0.8 });
      const product = new THREE.Group(); scene.add(product);
      const body = new THREE.Mesh(bodyGeo, glass); product.add(body);
      // the oil inside
      const liqShape = new THREE.Shape(); const w2 = W - 0.12, d2 = D - 0.1, r2 = 0.1;
      liqShape.moveTo(-w2 / 2 + r2, -d2 / 2); liqShape.lineTo(w2 / 2 - r2, -d2 / 2); liqShape.quadraticCurveTo(w2 / 2, -d2 / 2, w2 / 2, -d2 / 2 + r2);
      liqShape.lineTo(w2 / 2, d2 / 2 - r2); liqShape.quadraticCurveTo(w2 / 2, d2 / 2, w2 / 2 - r2, d2 / 2); liqShape.lineTo(-w2 / 2 + r2, d2 / 2);
      liqShape.quadraticCurveTo(-w2 / 2, d2 / 2, -w2 / 2, d2 / 2 - r2); liqShape.lineTo(-w2 / 2, -d2 / 2 + r2); liqShape.quadraticCurveTo(-w2 / 2, -d2 / 2, -w2 / 2 + r2, -d2 / 2);
      const liqGeo = new THREE.ExtrudeGeometry(liqShape, { depth: H * 0.78, bevelEnabled: false, curveSegments: 16 }); liqGeo.rotateX(-Math.PI / 2); liqGeo.translate(0, 0.04, 0);
      const liqMat = new THREE.MeshPhysicalMaterial({ color: 0xf4c23a, roughness: 0.15, transmission: small ? 0 : 0.6, thickness: 0.3, transparent: true, opacity: 0.88, emissive: 0x3a2400, emissiveIntensity: 0.15 });
      product.add(new THREE.Mesh(liqGeo, liqMat));
      // pump: collar, neck, head, nozzle
      const white = new THREE.MeshPhysicalMaterial({ color: 0xfbfaf6, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 });
      const parts = [];
      const add = (geo, y, x = 0, z = 0) => { const m = new THREE.Mesh(geo, white); m.position.set(x, y, z); product.add(m); parts.push(geo); return m; };
      add(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 48), H + 0.14);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 24), H + 0.32);
      add(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 40), H + 0.46);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, H + 0.48, 0), new THREE.Vector3(0.2, H + 0.5, 0), new THREE.Vector3(0.36, H + 0.47, 0), new THREE.Vector3(0.42, H + 0.42, 0)]);
      const noz = new THREE.TubeGeometry(curve, 24, 0.035, 12, false); product.add(new THREE.Mesh(noz, white)); parts.push(noz);
      // printed label on the front face
      try { await document.fonts?.ready; } catch {}
      if (!alive) { renderer.domElement.remove(); renderer.dispose(); return; }
      const lc = document.createElement("canvas"); lc.width = 512; lc.height = 1024;
      const g = lc.getContext("2d");
      g.clearRect(0, 0, 512, 1024); g.fillStyle = "rgba(40,30,10,.82)"; g.textAlign = "center";
      g.save(); g.translate(256, 520); g.rotate(-Math.PI / 2);
      g.font = "800 128px 'Lumio Sans', 'Plus Jakarta Sans', sans-serif"; g.fillText("lumio", 0, 30);
      g.font = "600 34px 'Lumio Sans', sans-serif"; g.fillText("C L E A N S I N G   O I L", 0, 100); g.restore();
      g.font = "600 26px 'Lumio Sans', sans-serif"; g.fillText("200 ml", 256, 960);
      const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4;
      const labelGeo = new THREE.PlaneGeometry(W * 0.8, H * 0.86);
      const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false }));
      label.position.set(0, H * 0.5, D / 2 + 0.065); product.add(label);
      // QA scan ring
      const ringGeo = new THREE.TorusGeometry(0.62, 0.012, 8, 96);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xb6e600, transparent: true, opacity: 0 });
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = Math.PI / 2; product.add(ring);
      const haloGeo = new THREE.CircleGeometry(0.66, 64);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const halo = new THREE.Mesh(haloGeo, haloMat); halo.rotation.x = Math.PI / 2; product.add(halo);
      // soft contact shadow
      const sc = document.createElement("canvas"); sc.width = sc.height = 256;
      const sg = sc.getContext("2d"); const grd = sg.createRadialGradient(128, 128, 10, 128, 128, 128);
      grd.addColorStop(0, "rgba(60,45,20,.38)"); grd.addColorStop(1, "rgba(60,45,20,0)"); sg.fillStyle = grd; sg.fillRect(0, 0, 256, 256);
      const shTex = new THREE.CanvasTexture(sc);
      const shGeo = new THREE.PlaneGeometry(2.2, 1.3);
      const shadow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.08; scene.add(shadow);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d0bd, 0.7));
      const key = new THREE.DirectionalLight(0xfff4e2, 2.2); key.position.set(-3, 5, 4); scene.add(key);
      const rim = new THREE.DirectionalLight(0xd4ff3a, 0.9); rim.position.set(3, 2, -3); scene.add(rim);
      // pivot around the middle of the bottle, not its base
      const MID = 1.1; product.children.forEach((c) => { c.position.y -= MID; });

      const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let mx = 0, my = 0, cx = 0, cy = 0, visible = true, raf = 0, sp = 0; const t0 = performance.now();
      const onMove = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onMove, { passive: true });
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf && !reduce) raf = requestAnimationFrame(loop); }); io.observe(el);
      function frame(t) {
        const target = Math.min(1, Math.max(0, progressRef?.current ?? 0));
        sp += (target - sp) * (reduce ? 1 : 0.08);
        cx += (mx - cx) * 0.05; cy += (my - cy) * 0.05;
        const [, ry, rx, rz, x, y, zoom, ringOn] = pose(sp);
        product.rotation.set(rx + cy * 0.15, ry + cx * 0.5 + (reduce ? 0 : Math.sin(t * 0.6) * 0.05), rz);
        product.position.set(x, MID + 0.05 + y + (reduce ? 0 : Math.sin(t * 1.1) * 0.035), 0);
        const dist = 5.4 / zoom; cam.position.set(0, 1.25, dist); cam.lookAt(0, 1.12, 0);
        // QA ring sweeps up the bottle while chapter III is on screen
        const scan = (t * 0.55) % 1;
        ring.position.y = scan * (H + 0.2) - MID; halo.position.y = ring.position.y;
        ringMat.opacity = ringOn * (0.9 - Math.abs(scan - 0.5) * 0.6); haloMat.opacity = ringOn * 0.16;
        shadow.scale.setScalar(1 - Math.abs(product.rotation.x) * 0.3);
        renderer.render(scene, cam);
      }
      function loop() { raf = 0; if (!visible || document.hidden) return; frame((performance.now() - t0) / 1000); raf = requestAnimationFrame(loop); }
      if (reduce) { frame(1); const tick = () => { frame(1); }; window.addEventListener("scroll", tick, { passive: true }); cleanup = () => window.removeEventListener("scroll", tick); }
      else raf = requestAnimationFrame(loop);
      const onVis = () => { if (!document.hidden && visible && !raf && !reduce) raf = requestAnimationFrame(loop); };
      document.addEventListener("visibilitychange", onVis);
      el.dataset.ready = "1";
      const prev = cleanup;
      cleanup = () => {
        prev(); cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
        [bodyGeo, liqGeo, labelGeo, ringGeo, haloGeo, shGeo, ...parts].forEach((x) => x.dispose());
        [glass, liqMat, white, ringMat, haloMat].forEach((x) => x.dispose()); lt.dispose(); shTex.dispose(); env.dispose(); pmrem.dispose();
        renderer.dispose(); renderer.domElement.remove();
      };
    })();
    return () => { alive = false; cleanup(); };
  }, [progressRef]);
  return <div ref={box} className={`b3d ${className}`} aria-hidden="true" />;
}
