"use client";
import { useState } from "react";

// Free-licence style references from Pexels (pexels.com/license: free to use, no attribution required; we credit anyway).
// Loaded from the Pexels CDN at runtime. They show the looks the tool creates; they are not outputs of the tool.
const px = (id, w = 640) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
export const LOOKS = [
  { id: 30473034, t: "In-hand demo", g: "UGC", ar: "2/3" },
  { id: 7801878, t: "Unboxing, phone in hand", g: "UGC", ar: "2/3" },
  { id: 1136590, t: "On the wrist", g: "On model", ar: "1/1" },
  { id: 9775166, t: "Morning routine", g: "Lifestyle", ar: "2/3" },
  { id: 6167442, t: "Marble flat lay", g: "Studio", ar: "2/3" },
  { id: 21614757, t: "Fragrance close-up", g: "On model", ar: "2/3" },
  { id: 19183478, t: "Studio portrait", g: "On model", ar: "3/4" },
  { id: 6958428, t: "Packaging reveal", g: "UGC", ar: "2/3" },
  { id: 6954601, t: "Creator review", g: "UGC", ar: "2/3" },
  { id: 2410047, t: "Lifestyle watch", g: "Lifestyle", ar: "2/3" },
  { id: 8131579, t: "Hero hold", g: "Studio", ar: "2/3" },
  { id: 14687026, t: "Evening campaign", g: "Campaign", ar: "2/3" },
  { id: 6475985, t: "Skincare portrait", g: "On model", ar: "2/3" },
  { id: 6017741, t: "At-home unboxing", g: "UGC", ar: "3/4" },
  { id: 2056864, t: "Street footwear", g: "Lifestyle", ar: "3/4" },
];
export const HERO = [LOOKS[0], LOOKS[5], LOOKS[3], LOOKS[2]];
export const pexels = px;

export function HeroMosaic() {
  return (
    <div className="mosaic photo">
      {HERO.map((l, i) => (
        <figure key={l.id} className={`sc sc${i}`}>
          <img src={px(l.id, 520)} alt={l.t} loading="eager" />
          <figcaption><b>{l.g}</b><span>{l.t}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

export function LooksGallery({ onPick }) {
  const [f, setF] = useState("All");
  const groups = ["All", ...new Set(LOOKS.map((l) => l.g))];
  const list = LOOKS.filter((l) => f === "All" || l.g === f);
  return (
    <section className="looks" aria-labelledby="looks-h">
      <div className="sect-head">
        <div><span className="eyebrow">Looks you can shoot</span><h2 id="looks-h">Models, hands, homes and studios. Pick a style, keep your product.</h2></div>
        <div className="tabs" role="tablist">{groups.map((g) => <button key={g} type="button" role="tab" aria-selected={f === g} className={f === g ? "on" : ""} onClick={() => setF(g)}>{g}</button>)}</div>
      </div>
      <div className="looks-grid">
        {list.map((l) => (
          <figure key={l.id} className="look" style={{ aspectRatio: l.ar }}>
            <img src={px(l.id)} alt={l.t} loading="lazy" />
            <figcaption><span className="look-g">{l.g}</span><b>{l.t}</b></figcaption>
            {onPick && <button type="button" className="look-use" onClick={() => onPick(l)}>Use this look</button>}
          </figure>
        ))}
      </div>
      <p className="credit">Style reference photos from <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a> (free licence). Your shoot is generated around your own product.</p>
    </section>
  );
}

const PLANS = [
  { id: "free", name: "Free", price: [0, 0], tag: "Available now", cta: "Start free", live: true,
    blurb: "Everything you need to shoot and post, with a fair-use limit.",
    feats: [
      ["30 credits every 5 hours", "Refills automatically, no card"],
      ["All free AI engines", "FLUX, Grok Imagine, Qwen Edit, Gemini, auto-switch when one runs out"],
      ["Unlimited studio shots", "Your exact product on 7 sets, no AI, no credits"],
      ["Unlimited ad variants", "Feed, story, crops, colour grades, headlines"],
      ["AI models of any kind", "Woman, man, girl, boy, kid, couple, same face across the shoot"],
      ["Video ads up to 10 s", "1080p MP4 with music and voice, made in your browser"],
      ["ZIP download, saved projects", "Projects stay in this browser"],
    ] },
  { id: "pro", name: "Pro", price: [12, 9], tag: "Coming soon", cta: "Coming soon", featured: true,
    blurb: "For sellers and creators posting every day.",
    feats: [
      ["1,500 credits a month", "No 5-hour wait"],
      ["Premium engines", "Higher-fidelity models, sharper faces and labels"],
      ["2K exports, no compression", ""],
      ["Model library", "Save your own models and reuse the same face across products"],
      ["Brand kit", "Logo, fonts and colours on every ad"],
      ["Video ads up to 30 s", "Extra voices and caption styles"],
      ["Cloud projects", "Sync across devices"],
    ] },
  { id: "max", name: "Max", price: [29, 23], tag: "Coming soon", cta: "Coming soon",
    blurb: "For brands, agencies and catalogues at scale.",
    feats: [
      ["5,000 credits a month", "Plus top-ups when you need them"],
      ["Everything in Pro", ""],
      ["4K exports", ""],
      ["Bulk catalogue runs", "Shoot a whole product list in one go"],
      ["Team of 3", "Shared brand kits and projects"],
      ["Store import", "Pull products from Shopify or a CSV"],
      ["Priority queue and support", ""],
    ] },
];

export function Pricing({ onStart }) {
  const [yearly, setYearly] = useState(false);
  return (
    <section className="pricing" id="pricing" aria-labelledby="pricing-h" data-testid="pricing">
      <div className="sect-head center">
        <span className="eyebrow">Pricing</span>
        <h2 id="pricing-h">Free today. Bigger plans when you need them.</h2>
        <div className="bill" role="radiogroup" aria-label="Billing period">
          <button type="button" role="radio" aria-checked={!yearly} className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" role="radio" aria-checked={yearly} className={yearly ? "on" : ""} onClick={() => setYearly(true)}>Yearly <span>save 25%</span></button>
        </div>
      </div>
      <div className="plans">
        {PLANS.map((p) => {
          const price = p.price[yearly ? 1 : 0];
          return (
            <article key={p.id} className={`plan ${p.featured ? "featured" : ""} ${p.live ? "live" : ""}`} data-testid={`plan-${p.id}`}>
              <div className="plan-top"><b>{p.name}</b><span className={`plan-tag ${p.live ? "on" : ""}`}>{p.tag}</span></div>
              <div className="plan-price"><span className="cur">$</span><span className="amt">{price}</span><span className="per">{price ? `/ month${yearly ? ", billed yearly" : ""}` : "forever"}</span></div>
              <p className="plan-blurb">{p.blurb}</p>
              <button type="button" className={`plan-cta ${p.live ? "go" : ""}`} disabled={!p.live} onClick={p.live ? onStart : undefined}>{p.cta}</button>
              <ul>
                {p.feats.map(([a, b]) => <li key={a}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span><b>{a}</b>{b && <small>{b}</small>}</span></li>)}
              </ul>
            </article>
          );
        })}
      </div>
      <p className="credit center">Prices in USD and subject to change. Pro and Max are not on sale yet; the Free plan never asks for a card.</p>
    </section>
  );
}
