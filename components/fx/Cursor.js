"use client";
import { useEffect } from "react";

// Viewfinder cursor + magnetic buttons. Fine pointers only, off for reduced motion.
// Pure DOM, no React re-renders: one rAF loop that sleeps when the pointer is still.
export default function Cursor() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ring = document.createElement("div"), dot = document.createElement("div");
    ring.className = "cur-ring"; dot.className = "cur-dot";
    ring.setAttribute("aria-hidden", "true"); dot.setAttribute("aria-hidden", "true");
    document.body.append(ring, dot); document.documentElement.classList.add("has-cursor");
    let x = -100, y = -100, rx = -100, ry = -100, raf = 0, mag = null;
    const HOT = "a, button, [role=button], [role=radio], label, select, summary, input[type=checkbox], input[type=range], [data-hot='1']";
    const TEXT = "textarea, input[type=text], input[type=url], input[type=email], input:not([type])";
    const tick = () => {
      rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e) => {
      x = e.clientX; y = e.clientY;
      const t = e.target instanceof Element ? e.target : null;
      ring.classList.toggle("hot", !!t?.closest(HOT));
      ring.classList.toggle("text", !!t?.closest(TEXT));
      const m = t?.closest(".magnetic, .h-btn");
      if (m !== mag) { if (mag) mag.style.transform = ""; mag = m; }
      if (m && !m.disabled) {
        const r = m.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        m.style.transform = `translate(${dx * 0.18}px, ${dy * 0.28}px)`;
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const down = () => ring.classList.add("down"), up = () => ring.classList.remove("down");
    const leave = () => { ring.classList.add("gone"); dot.classList.add("gone"); if (mag) { mag.style.transform = ""; mag = null; } };
    const enter = () => { ring.classList.remove("gone"); dot.classList.remove("gone"); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down); window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave); document.addEventListener("pointerenter", enter);
    return () => {
      cancelAnimationFrame(raf); ring.remove(); dot.remove(); document.documentElement.classList.remove("has-cursor");
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave); document.removeEventListener("pointerenter", enter);
    };
  }, []);
  return null;
}
