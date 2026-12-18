"use client";
import { useEffect, useRef, useState } from "react";
import { px, P, OIL, TUB } from "./media";

// "The gallery": a 3D ring of shots. Scrolling turns it, dragging spins it with inertia,
// the front frame lifts and names itself. A soft reflection sits on the floor.
const SHOTS = [
  [OIL.moss, "Moss & wood", "Studio set"], [TUB.hold, "Same face", "On model"], [P.watchWrist, "On the wrist", "Watch"],
  [OIL.silk, "Silk", "Studio set"], [P.coffeeHand, "Morning pour", "UGC"], [P.bagWoman, "Street style", "On model"],
  [OIL.florals, "Dried florals", "Studio set"], [P.lipModel, "Close-up", "Beauty"], [P.sunniesWoman, "Golden hour", "On model"],
  [OIL.vanity, "Vanity", "Studio set"], [TUB.hug, "In hand", "UGC"], [P.phonesTrench, "City walk", "Lifestyle"],
];

export default function Carousel3D() {
  const ring = useRef(null), box = useRef(null);
  const [front, setFront] = useState(0);
  useEffect(() => {
    const el = box.current, r = ring.current;
    if (!el || !r) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = SHOTS.length, step = 360 / N;
    let angle = 0, vel = 0, drag = null, raf = 0, visible = false, lastFront = -1, scrollBase = 0;
    const scrollAngle = () => { const b = el.getBoundingClientRect(); return ((window.innerHeight - b.top) / (window.innerHeight + b.height)) * -150; };
    function paint() {
      const total = angle + scrollBase;
      r.style.transform = `translateZ(calc(var(--R) * -1)) rotateY(${total.toFixed(2)}deg)`;
      const f = ((Math.round(-total / step) % N) + N) % N;
      if (f !== lastFront) { lastFront = f; setFront(f); }
    }
    function loop() {
      raf = 0;
      if (!drag) { angle += vel; vel *= 0.94; if (!reduce && Math.abs(vel) < 0.02) angle -= 0.04; }
      scrollBase = reduce ? 0 : scrollAngle();
      paint();
      if (visible) raf = requestAnimationFrame(loop);
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "100px" });
    io.observe(el);
    const down = (e) => { drag = { x: e.clientX, a: angle, t: performance.now(), lx: e.clientX }; el.setPointerCapture(e.pointerId); el.classList.add("grab"); };
    const move = (e) => { if (!drag) return; angle = drag.a + (e.clientX - drag.x) * 0.25; vel = (e.clientX - drag.lx) * 0.25; drag.lx = e.clientX; };
    const up = () => { drag = null; el.classList.remove("grab"); };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    const key = (e) => { if (e.key === "ArrowLeft") vel += 1.6; if (e.key === "ArrowRight") vel -= 1.6; };
    el.addEventListener("keydown", key);
    paint();
    return () => { cancelAnimationFrame(raf); io.disconnect(); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("keydown", key); };
  }, []);
  return (
    <div className="c3" ref={box} tabIndex={0} aria-label="3D gallery of example shots. Drag or use the arrow keys to spin." data-testid="carousel3d">
      <div className="c3-stage">
        <div className="c3-ring" ref={ring}>
          {SHOTS.map(([id, t, k], i) => (
            <figure key={id} className={`c3-card ${i === front ? "front" : ""}`} style={{ "--a": `${(360 / SHOTS.length) * i}deg` }}>
              <img src={px(id, 520)} alt={`${k}: ${t}`} loading="lazy" draggable="false" />
              <figcaption><span>{k}</span><b>{t}</b></figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="c3-hint" aria-hidden="true"><i>←</i> Drag to spin <i>→</i></div>
    </div>
  );
}
