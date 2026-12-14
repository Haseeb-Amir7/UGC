"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { LOOKS, pexels, LooksGallery, Pricing } from "@/components/Landing";
import Phone, { CLIPS } from "@/components/home/Phone";

const HeroGL = dynamic(() => import("@/components/home/HeroGL"), { ssr: false });
const Stage3D = dynamic(() => import("@/components/home/Stage3D"), { ssr: false });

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
        <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Drop your product photo and describe the ad. Or leave it empty and the AI creative director plans the shoot."
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") go(); }} aria-label="Describe your ad" />
        <input ref={ref} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => pick(e.target.files)} data-testid="home-photo" />
      </div>
      <div className="hc-bar">
        <div className="hc-opts">
          <label className="hc-sel"><span>Model</span><select value={cast} onChange={(e) => setCast(e.target.value)}>{CASTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="hc-seg" role="radiogroup" aria-label="Format">{RATIOS.map((r) => <button key={r} type="button" role="radio" aria-checked={ratio === r} className={ratio === r ? "on" : ""} onClick={() => setRatio(r)}>{r}</button>)}</div>
        </div>
        <button type="button" className="h-btn dark magnetic" onClick={go} disabled={going} data-testid="home-go">{going ? "Opening studio…" : "Generate free"}<span aria-hidden="true">→</span></button>
      </div>
      {err && <p className="hc-err" role="alert">{err}</p>}
      <div className="hc-try"><span>Try</span>{TRY.map((t) => <button key={t} type="button" onClick={() => setPrompt(t)}>{t}</button>)}</div>
    </div>
  );
}

// 3D fan of phones that follows the mouse (desktop) and becomes a swipe row on phones
function PhoneStage() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(pointer: coarse)").matches) return;
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const move = (e) => { const r = el.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2; if (!raf) raf = requestAnimationFrame(tick); };
    const tick = () => { x += (tx - x) * 0.08; y += (ty - y) * 0.08; el.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`); el.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`); raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(tick) : 0; };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="stage" ref={ref} aria-label="Example ads">
      <div className="stage-rig">
        <Phone clip={CLIPS[1]} className="p-left" lazy={false} />
        <Phone clip={CLIPS[0]} className="p-mid" lazy={false} />
        <Phone clip={CLIPS[2]} className="p-right" lazy={false} />
        <div className="chip-float f1"><span className="dot" />AI model · same face</div>
        <div className="chip-float f2"><b>+32</b> ad variants</div>
        <div className="chip-float f3"><span className="ok">✓</span> QA 9/10 product match</div>
      </div>
    </div>
  );
}

// pinned 3D studio: a real-time product on a turntable; scrolling walks through the shoot
const BEATS = [
  ["Your product, on set", "Drop one photo. We read the label, shape and colours so the product stays yours."],
  ["Lit like a real studio", "Soft key light, real shadows and reflections, close-ups that show the detail."],
  ["Every angle covered", "Front, side, top-down and in-hand shots with one consistent model."],
  ["Ready to post", "Covers, feed and story crops and video ads for TikTok, Reels and Meta."],
];
function StudioStage() {
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);
  const ref = useRef(null);
  useEffect(() => { // mount WebGL only when the section is near
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect(); } }, { rootMargin: "60% 0px" });
    io.observe(ref.current); return () => io.disconnect();
  }, []);
  return (
    <section className="st" data-stage ref={ref} id="stage" aria-label="The studio in 3D">
      <div className="st-pin">
        <div className="st-canvas">{show && <Stage3D onStep={setStep} />}</div>
        <div className="st-hud" aria-hidden="true"><span className="mono-cap">Live 3D</span><span className="mono-cap">Drag your cursor to orbit</span></div>
        <div className="st-copy">
          <span className="h-eyebrow">The studio</span>
          <h2>One photo in. <span className="serif">A whole shoot</span> out.</h2>
          <ol className="st-steps">{BEATS.map(([t, d], i) => <li key={t} className={i === step ? "on" : ""}><span>0{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}</ol>
        </div>
        <div className="st-meter" aria-hidden="true">{BEATS.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      </div>
    </section>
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

// pinned scroll story: one phone, four stages
const STORY = [
  ["Upload one photo", "Any product, any background. Add a side or back photo for more accurate angles."],
  ["The AI studies it", "Category, label text, colours and materials become a creative brief and a shoot plan."],
  ["A whole shoot appears", "Studio sets with your exact product, AI models with one consistent face, lifestyle and UGC."],
  ["Post it as an ad", "Feed, story and video versions with captions, ready for TikTok, Reels and Meta."],
];
function Story() {
  const [step, setStep] = useState(0);
  const sec = useRef(null);
  useEffect(() => {
    let st;
    (async () => {
      const { gsap } = await import("gsap"); const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      gsap.registerPlugin(ScrollTrigger);
      st = ScrollTrigger.create({ trigger: sec.current, start: "top top", end: "bottom bottom", onUpdate: (s) => setStep(Math.min(3, Math.floor(s.progress * 4))) });
    })();
    return () => st?.kill();
  }, []);
  const shots = [LOOKS[0], LOOKS[3], LOOKS[6], LOOKS[2], LOOKS[10], LOOKS[8]];
  return (
    <section className="story" ref={sec} id="how" aria-label="How it works">
      <div className="story-pin">
        <div className="story-text">
          <span className="h-eyebrow">How it works</span>
          <h2>From one photo to a full campaign</h2>
          <ol>{STORY.map(([t, d], i) => <li key={t} className={i === step ? "on" : i < step ? "done" : ""}><span>0{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}</ol>
        </div>
        <div className="story-visual">
          <div className={`sv-phone s${step}`}>
            <div className="sv-l l0"><div className="sv-prod"><img src={pexels(6167442, 500)} alt="" /><span>product.jpg</span></div></div>
            <div className="sv-l l1"><div className="sv-brief"><b>Creative brief</b><span><i>Category</i>Skincare</span><span><i>Label</i>“SERUM”</span><span><i>Colours</i>amber, black</span><span><i>Plan</i>UGC · lifestyle · studio</span><div className="sv-scan" /></div></div>
            <div className="sv-l l2"><div className="sv-grid">{shots.map((l, i) => <img key={l.id} src={pexels(l.id, 260)} alt="" style={{ transitionDelay: `${i * 70}ms` }} />)}</div></div>
            <div className="sv-l l3"><Phone clip={CLIPS[5]} className="inner" /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function VideoWall() {
  return (
    <section className="h-sec wall" id="ads">
      <div className="h-head"><span className="h-eyebrow">Ads</span><h2>Ads that feel like a <span className="serif">creator</span> made them</h2><p className="h-lede">Phone-shot looks, real-feeling people and your product front and centre. These clips show the style; your ads are generated around your own product.</p></div>
      <div className="wall-row" tabIndex={0} aria-label="Example ad styles, scroll sideways">
        {CLIPS.slice(3).map((c, i) => <div key={c.id} className="wall-item" style={{ "--d": `${i * 0.12}s` }}><Phone clip={c} /><span className="wall-tag">{c.tag}</span></div>)}
      </div>
      <p className="credit center">Creator footage from <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a> (free licence), shown as style references.</p>
    </section>
  );
}

const FEATURES = [
  { big: true, k: "100+", t: "ad-ready images from one product photo", d: "AI photos plus feed, story, crop, colour and headline variants. Variants are made in your browser, so they never use credits." },
  { k: "Same face", t: "AI models that stay consistent", d: "Pick a girl, woman, man, boy, kid or couple. One casting photo keeps the face the same in every shot." },
  { k: "Exact", t: "Your real product on studio sets", d: "Seven clean sets that place your actual photo, not a redrawn copy. Unlimited and free." },
  { k: "UGC", t: "Phone-shot creator looks", d: "Selfies, in-hand demos, unboxing and mirror shots, the formats people stop scrolling for." },
  { k: "Video", t: "Turn photos into video ads", d: "1080p MP4 with motion, captions, music and voice, rendered in your browser." },
  { k: "Free", t: "Five AI engines, one credit system", d: "FLUX, Grok Imagine, Qwen Edit and more. When one runs out, the next one takes over automatically." },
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
  ["Are the models real people?", "No. Models are AI-generated, fictional people. You choose age range, look and lighting. The creator clips on this page are stock footage shown as style examples."],
  ["Will my product look exactly the same?", "Studio shots place your real photo, so they are exact. AI shots redraw the scene around your product and an AI quality check compares every image with your photo; a weak image is fixed once automatically. Always review before you publish."],
  ["Why is an image sometimes slow?", "The AI engines run on free tiers. When they are busy, an image can take a minute instead of a few seconds. The studio shows how long it has been waiting, and nothing is charged for a failed image."],
  ["Who owns the images?", "You do. Use them in your ads and stores. Each AI engine has its own terms, listed in the app."],
  ["Can I install it like an app?", "Yes. On your phone open the site, then choose Add to Home Screen (Safari) or Install app (Chrome)."],
];

export default function Home() {
  const root = useRef(null);
  useEffect(() => {
    let lenis, ctx, raf;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]);
      gsap.registerPlugin(ScrollTrigger);
      if (!reduce) {
        lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
        lenis.on("scroll", ScrollTrigger.update);
        const loop = (t) => { lenis.raf(t); raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);
        document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { const id = a.getAttribute("href"); if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -80 }); } }));
      }
      ctx = gsap.context(() => {
        if (reduce) return;
        gsap.from(".h-hero .w", { yPercent: 110, opacity: 0, duration: 0.9, ease: "power4.out", stagger: 0.06, delay: 0.1 });
        gsap.from([".h-pill", ".h-sub", ".h-composer"], { y: 24, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 0.35 });
        gsap.from(".stage .phone", { y: 80, opacity: 0, rotateY: 0, duration: 1.2, ease: "power3.out", stagger: 0.12, delay: 0.4 });
        gsap.to(".stage-rig", { yPercent: -12, ease: "none", scrollTrigger: { trigger: ".h-hero", start: "top top", end: "bottom top", scrub: true } });
        gsap.to(".scroll-bar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
        gsap.utils.toArray(".h-head h2").forEach((el) => gsap.from(el, { clipPath: "inset(0 0 100% 0)", yPercent: 30, duration: 1.1, ease: "power4.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
        const skew = gsap.quickTo(".mq", "skewX", { duration: 0.5, ease: "power3" });
        ScrollTrigger.create({ onUpdate: (st) => skew(gsap.utils.clamp(-8, 8, st.getVelocity() / -300)) });
        gsap.utils.toArray(".mq-card").forEach((el) => gsap.fromTo(el, { rotateY: -14, transformPerspective: 900 }, { rotateY: 14, transformPerspective: 900, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } }));
        gsap.from(".faq details", { y: 24, opacity: 0, stagger: 0.07, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".faq", start: "top 85%" } });
        gsap.from(".cmp tbody tr", { x: -30, opacity: 0, stagger: 0.06, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".cmp", start: "top 85%" } });
        gsap.utils.toArray(".reveal").forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } }));
        gsap.utils.toArray(".bento .bc").forEach((el, i) => gsap.from(el, { y: 50, opacity: 0, rotateX: 8, duration: 0.8, ease: "power3.out", delay: (i % 3) * 0.08, scrollTrigger: { trigger: el, start: "top 88%" } }));
        gsap.from(".wall-item", { y: 90, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".wall-row", start: "top 85%" } });
        gsap.to(".h-cta-inner", { scale: 1, ease: "none", scrollTrigger: { trigger: ".h-cta", start: "top bottom", end: "center center", scrub: true } });
      }, root);
    })();
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); ctx?.revert(); };
  }, []);
  // tilt on hover for feature cards (pointer devices only)
  const tilt = (e) => { const el = e.currentTarget, r = el.getBoundingClientRect(); el.style.setProperty("--mx", `${e.clientX - r.left}px`); el.style.setProperty("--my", `${e.clientY - r.top}px`); el.style.setProperty("--tx", `${((e.clientY - r.top) / r.height - 0.5) * -6}deg`); el.style.setProperty("--ty", `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`); };
  const untilt = (e) => { e.currentTarget.style.setProperty("--tx", "0deg"); e.currentTarget.style.setProperty("--ty", "0deg"); };
  const words = (s) => s.split(" ").map((w, i, all) => <span key={i}><span className="wm"><span className="w">{w}</span></span>{i < all.length - 1 ? " " : ""}</span>);

  return (
    <div className="home" ref={root}>
      <div className="scroll-bar" aria-hidden="true" />
      <header className="h-nav">
        <Logo />
        <nav aria-label="Main"><a href="/dashboard">Dashboard</a><a href="#stage">Studio</a><a href="#how">How it works</a><a href="#ads">Ads</a><a href="#examples">Examples</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></nav>
        <a href="/studio" className="h-btn dark sm magnetic">Open studio</a>
      </header>

      <section className="h-hero">
        <HeroGL />
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="h-pill"><i />Free · No card · 100+ images per shoot</span>
            <h1>{words("Your product.")}<br />{words("Creator-style ads")}{" "}<em>{words("in minutes.")}</em></h1>
            <p className="h-sub">Upload one product photo. Get AI models, UGC phone shots, studio sets and video ads, ready for TikTok, Reels and Meta.</p>
            <Composer />
          </div>
          <PhoneStage />
        </div>
      </section>

      <Marquee />

      <StudioStage />

      <Story />

      <VideoWall />

      <section className="h-sec" id="features">
        <div className="h-head reveal"><span className="h-eyebrow">What you get</span><h2>A full creative team in <span className="serif">one upload</span></h2></div>
        <div className="bento">
          {FEATURES.map((f) => <article key={f.t} className={`bc ${f.big ? "big" : ""}`} onPointerMove={tilt} onPointerLeave={untilt}><b className="bc-k">{f.k}</b><h3>{f.t}</h3><p>{f.d}</p></article>)}
        </div>
      </section>

      <section className="h-sec" id="examples">
        <div className="reveal"><LooksGallery onPick={() => { window.location.href = "/studio"; }} /></div>
      </section>

      <section className="h-sec" id="compare">
        <div className="h-head reveal"><span className="h-eyebrow">Compare</span><h2>Why brands start here</h2></div>
        <div className="cmp-wrap reveal"><table className="cmp">
          <thead><tr><th /><th className="us">UGC Studio</th><th>Hiring creators</th><th>AI avatar apps</th></tr></thead>
          <tbody>{COMPARE.map(([k, a, b, c]) => <tr key={k}><th>{k}</th><td className="us">{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody>
        </table></div>
      </section>

      <section className="h-sec reveal" id="pricing-wrap"><Pricing onStart={() => { window.location.href = "/studio"; }} /></section>

      <section className="h-sec" id="faq">
        <div className="h-head reveal"><span className="h-eyebrow">FAQ</span><h2>Questions, answered</h2></div>
        <div className="faq reveal">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </section>

      <section className="h-cta">
        <div className="h-cta-inner">
          <div className="cta-phones" aria-hidden="true">{CLIPS.slice(6, 9).map((c) => <Phone key={c.id} clip={c} />)}</div>
          <h2>Your next 100 ads are <span className="serif">one photo</span> away.</h2>
          <a href="/studio" className="h-btn lime magnetic">Start free<span aria-hidden="true">→</span></a>
        </div>
      </section>

      <footer className="h-foot">
        <Logo />
        <nav aria-label="Footer"><a href="/studio">Photoshoot</a><a href="/video">Video ads</a><a href="/pricing">Pricing</a><a href="#faq">FAQ</a></nav>
        <small>Style photos and clips by Pexels contributors. AI models are fictional. © {new Date().getFullYear()} UGC Studio</small>
      </footer>
    </div>
  );
}
