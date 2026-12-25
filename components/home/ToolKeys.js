"use client";
import { useEffect, useRef, useState } from "react";
import { mountGL } from "@/components/fx/gl";
import { BONE, INK, LIME, legend, makeKey, shadow, disposeAll } from "@/components/fx/device";
import { TOOLS } from "@/lib/ui/tools";

// Every tool as one big key. The links are real links, laid exactly over the 3D keys.
const TONE = { lime: [LIME, "#d4ff3a", "#0b0b0a"], bone: [BONE, "#e9e6dc", "#141412"], ink: [INK, "#1b1b19", "#f4f2ea"] };
export default function ToolKeys() {
  const stage = useRef(null), links = useRef([]), hot = useRef(-1), [cur, setCur] = useState(0);
  useEffect(() => {
    const el = stage.current; let gl, alive = true;
    (async () => {
      const [{ RoundedBoxGeometry: RB }, m] = await Promise.all([import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), mountGL(el, { fov: 26, pbr: true })]); gl = m; if (!gl || !alive) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl, still = matchMedia("(prefers-reduced-motion: reduce)").matches, root = new THREE.Group(); scene.add(root); let cols = 3;
      const keys = TOOLS.map((t) => { const [color, bg, ink] = TONE[t.tone], k = makeKey(THREE, RB, { w: 2, d: 2, h: 0.95, r: 0.22, color, map: legend(THREE, { icon: t.id, text: t.key, bg, ink, big: true, px: 420 }), rough: 0.36 }); root.add(k); return k; });
      const sh = shadow(THREE, 1, 1, 0.9); sh.position.y = -0.62; root.add(sh); const a = new THREE.DirectionalLight(0xfff1dc, 2.1), b = new THREE.DirectionalLight(0xd4ff3a, 1.1); a.position.set(-5, 7, 4); b.position.set(6, 1, -5); scene.add(a, b);
      gl.onResize = (w, h) => { cols = w < 760 ? 2 : 3; const rows = Math.ceil(6 / cols), P = 2.26; keys.forEach((k, i) => k.position.set(((i % cols) - (cols - 1) / 2) * P, 0, (Math.floor(i / cols) - (rows - 1) / 2) * P)); sh.scale.set(cols * P * 1.5, rows * P * 1.6, 1); const asp = w / h, vw = cols === 2 ? 5.5 : 9.2, vh = Math.max(vw / asp, cols === 2 ? 7.2 : 5.6); cam.position.set(0, 0, vh / (2 * Math.tan((13 * Math.PI) / 180))); }; gl.onResize(gl.size.w, gl.size.h);
      let mx = 0, my = 0, ex = 0, ey = 0, t0 = 0, seen = 0; const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; addEventListener("pointermove", mv, { passive: true }); gl.track({ dispose: () => { removeEventListener("pointermove", mv); disposeAll(scene); } });
      const v = new THREE.Vector3();
      gl.onFrame((t) => { const dt = Math.min(0.05, t - t0); t0 = t; seen = Math.min(1, seen + dt * 0.8); ex += (mx - ex) * 0.06; ey += (my - ey) * 0.06; const r = el.getBoundingClientRect(), p = Math.min(1, Math.max(0, 1 - r.top / innerHeight)), f = still ? 1 : p * p * (3 - 2 * p);
        root.rotation.x = 0.98 - (1 - f) * 0.75 + ey * 0.2; root.rotation.y = (1 - f) * -0.9 + ex * 0.4; root.rotation.z = (1 - f) * 0.15; const w = gl.size.w, h = gl.size.h; root.updateMatrixWorld();
        keys.forEach((k, i) => { const u = k.userData, g = hot.current === i ? (u.down ? -0.42 : -0.2) : still ? 0 : 0.07 * Math.max(0, Math.sin(t * 1.5 - i * 0.7)); const drop = (1 - f) * (1.4 + (i % 3) * 0.7); u.cap.position.y += (g + drop - u.cap.position.y) * Math.min(1, dt * 16); u.top.emissiveIntensity += ((hot.current === i ? 0.4 : 0.06) - u.top.emissiveIntensity) * 0.14;
          const A = links.current[i]; if (A) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [a1, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const q of [-0.3, 0.48]) { v.set(k.position.x + a1, q, k.position.z + c).applyMatrix4(root.matrixWorld).project(cam); const X = (v.x * 0.5 + 0.5) * w, Y = (0.5 - v.y * 0.5) * h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } A.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`; A.style.width = `${(x1 - x0).toFixed(1)}px`; A.style.height = `${(y1 - y0).toFixed(1)}px`; A._key = k; } }); });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  const go = (e, i) => { if (e.metaKey || e.ctrlKey || e.button) return; e.preventDefault(); const k = links.current[i]?._key; hot.current = i; if (k) k.userData.down = 1; setTimeout(() => { location.href = TOOLS[i].href; }, k ? 170 : 0); }, T = TOOLS[cur];
  return (
    <section className="tk" id="tools" data-testid="tool-keys">
      <header><h2>Every tool is one key.</h2><p aria-live="polite"><b>{T.name}</b> {T.desc}</p></header>
      <div className="tk-gl" ref={stage}>
        {TOOLS.map((t, i) => <a key={t.id} href={t.href} ref={(n) => { links.current[i] = n; }} aria-label={`${t.name}. ${t.desc}`} onPointerEnter={() => { hot.current = i; setCur(i); }} onPointerLeave={() => { if (hot.current === i) hot.current = -1; }} onFocus={() => { hot.current = i; setCur(i); }} onBlur={() => { hot.current = -1; }} onClick={(e) => go(e, i)} />)}
      </div>
    </section>
  );
}
