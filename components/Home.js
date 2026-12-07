"use client";
import { useRef, useState } from "react";
import { LOOKS, pexels, LooksGallery, Pricing } from "@/components/Landing";

const CASTS = [["girl", "Girl"], ["woman", "Woman"], ["man", "Man"], ["boy", "Boy"], ["hands", "Hands only"], ["none", "No model"]];
const RATIOS = ["9:16", "4:5", "1:1", "16:9"];
const TRY = ["Girl unboxing it on her bed, phone shot", "Man wearing it on a city street at golden hour", "Floating on a bold colour backdrop", "In hand at a sunny cafe table"];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

function Logo() {
  return <a href="/" className="h-logo" aria-label="UGC Studio home"><span className="h-mark" /><b>UGC Studio</b></a>;
}

function Composer() {
  const [file, setFile] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [cast, setCast] = useState("girl");
  const [ratio, setRatio] = useState("9:16");
  const [err, setErr] = useState("");
  const [going, setGoing] = useState(false);
  const ref = useRef(null);
  function pick(list) {
    const f = list?.[0]; if (!f) return;
    if (!ACCEPT.includes(f.type)) return setErr("Use a JPG, PNG or WebP photo.");
    setErr(""); setFile({ file: f, url: URL.createObjectURL(f) });
  }
  async function go() {
    if (!file) { setErr("Add your product photo first"); ref.current?.click(); return; }
    setGoing(true);
    const st = await import("@/lib/engine/store");
    await st.setHandoff({ product: file.file, prompt, cast, aspect: ratio }, "start");
    window.location.href = "/studio?from=home";
  }
  return (
    <div className={`h-composer ${file ? "has" : ""}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }} data-testid="home-composer">
      <div className="hc-row">
        <button type="button" className="hc-product" onClick={() => ref.current?.click()} aria-label={file ? "Replace product photo" : "Add product photo"}>
          {file ? <img src={file.url} alt="Your product" /> : <><span className="hc-plus">+</span><small>Product</small></>}
        </button>
        <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Upload your product and describe the ad. Or leave it empty and our AI creative director plans the shoot."
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") go(); }} aria-label="Describe your ad" />
        <input ref={ref} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => pick(e.target.files)} data-testid="home-photo" />
      </div>
      <div className="hc-bar">
        <div className="hc-opts">
          <label className="hc-sel"><span>Model</span><select value={cast} onChange={(e) => setCast(e.target.value)}>{CASTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="hc-seg" role="radiogroup" aria-label="Format">{RATIOS.map((r) => <button key={r} type="button" role="radio" aria-checked={ratio === r} className={ratio === r ? "on" : ""} onClick={() => setRatio(r)}>{r}</button>)}</div>
        </div>
        <button type="button" className="h-btn dark" onClick={go} disabled={going} data-testid="home-go">{going ? "Opening studio…" : "Generate free"}<span aria-hidden="true">→</span></button>
      </div>
      {err && <p className="hc-err" role="alert">{err}</p>}
      <div className="hc-try"><span>Try</span>{TRY.map((t) => <button key={t} type="button" onClick={() => setPrompt(t)}>{t}</button>)}</div>
    </div>
  );
}

function Marquee() {
  const a = LOOKS.slice(0, 8), b = LOOKS.slice(7);
  const row = (list, rev) => (
    <div className={`mq ${rev ? "rev" : ""}`}><div className="mq-track">
      {[...list, ...list].map((l, i) => <figure key={`${l.id}-${i}`} className="mq-card"><img src={pexels(l.id, 420)} alt={i < list.length ? l.t : ""} loading="lazy" /><figcaption><span>{l.g}</span>{l.t}</figcaption></figure>)}
    </div></div>
  );
  return <div className="h-marquee" aria-label="Example styles">{row(a)}{row(b, true)}</div>;
}

const FEATURES = [
  { big: true, k: "100+", t: "ad-ready images from one product photo", d: "AI photos plus feed, story, crop, colour and headline variants. Variants are made in your browser, so they never use credits." },
  { k: "Same face", t: "AI models that stay consistent", d: "Pick a girl, woman, man, boy, kid or couple. One casting photo keeps the face and body the same in every shot." },
  { k: "Exact", t: "Your real product on studio sets", d: "Seven clean sets that place your actual photo, not a redrawn copy. Unlimited and free." },
  { k: "UGC", t: "Phone-shot creator looks", d: "Selfies, in-hand demos, unboxing, mirror shots, the formats people scroll past least." },
  { k: "Video", t: "Turn photos into video ads", d: "1080p MP4 with motion, captions, music and voice, rendered in your browser." },
  { k: "Free", t: "Six AI engines, one credit system", d: "FLUX, Grok Imagine, Qwen Edit and more. When one runs out, the next takes over." },
];
const STEPS = [
  ["Upload", "One clear photo of your product. Add side or back photos for better angles."],
  ["Direct", "Pick a model and a format, or write a prompt. The AI studies your product and plans the shoot."],
  ["Post", "Download a ZIP of every image, or turn your favourites into a video ad."],
];
const COMPARE = [
  ["Cost", "Free (30 credits every 5 hours)", "Paid per creator", "Monthly subscription"],
  ["Turnaround", "Minutes", "Days to weeks", "Minutes"],
  ["Your exact product", "Yes, on studio sets", "Yes", "Usually not shown"],
  ["Same model across a shoot", "Yes", "Yes", "Avatar only"],
  ["Photos and video", "Both", "Usually video", "Video"],
  ["Unlimited variants", "Yes", "No", "No"],
];
const FAQ = [
  ["Is it really free?", "Yes. Every visitor gets 30 credits every 5 hours, no card. One standard AI image costs 1 credit. Studio shots and ad variants cost nothing. Pro and Max plans are planned but not on sale yet."],
  ["Are the models real people?", "No. Models are AI-generated, fictional people. Nobody's likeness is used, and you choose age range, look and lighting."],
  ["Will my product look exactly the same?", "Studio shots place your real photo, so they are exact. AI shots redraw the scene around your product and are checked by an AI quality step; a failed shot is fixed once automatically. Always review before you publish."],
  ["Who owns the images?", "You do. Use them in your ads and stores. AI engines have their own terms, which the app lists per engine."],
  ["Which AI powers it?", "Free tiers of Cloudflare FLUX, Vercel AI Gateway (Grok Imagine, Gemini image), Hugging Face Qwen Edit, and Gemini for product analysis. Video is rendered in your browser."],
  ["Where are my projects saved?", "In your browser. Nothing is uploaded to an account, so clearing site data removes them. Download a ZIP to keep a copy."],
];

export default function Home() {
  return (
    <div className="home">
      <header className="h-nav">
        <Logo />
        <nav aria-label="Main"><a href="#examples">Examples</a><a href="#how">How it works</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="/video">Video ads</a></nav>
        <a href="/studio" className="h-btn dark sm">Open studio</a>
      </header>

      <section className="h-hero">
        <div className="h-glow" aria-hidden="true" />
        <span className="h-pill"><i />Free · No card · 100+ images per shoot</span>
        <h1>Your product.<br />Creator-style ads <em>in minutes.</em></h1>
        <p className="h-sub">Upload one product photo. Get AI models, UGC phone shots, studio sets and video ads, ready to post on TikTok, Reels and Meta.</p>
        <Composer />
      </section>

      <Marquee />

      <section className="h-sec" id="features">
        <div className="h-head"><span className="h-eyebrow">What you get</span><h2>A full creative team in one upload</h2></div>
        <div className="bento">
          {FEATURES.map((f) => <article key={f.t} className={`bc ${f.big ? "big" : ""}`}><b className="bc-k">{f.k}</b><h3>{f.t}</h3><p>{f.d}</p></article>)}
        </div>
      </section>

      <section className="h-sec" id="how">
        <div className="h-head"><span className="h-eyebrow">How it works</span><h2>Three steps. No shoot, no studio, no creators to chase.</h2></div>
        <ol className="hsteps">{STEPS.map(([t, d], i) => <li key={t}><span className="st-n">0{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}</ol>
      </section>

      <section className="h-sec" id="examples">
        <LooksGallery onPick={() => { window.location.href = "/studio"; }} />
      </section>

      <section className="h-sec" id="compare">
        <div className="h-head"><span className="h-eyebrow">Compare</span><h2>Why brands start here</h2></div>
        <div className="cmp-wrap"><table className="cmp">
          <thead><tr><th /><th className="us">UGC Studio</th><th>Hiring creators</th><th>AI avatar apps</th></tr></thead>
          <tbody>{COMPARE.map(([k, a, b, c]) => <tr key={k}><th>{k}</th><td className="us">{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody>
        </table></div>
      </section>

      <section className="h-sec" id="pricing-wrap"><Pricing onStart={() => { window.location.href = "/studio"; }} /></section>

      <section className="h-sec" id="faq">
        <div className="h-head"><span className="h-eyebrow">FAQ</span><h2>Questions, answered</h2></div>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </section>

      <section className="h-cta">
        <h2>Your next 100 ads are one photo away.</h2>
        <a href="/studio" className="h-btn lime">Start free<span aria-hidden="true">→</span></a>
      </section>

      <footer className="h-foot">
        <Logo />
        <nav aria-label="Footer"><a href="/studio">Photoshoot</a><a href="/video">Video ads</a><a href="/pricing">Pricing</a><a href="#faq">FAQ</a></nav>
        <small>Style photos by Pexels contributors. AI models are fictional. © {new Date().getFullYear()} UGC Studio</small>
      </footer>
    </div>
  );
}
