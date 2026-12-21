"use client";
import { useEffect, useRef, useState } from "react";
import { Pricing } from "@/components/Landing";
import { FEED } from "@/components/home/Phone";
import StudioDemo from "@/components/home/StudioDemo";
import BeforeAfter from "@/components/home/BeforeAfter";
import Issue, { Cover } from "@/components/home/Issue";
import ContactSheet from "@/components/home/ContactSheet";
import Contents from "@/components/home/Contents";
import Tunnel from "@/components/home/Tunnel";
import CleanupPromo from "@/components/home/CleanupPromo";
import HeroReach from "@/components/home/HeroReach";
import Numbers from "@/components/home/Numbers";
import PhoneInHand from "@/components/home/PhoneInHand";
import Manifesto from "@/components/home/Manifesto";
import { splitChars, splitWords } from "@/components/fx/split";
import { px, P, U, OIL, TUB } from "@/components/home/media";


const CASTS = [["girl", "Girl"], ["woman", "Woman"], ["man", "Man"], ["boy", "Boy"], ["hands", "Hands only"], ["none", "No model"]];
const RATIOS = ["9:16", "4:5", "1:1", "16:9"];
const TRY = ["Girl unboxing it on her bed, phone shot", "Man wearing it on a city street at golden hour", "Floating on a bold colour backdrop", "In hand at a sunny cafe table"];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

function Logo() {
  return <a href="/" className="h-logo" aria-label="Lumio home"><img src="/lumio-mark.svg" alt="" width="30" height="30" className="lm-mark" /><b className="lm-word">Lumio</b></a>;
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
    const url = URL.createObjectURL(f);
    setErr(""); setFile({ file: f, url });
    window.dispatchEvent(new CustomEvent("lumio:product", { detail: { url } })); // the hero cover becomes theirs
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
        <button type="button" className="ed-go magnetic" onClick={go} disabled={going} data-testid="home-go">{going ? "Opening studio…" : "Generate free"}<span aria-hidden="true">→</span></button>
      </div>
      {err && <p className="hc-err" role="alert">{err}</p>}
      <div className="hc-try"><span>Try</span>{TRY.map((t) => <button key={t} type="button" onClick={() => setPrompt(t)}>{t}</button>)}</div>
    </div>
  );
}

// ad wall: real vertical clips, filter by category, hover or tap to play with sound off
const CATS = ["All", "Beauty", "Fashion", "Food", "Lifestyle"];
const CAT_OF = { Skincare: "Beauty", Serum: "Beauty", Makeup: "Beauty", Lipstick: "Beauty", Beauty: "Beauty", "Self-care": "Beauty", Natural: "Beauty", Fragrance: "Beauty",
  Footwear: "Fashion", Fashion: "Fashion", Streetwear: "Fashion", Menswear: "Fashion", Apparel: "Fashion", Jewelry: "Fashion", Running: "Fashion",
  Coffee: "Food", Wellness: "Food", Unboxing: "Lifestyle", Audio: "Lifestyle", Retail: "Lifestyle", Gifting: "Lifestyle", "Small brand": "Lifestyle" };
function WallCard({ c, i }) {
  const v = useRef(null);
  useEffect(() => {
    const el = v.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio > 0.6) el.play().catch(() => {}); else el.pause(); }, { threshold: [0, 0.6, 1] });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <figure className="aw-card" style={{ "--i": i }} data-tilt="10">
      <video ref={v} src={c.s} muted loop playsInline preload="none" aria-label={`Example ad: ${c.caption}`} />
      <span className="aw-tag">{c.tag}</span>
      <figcaption className="ft-cap"><b>@yourbrand</b><p>{c.caption}</p><i>{c.cta} ›</i></figcaption>
    </figure>
  );
}
function VideoWall() {
  const [cat, setCat] = useState("All");
  const list = FEED.filter((c) => cat === "All" || CAT_OF[c.tag] === cat);
  return (
    <section className="ed-sec wall" id="ads">
      <div className="ed-head"><span className="ed-kicker">Styles</span><h2>Ads that feel like<br /><i>a creator made them.</i></h2><p>Phone-shot looks, real-feeling people and the product front and centre. These clips show the style; your ads are generated around your own product.</p></div>
      <div className="aw-tabs" role="tablist" aria-label="Filter by category">
        {CATS.map((c) => <button key={c} type="button" role="tab" aria-selected={cat === c} className={cat === c ? "on" : ""} onClick={() => setCat(c)} data-testid={`wall-${c.toLowerCase()}`}>{c}<sup>{c === "All" ? FEED.length : FEED.filter((x) => CAT_OF[x.tag] === c).length}</sup></button>)}
      </div>
      <div className="aw-grid" key={cat}>{list.map((c, i) => <WallCard key={c.id} c={c} i={i} />)}</div>
      <p className="ed-cap">Creator footage from <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a> (free licence), shown as style references.</p>
    </section>
  );
}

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

const TICKER = ["On-model", "Still life", "In hand", "Unboxing", "Magazine cover", "Mirror selfie", "Flat lay", "Video ad"];

export default function Home() {
  const root = useRef(null);
  const hero = useRef(null);
  useEffect(() => {
    let lenis, ctx, raf;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]);
      gsap.registerPlugin(ScrollTrigger);
      if (!reduce) {
        lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 0.9, touchMultiplier: 1.2 });
        window.__lenis = lenis;
        lenis.on("scroll", ScrollTrigger.update);
        const loop = (t) => { lenis.raf(t); raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);
        document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { const id = a.getAttribute("href"); if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -70 }); } }));
      }
      ctx = gsap.context(() => {
        if (reduce) return;
        const intro = gsap.timeline({ defaults: { ease: "power4.out" } });
        intro.from(".ed-mast > *", { y: -14, opacity: 0, duration: 0.7, stagger: 0.06 })
          .from(".hz-pill", { y: 14, opacity: 0, duration: 0.7 }, 0.1)
          .from(".hz .w", { yPercent: 115, duration: 1.1, stagger: 0.07 }, 0.15)
          .from(".hr-hand", { xPercent: -30, yPercent: 12, opacity: 0, duration: 1.6, ease: "expo.out" }, 0.2)
          .from(".hr-card", { y: 60, rotateY: -30, opacity: 0, duration: 1.2, stagger: 0.06, ease: "expo.out" }, 0.35)
          .from(".hr-tags span", { scale: 0.6, opacity: 0, duration: 0.7, stagger: 0.08, ease: "back.out(2)" }, 0.9)
          .from(".hz-mark", { "--mk": 0, duration: 0.9, ease: "power3.inOut" }, 0.8)
          .from([".hz-sub", ".hz .h-composer"], { y: 24, opacity: 0, duration: 0.9, stagger: 0.1, ease: "power3.out" }, 0.6);
        // scrolling closes the gap: the hand reaches the product
        gsap.to(".hr-hand", { xPercent: 9, yPercent: -6, ease: "none", scrollTrigger: { trigger: ".hz", start: "top top", end: "bottom top", scrub: 0.5 } });
        gsap.to(".hr-deck", { scale: 1.06, ease: "none", scrollTrigger: { trigger: ".hz", start: "top top", end: "bottom top", scrub: 0.5 } });
        const skew = gsap.quickTo(".ed-ticker-in", "skewX", { duration: 0.5, ease: "power3" });
        ScrollTrigger.create({ onUpdate: (st) => skew(gsap.utils.clamp(-10, 10, st.getVelocity() / -260)) });
        // headings: letters tumble in from blur and depth as you scroll, paragraphs brighten word by word
        gsap.utils.toArray(".ed-head h2, [data-split]").forEach((h) => {
          const chars = splitChars(h);
          gsap.fromTo(chars, { opacity: 0, yPercent: 60, rotateX: -80 }, { opacity: 1, yPercent: 0, rotateX: 0, ease: "power2.out", stagger: 0.025, scrollTrigger: { trigger: h, start: "top 92%", end: "top 52%", scrub: 0.6 } });
        });
        gsap.utils.toArray(".ed-head p").forEach((p) => {
          const ws = splitWords(p);
          gsap.fromTo(ws, { opacity: 0.12 }, { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: p, start: "top 90%", end: "top 55%", scrub: true } });
        });
        gsap.utils.toArray(".ed-head .ed-kicker").forEach((k) => gsap.from(k, { letterSpacing: "0.6em", opacity: 0, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: k, start: "top 90%" } }));
        gsap.fromTo(".ed-demo .sd", { rotateX: 20, scale: 0.92 }, { rotateX: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".ed-demo", start: "top 95%", end: "top 25%", scrub: true } });
        gsap.from(".toc li", { y: 30, opacity: 0, stagger: 0.07, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".toc", start: "top 85%" } });
        gsap.from(".ba", { y: 60, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: ".ba", start: "top 88%" } });
        gsap.from(".aw-tabs button", { y: 18, opacity: 0, duration: 0.6, stagger: 0.05, ease: "power3.out", scrollTrigger: { trigger: ".aw-tabs", start: "top 92%" } });
        gsap.from(".cmp tbody tr", { y: 20, opacity: 0, stagger: 0.06, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".cmp", start: "top 88%" } });
        gsap.from(".faq details", { y: 20, opacity: 0, stagger: 0.06, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".faq", start: "top 88%" } });
        gsap.utils.toArray(".reveal").forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
        gsap.from(".ed-end .mz-cover", { rotateY: 50, rotateX: 10, x: 80, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".ed-end", start: "top 75%" } });
        gsap.fromTo(".ed-foot-word", { yPercent: 40 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".ed-foot", start: "top bottom", end: "bottom bottom", scrub: true } });
        gsap.to(".scroll-bar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
      }, root);
    })();
    // the hero cover follows the cursor in 3D
    const h = hero.current;
    const tilt = (e) => { const r = h.getBoundingClientRect(); h.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`); h.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`); };
    if (!reduce && window.matchMedia("(pointer: fine)").matches) h?.addEventListener("pointermove", tilt);
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); window.__lenis = null; ctx?.revert(); h?.removeEventListener("pointermove", tilt); };
  }, []);
  const words = (s) => s.split(" ").map((w, i, all) => <span key={i}><span className="wm"><span className="w">{w}</span></span>{i < all.length - 1 ? " " : ""}</span>);

  return (
    <div className="home ed" ref={root}>
      <div className="scroll-bar" aria-hidden="true" />
      <header className="ed-mast">
        <Logo />
        <span className="ed-mast-issue">Issue Nº 01 · The product issue</span>
        <nav aria-label="Main"><a href="#issue">The issue</a><a href="#bts">Studio</a><a href="#contents">Contents</a><a href="#pricing">Pricing</a><a href="/studio" className="ed-mast-cta magnetic">Start free</a></nav>
      </header>

      <section className="hz hz2" ref={hero}>
        <div className="hz-copy">
          <span className="hz-pill"><i />AI product photoshoots · UGC · video ads</span>
          <h1 className="hz-h1">
            <span className="l1"><span className="wm"><span className="w">One</span></span> <span className="wm"><span className="w">photo.</span></span></span>
            <span className="l2"><span className="hz-mark"><span className="wm"><span className="w">Every</span></span> <span className="wm"><span className="w">ad.</span></span></span></span>
          </h1>
          <p className="hz-sub">Drop a product photo. Lumio shoots it on models, studio sets and video, then checks every frame against your product. Free.</p>
          <Composer />
        </div>
        <HeroReach />
      </section>

      <div className="ed-ticker" aria-hidden="true"><div className="ed-ticker-in">{[0, 1].map((k) => <span key={k}>{TICKER.map((t) => <span key={t}>{t}<i>✦</i></span>)}</span>)}</div></div>

      <Issue />

      <Manifesto />

      <section className="ed-sec full" id="numbers">
        <Numbers />
      </section>

      <section className="ed-sec" id="sheet">
        <div className="ed-head"><span className="ed-kicker">The contact sheet</span><h2>Every shoot comes back<br /><i>marked up.</i></h2><p>Lumio reviews every frame against your product photo. The keepers get circled, the weak ones are reshot once, automatically.</p></div>
        <ContactSheet />
      </section>

      <section className="ed-sec ed-gallery full" id="gallery">
        <div className="ed-head"><span className="ed-kicker">The gallery</span><h2>Fly through<br /><i>a season of shoots.</i></h2><p>Keep scrolling and move through it. Every frame is a kind of shot Lumio makes from one product photo.</p></div>
        <Tunnel />
      </section>

      <section className="ed-sec" id="bts">
        <div className="ed-head"><span className="ed-kicker">Behind the scenes</span><h2>Watch the studio<br /><i>work.</i></h2><p>The real flow, played as a loop: analysis, casting, four shots with QA scores, the director's plan and a video on the timeline.</p></div>
        <div className="ed-demo"><StudioDemo /></div>
      </section>

      <section className="ed-sec" id="cleanup">
        <div className="ed-head"><span className="ed-kicker">New · Watermark remover</span><h2>Logos, dates and text.<br /><i>Gone in a click.</i></h2><p>Lumio finds marks that sit on top of your photo or video and rebuilds what was underneath. It all runs in your browser.</p></div>
        <CleanupPromo />
      </section>

      <section className="ed-sec" id="results">
        <div className="ed-head"><span className="ed-kicker">Before and after</span><h2>Your photo in.<br /><i>Every format out.</i></h2><p>Pick a format and drag the divider.</p></div>
        <BeforeAfter />
      </section>

      <section className="ed-sec full" id="hand">
        <div className="ed-head"><span className="ed-kicker">In the hand</span><h2>Made for the feed.<br /><i>Checked by AI.</i></h2></div>
        <PhoneInHand />
      </section>

      <section className="ed-sec" id="contents">
        <div className="ed-head left"><span className="ed-kicker">Contents</span><h2>In this issue</h2></div>
        <Contents />
      </section>

      <VideoWall />

      <section className="ed-sec" id="compare">
        <div className="ed-head"><span className="ed-kicker">Compare</span><h2>Why brands <i>start here</i></h2></div>
        <div className="cmp-wrap reveal"><table className="cmp">
          <thead><tr><th /><th className="us">Lumio</th><th>Hiring creators</th><th>AI avatar apps</th></tr></thead>
          <tbody>{COMPARE.map(([k, a, b, c]) => <tr key={k}><th>{k}</th><td className="us">{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody>
        </table></div>
      </section>

      <section className="ed-sec reveal" id="pricing-wrap"><Pricing onStart={() => { window.location.href = "/studio"; }} /></section>

      <section className="ed-sec" id="faq">
        <div className="ed-head"><span className="ed-kicker">Letters</span><h2>Questions, <i>answered</i></h2></div>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </section>

      <section className="ed-end">
        <div className="ed-end-copy">
          <span className="ed-kicker">Next issue</span>
          <h2>Your product,<br /><i>on the cover.</i></h2>
          <p>Free while in beta. One photo is all it takes.</p>
          <a href="/studio" className="ed-go big magnetic">Start your first shoot<span aria-hidden="true">→</span></a>
        </div>
        <div className="ed-end-cover" data-tilt="10"><Cover img={px(U.perfPink, 900)} head={<>Soft light,<br /><i>new scent</i></>} alt="Cover photo: pink fragrance bottle on silk" /></div>
      </section>

      <footer className="ed-foot">
        <div className="ed-foot-row">
          <Logo />
          <nav aria-label="Footer"><a href="/studio">Photoshoot</a><a href="/video">Video ads</a><a href="/dashboard">Dashboard</a><a href="/pricing">Pricing</a><a href="#faq">FAQ</a></nav>
        </div>
        <div className="ed-foot-word" aria-hidden="true">Lumio</div>
        <small>Photography and clips on this page by Pexels contributors (free licence), shown as examples. AI models are fictional. © {new Date().getFullYear()} Lumio</small>
      </footer>
    </div>
  );
}
