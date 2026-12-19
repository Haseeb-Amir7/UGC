"use client";
import { useRef } from "react";
import { px, U } from "./media";
import { usePinProgress } from "@/components/fx/pin";

// "By the numbers" as a cinematic reel: the section pins, full-bleed product shots glide
// past in 3D cover-flow, and each number counts up as its frame reaches the centre.
const STATS = [
  { n: 100, suf: "+", t: "Images from one product photo", img: U.holdBottle, alt: "Hands holding a dropper bottle", k: "Skincare · in hand" },
  { n: 5, suf: "", t: "Free AI models, picked automatically", img: U.phonesYellow, alt: "Headphones on yellow", k: "Headphones · colour set" },
  { n: 30, suf: "", t: "Free credits every 5 hours", img: U.watchRound, alt: "Smartwatch on a dark table", k: "Watch · night light" },
  { n: 0, suf: "", t: "Cards, watermarks or subscriptions", img: U.shoeBeige, alt: "Sneaker on an orange set", k: "Sneakers · campaign" },
];

export default function Numbers() {
  const box = useRef(null);
  const nums = useRef([]);
  usePinProgress(box, (p) => {
    const el = box.current; if (!el) return;
    const pos = p * (STATS.length - 1);
    el.style.setProperty("--p", p.toFixed(4));
    el.querySelectorAll(".sr-card").forEach((c, i) => {
      const d = i - pos, ad = Math.min(2, Math.abs(d));
      c.style.setProperty("--d", d.toFixed(3)); c.style.setProperty("--ad", ad.toFixed(3));
      const k = Math.max(0, 1 - ad * 1.6), s = STATS[i];
      if (nums.current[i]) nums.current[i].textContent = String(Math.round(s.n * (1 - Math.pow(1 - k, 3))));
    });
  });
  return (
    <div className="sr" ref={box} data-testid="numbers">
      <div className="sr-pin">
        <div className="sr-head"><span className="ed-kicker">By the numbers</span><b>Real products. Real sets. <i>Really fast.</i></b></div>
        <div className="sr-stage">
          {STATS.map((s, i) => (
            <figure className="sr-card" key={s.t} style={{ "--d": i, "--ad": Math.min(2, i) }}>
              <img src={px(s.img, 1100)} alt={s.alt} loading="lazy" />
              <div className="sr-shade" aria-hidden="true" />
              <figcaption>
                <span className="sr-k">{s.k}</span>
                <b><span ref={(e) => (nums.current[i] = e)}>{i === 0 ? s.n : 0}</span><em>{s.suf}</em></b>
                <p>{s.t}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="sr-dots" aria-hidden="true">{STATS.map((s, i) => <i key={i} style={{ "--i": i }} />)}</div>
      </div>
    </div>
  );
}
