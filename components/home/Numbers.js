"use client";
import { useEffect, useRef, useState } from "react";
import { px, U } from "./media";

// "By the numbers": a big photo with stacked type, honest product numbers that count up, and a moving chip rail.
const STATS = [
  ["100", "+", "Images from one product photo", "lime"],
  ["5", "", "Free AI models, picked automatically", "sky"],
  ["30", "", "Free credits every 5 hours", "amber"],
  ["0", "", "Cards, watermarks or subscriptions", "pink"],
];
const CHIPS = ["Same-face models", "QA on every image", "Exact product, label true", "Video ads in your browser", "Covers and headlines", "4:5 · 9:16 · 1:1", "No watermark", "ZIP download"];

function Count({ to, on }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) return;
    const n = Number(to);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || n === 0) { setV(n); return; }
    let raf, t0;
    const step = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / 1400); setV(Math.round(n * (1 - Math.pow(1 - k, 4)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, to]);
  return <>{v}</>;
}

export default function Numbers() {
  const box = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(box.current); return () => io.disconnect();
  }, []);
  return (
    <div className="bn" ref={box} data-testid="numbers">
      <div className="bn-grid">
        <figure className="bn-photo" data-tilt="6">
          <img src={px(U.holdBottle, 900)} alt="A model holding the product, shot for an ad" loading="lazy" />
          <figcaption><span>Real products.</span><span>Real sets.</span><span>Really fast.</span></figcaption>
        </figure>
        <div className="bn-card">
          <span className="bn-pill">By the numbers</span>
          <ol>{STATS.map(([n, suf, t, tone]) => <li key={t}><b><Count to={n} on={on} /><em className={tone}>{suf}</em></b><span>{t}</span></li>)}</ol>
        </div>
      </div>
      <div className="bn-rail" aria-hidden="true"><div>{[0, 1].map((k) => <span key={k}>{CHIPS.map((c) => <i key={c}>✦ {c}</i>)}</span>)}</div></div>
    </div>
  );
}
