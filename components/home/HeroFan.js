"use client";
import { useEffect, useRef, useState } from "react";
import { Cover } from "./Issue";
import { FEED } from "./Phone";
import { px, P, OIL, TUB } from "./media";

// The photo chip that sits inside the headline: products swap like a slot machine.
const CHIP = [OIL.product, TUB.still, P.watchWrist, P.coffeePack, P.lipsRow, P.serumWhite];
export function PhotoChip() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % CHIP.length), 1700);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="hz-chip" aria-hidden="true">
      {CHIP.map((id, n) => <img key={id} src={px(id, 220)} alt="" className={n === i ? "on" : n === (i + CHIP.length - 1) % CHIP.length ? "out" : ""} />)}
    </span>
  );
}

function Reel({ c, cls }) {
  const v = useRef(null);
  useEffect(() => {
    const el = v.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { threshold: 0.3 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <div className={`hz-slot ${cls}`}><figure className="hz-card reel" data-tilt="12">
      <video ref={v} src={c.s} muted loop playsInline preload="none" aria-label={`Example ad: ${c.caption}`} />
      <span className="hz-handle"><i />@{c.tag.toLowerCase().replace(/\W+/g, "")}.brand</span>
      <figcaption>{c.caption}</figcaption>
    </figure></div>
  );
}

// The fan of cards under the hero: real ad clips, two stat cards and the live cover in the middle.
export default function HeroFan() {
  return (
    <div className="hz-fan" data-testid="hero-fan">
      <Reel c={FEED[0]} cls="f1" />
      <Reel c={FEED[2]} cls="f2" />
      <div className="hz-slot f3"><div className="hz-card stat lime" data-tilt="12">
        <span className="hz-stat-k">From one photo</span>
        <b>100+</b>
        <p>ads per shoot</p>
        <div className="hz-thumbs">{[OIL.moss, TUB.hold, OIL.silk, OIL.florals].map((id) => <img key={id} src={px(id, 120)} alt="" />)}</div>
      </div></div>
      <div className="hz-slot f4"><div className="hz-card cover" data-tilt="8"><Cover live /></div></div>
      <div className="hz-slot f5"><div className="hz-card stat ink" data-tilt="12">
        <span className="hz-stat-k">Free AI models</span>
        <b>5</b>
        <div className="hz-pills">{["DeepSeek", "Gemini", "GPT-oss", "FLUX", "Qwen"].map((t) => <span key={t}>{t}</span>)}</div>
      </div></div>
      <Reel c={FEED[5]} cls="f6" />
      <Reel c={FEED[9]} cls="f7" />
    </div>
  );
}
