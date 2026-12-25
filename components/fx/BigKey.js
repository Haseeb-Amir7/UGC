"use client";
import { useEffect, useRef } from "react";
import { mountGL } from "./gl";
import { BONE, INK, LIME, legend, makeKey, shadow, disposeAll } from "./device";
const TONE = { lime: [LIME, "#d4ff3a", "#0b0b0a"], bone: [BONE, "#e9e6dc", "#141412"], ink: [INK, "#1b1b19", "#f4f2ea"] };
// one live 3D key above an upload area. It leans to the pointer and goes down when the area is pressed or a file is over it.
export default function BigKey({ id, tone = "lime", text }) {
  const stage = useRef(null);
  useEffect(() => {
    const el = stage.current; let gl, on = true;
    (async () => {
      const [{ RoundedBoxGeometry: RB }, m] = await Promise.all([import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), mountGL(el, { fov: 24, pbr: true })]); gl = m; if (!gl || !on) { gl?.destroy(); return; }
      const { THREE, scene, cam } = gl, still = matchMedia("(prefers-reduced-motion: reduce)").matches, [color, bg, ink] = TONE[tone], root = new THREE.Group(), k = makeKey(THREE, RB, { w: 2, d: 2, h: 0.95, r: 0.22, color, rough: 0.36, map: legend(THREE, { icon: id, text, bg, ink, big: true, px: 400 }) }), sh = shadow(THREE, 3.1, 3.1, 0.75); sh.position.y = -0.62; root.add(k, sh); scene.add(root);
      const a = new THREE.DirectionalLight(0xfff1dc, 2.1), b = new THREE.DirectionalLight(tone === "lime" ? 0xffffff : 0xd4ff3a, 1); a.position.set(-5, 7, 4); b.position.set(5, 1, -5); scene.add(a, b); gl.onResize = (w, h) => { const vh = Math.max(3.1, 3.3 / (w / h)); cam.position.z = vh / (2 * Math.tan((12 * Math.PI) / 180)); }; gl.onResize(gl.size.w, gl.size.h);
      const host = el.parentElement; let down = 0, over = 0, mx = 0, my = 0, ex = 0, ey = 0, spin = still ? 0 : -2.2, t0 = 0; const ev = { pointerenter: () => { over = 1; }, pointerleave: () => { over = down = 0; }, pointerdown: () => { down = 1; }, pointerup: () => { down = 0; }, dragover: () => { down = 1; }, dragleave: () => { down = 0; }, drop: () => { down = 0; } }, mv = (e) => { const r = el.getBoundingClientRect(); mx = (e.clientX - r.left - r.width / 2) / innerWidth; my = (e.clientY - r.top - r.height / 2) / innerHeight; };
      for (const x in ev) host.addEventListener(x, ev[x]); addEventListener("pointermove", mv, { passive: true }); gl.track({ dispose: () => { for (const x in ev) host.removeEventListener(x, ev[x]); removeEventListener("pointermove", mv); disposeAll(scene); } });
      gl.onFrame((t) => { const dt = Math.min(0.05, t - t0); t0 = t; ex += (mx - ex) * 0.08; ey += (my - ey) * 0.08; spin *= 1 - Math.min(1, dt * 3); root.rotation.x = 0.82 + (still ? 0 : ey * 0.7); root.rotation.y = -0.42 + spin + (still ? 0 : ex * 1.3 + Math.sin(t * 0.7) * 0.05); const u = k.userData, beat = still ? 0 : Math.max(0, 1 - Math.abs(((t + 1.4) % 4) - 0.2) / 0.16) * 0.22; u.cap.position.y += (-(down ? 0.4 : over ? 0.14 : beat) - u.cap.position.y) * Math.min(1, dt * 20); });
    })(); return () => { on = false; gl?.destroy(); };
  }, [id, tone, text]);
  return <span className="bk" ref={stage} aria-hidden="true" />;
}
