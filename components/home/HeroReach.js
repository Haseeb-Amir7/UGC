"use client";
import { useEffect, useState } from "react";
import { px, U } from "./media";

// Hero stage: a real hand reaches for a stack of real product shots. The front card
// cycles through categories; when the visitor picks their own photo it takes the front.
const DECK = [
  { id: U.budsCase, k: "Earbuds", f: "Studio · 4:5" },
  { id: U.phonesYellow, k: "Headphones", f: "Colour set · 1:1" },
  { id: U.shoeBeige, k: "Sneakers", f: "Campaign · 4:5" },
  { id: U.perfOrange, k: "Fragrance", f: "Still life · 9:16" },
  { id: U.serum, k: "Skincare", f: "Studio · 4:5" },
  { id: U.watchRound, k: "Watch", f: "Lifestyle · 4:5" },
];

export default function HeroReach() {
  const [i, setI] = useState(0);
  const [mine, setMine] = useState(null);
  useEffect(() => {
    const onP = (e) => { if (e.detail?.url) setMine(e.detail.url); };
    window.addEventListener("lumio:product", onP);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = reduce ? null : setInterval(() => setI((n) => (n + 1) % DECK.length), 2600);
    return () => { window.removeEventListener("lumio:product", onP); if (t) clearInterval(t); };
  }, []);
  const order = DECK.map((_, k) => (k - i + DECK.length) % DECK.length);
  return (
    <div className="hr" data-testid="hero-reach" aria-label="A real hand reaching for real product photos">
      <div className="hr-glow" aria-hidden="true" />
      <div className="hr-hand" aria-hidden="true"><img src={px(U.handReach, 1400)} alt="" fetchPriority="high" /></div>
      <span className="hr-spark" aria-hidden="true" />
      <div className="hr-deck" data-testid="hero-cover">
        {DECK.map((d, k) => (
          <figure key={d.id} className="hr-card" style={{ "--o": order[k] }} aria-hidden={order[k] !== 0}>
            <img src={px(d.id, 640)} alt={`${d.k} product shot`} loading={k < 2 ? "eager" : "lazy"} />
            <figcaption><b>{d.k}</b><span>{d.f}</span></figcaption>
          </figure>
        ))}
        {mine && (
          <figure className="hr-card mine" style={{ "--o": 0 }}>
            <img src={mine} alt="Your product" />
            <figcaption><b>Your product</b><span>Ready for the shoot</span></figcaption>
          </figure>
        )}
        <span className="hr-qa" aria-hidden="true">QA ✓ label match</span>
      </div>
      <div className="hr-tags" aria-hidden="true"><span>Studio</span><span>On model</span><span>UGC</span><span>Video</span></div>
    </div>
  );
}
