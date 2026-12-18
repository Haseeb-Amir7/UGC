"use client";
import { useEffect } from "react";

// Depth hover: any element with data-tilt leans toward the cursor, its inner layers
// (data-depth="n") drift by depth, and a soft glare follows the pointer.
// One delegated listener for the whole page; fine pointers only; off for reduced motion.
export default function Tilt() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cur = null, raf = 0, last = null;
    const reset = (el) => { el.style.setProperty("--tx", "0deg"); el.style.setProperty("--ty", "0deg"); el.style.setProperty("--gl", "0"); el.classList.remove("tilting"); };
    const apply = () => {
      raf = 0;
      if (!cur || !last) return;
      const r = cur.getBoundingClientRect();
      const x = (last.clientX - r.left) / r.width, y = (last.clientY - r.top) / r.height;
      const max = Number(cur.dataset.tilt) || 10;
      cur.style.setProperty("--tx", `${((0.5 - y) * max).toFixed(2)}deg`);
      cur.style.setProperty("--ty", `${((x - 0.5) * max).toFixed(2)}deg`);
      cur.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      cur.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
      cur.style.setProperty("--gl", "1");
      cur.querySelectorAll("[data-depth]").forEach((n) => { const d = Number(n.dataset.depth) || 1; n.style.transform = `translate3d(${((x - 0.5) * d * 10).toFixed(1)}px, ${((y - 0.5) * d * 10).toFixed(1)}px, ${d * 20}px)`; });
    };
    const move = (e) => {
      const t = e.target instanceof Element ? e.target.closest("[data-tilt]") : null;
      if (t !== cur) { if (cur) { reset(cur); cur.querySelectorAll("[data-depth]").forEach((n) => (n.style.transform = "")); } cur = t; if (cur) { cur.classList.add("tilting"); if (!cur.querySelector(":scope > .tilt-glare")) { const g = document.createElement("i"); g.className = "tilt-glare"; g.setAttribute("aria-hidden", "true"); cur.appendChild(g); } } }
      last = e;
      if (cur && !raf) raf = requestAnimationFrame(apply);
    };
    const leave = () => { if (cur) reset(cur); cur = null; };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); };
  }, []);
  return null;
}
