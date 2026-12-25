"use client";
import { useEffect, useRef } from "react";
import { drawFrame, makeStage } from "@/lib/editor/draw";
import { total } from "@/lib/editor/doc";
import { loadFonts } from "@/lib/templates/kit";

// Small living previews, drawn by the real renderer. One stage (one GPU context) per size, one clock.
const stages = {}, live = new Set(); let raf = 0, last = 0, cur = 0;
const stage = (w, h) => (stages[`${w}x${h}`] ||= makeStage(w, h));
function tick(now) { raf = live.size ? requestAnimationFrame(tick) : 0; if (now - last < 50 || document.hidden || window.__veBusy) return; last = now; const L = [...live].filter((c) => c.vis), t0 = performance.now(); for (let i = 0; i < L.length; i++) { L[(cur + i) % L.length].draw(now / 1000); if (performance.now() - t0 > 11) { cur = (cur + i + 1) % L.length; return; } } }
export default function Mini({ doc, frame, w = 108, h = 192, still = null, from = 0 }) {
  const ref = useRef(null);
  useEffect(() => { const g = ref.current.getContext("2d", { alpha: false }), c = { vis: false }, D = Math.max(0.5, total(doc)); let t0 = 0, on = true; const paint = (t) => { try { drawFrame(stage(w, h), g, doc, t, { get: () => frame, mask: frame.mask || null, trackOf: frame.track ? () => frame.track : null }); } catch {} };
    c.draw = (now) => { t0 ||= now - from; paint((now - t0) % D); }; loadFonts().then(() => { if (!on) return; paint(still ?? from); if (still == null) { live.add(c); if (!raf) raf = requestAnimationFrame(tick); } });
    const io = new IntersectionObserver(([e]) => { c.vis = e.isIntersecting; }, { rootMargin: "60px" }); io.observe(ref.current); return () => { on = false; live.delete(c); io.disconnect(); }; }, [doc, frame, w, h, still, from]);
  return <canvas ref={ref} width={w} height={h} className="ve-mini" aria-hidden="true" />;
}
