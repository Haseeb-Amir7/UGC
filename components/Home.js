"use client";
import { useEffect, useRef, useState } from "react";
import HeroField from "@/components/home/HeroField";
import Shatter from "@/components/home/Shatter";
import Billboard from "@/components/home/Billboard";
import Ribbon from "@/components/home/Ribbon";
import AutoStory from "@/components/home/AutoStory";
import LookShelf from "@/components/home/LookShelf";
import TemplateWall from "@/components/home/TemplateWall";
import Carpet from "@/components/home/Carpet";
import { splitChars, splitWords } from "@/components/fx/split";
import { usePinProgress } from "@/components/fx/pin";


const CASTS = [["girl", "Girl"], ["woman", "Woman"], ["man", "Man"], ["boy", "Boy"], ["hands", "Hands only"], ["none", "No model"]];
const RATIOS = ["9:16", "4:5", "1:1", "16:9"];
const TRY = ["Girl unboxing it on her bed, phone shot", "Man wearing it on a city street at golden hour", "Floating on a bold colour backdrop", "In hand at a sunny cafe table"];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

function Logo() {
  return <a href="/" className="h-logo" aria-label="Editside home"><img src="/editside-mark.svg" alt="" width="30" height="30" className="lm-mark" /><b className="lm-word">Editside</b></a>;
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
        <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the ad you want, or leave it to the AI creative director."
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

// hero: the WebGL light field, pinned while it moves from galaxy to mosaic to a sphere of ads
function Hero() {
  const box = useRef(null), prog = useRef(0);
  usePinProgress(box, (p) => { prog.current = p; box.current?.style.setProperty("--p", p.toFixed(4)); });
  return (
    <section className="hf" ref={box} data-testid="hero">
      <div className="hf-pin">
        <HeroField progressRef={prog} />
        <div className="hf-veil" aria-hidden="true" />
        <div className="hf-copy">
          <span className="hf-kicker">Editside · AI creative production studio</span>
          <h1 className="hf-h1"><span className="l"><span className="wm"><span className="w">One photo.</span></span></span><span className="l"><span className="wm"><span className="w"><em>Every ad.</em></span></span></span></h1>
          <p className="hf-sub">Send one product photo. Get campaign photography, UGC and video ads, finished to a studio standard.</p>
          <div className="hf-cta"><a href="/studio" className="ed-go magnetic">Start a shoot<span aria-hidden="true">→</span></a><a href="#work" className="hf-ghost">See the work</a></div>
        </div>
        <p className="hf-cap c1" aria-hidden="true"><span>01</span>It starts with one photo.</p>
        <p className="hf-cap c2" aria-hidden="true"><span>02</span>Then it becomes every ad.</p>
        <div className="hf-scroll" aria-hidden="true"><i />Scroll</div>
      </div>
    </section>
  );
}

export default function Home() {
  const root = useRef(null);
  useEffect(() => {
    let lenis, ctx, raf;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]);
      gsap.registerPlugin(ScrollTrigger);
      gsap.ticker.lagSmoothing(0); // on a slow device, animations finish on time instead of crawling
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
        const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
        intro.fromTo(".ed-mast > *", { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.08, clearProps: "transform,opacity" }, 0.2)
          .from(".hf-gl", { opacity: 0, scale: 1.08, duration: 2.2, ease: "power2.out" }, 0)
          .from(".hf-kicker", { y: 16, opacity: 0, duration: 1 }, 0.35)
          .from(".hf .w", { yPercent: 110, duration: 1.4, stagger: 0.12 }, 0.45)
          .from([".hf-sub", ".hf-cta"], { y: 22, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.9);
        // headings: letters rise out of depth as you scroll, paragraphs brighten word by word
        gsap.utils.toArray(".ed-head h2, [data-split]").forEach((h) => {
          const chars = splitChars(h);
          gsap.fromTo(chars, { opacity: 0, yPercent: 60, rotateX: -80 }, { opacity: 1, yPercent: 0, rotateX: 0, ease: "power2.out", stagger: 0.02, scrollTrigger: { trigger: h, start: "top 92%", end: "top 55%", scrub: 0.6 } });
        });
        gsap.utils.toArray(".ed-head p").forEach((p) => {
          const ws = splitWords(p);
          gsap.fromTo(ws, { opacity: 0.12 }, { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: p, start: "top 90%", end: "top 60%", scrub: true } });
        });
        gsap.utils.toArray(".ed-kicker").forEach((k) => gsap.from(k, { y: 12, opacity: 0, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: k, start: "top 92%" } }));
        gsap.from([".fc2 .h-composer", ".fc2-steps li"], { y: 40, opacity: 0, duration: 1.1, stagger: 0.08, ease: "expo.out", scrollTrigger: { trigger: ".fc2", start: "top 70%" } });
        gsap.fromTo(".ed-foot-word", { yPercent: 40 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".ed-foot", start: "top bottom", end: "bottom bottom", scrub: true } });
        gsap.to(".scroll-bar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
        // nav condenses into a floating bar once you leave the top
        ScrollTrigger.create({ start: 80, end: "max", onToggle: (st) => document.querySelector(".ed-mast")?.classList.toggle("solid", st.isActive) });
      }, root);
    })();
    const h = null;
    const tilt = (e) => { const r = h.getBoundingClientRect(); h.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`); h.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`); };
    if (!reduce && window.matchMedia("(pointer: fine)").matches) h?.addEventListener("pointermove", tilt);
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); window.__lenis = null; ctx?.revert(); h?.removeEventListener("pointermove", tilt); };
  }, []);

  return (
    <div className="home ed v41" ref={root}>
      <div className="scroll-bar" aria-hidden="true" />
      <header className="ed-mast" data-testid="nav">
        <Logo />
        <nav aria-label="Main"><a href="#how">How it works</a><a href="#capabilities">Capabilities</a><a href="#work">Work</a><a href="/editor">Create video</a><a href="#templates">Templates</a><a href="/pricing">Pricing</a></nav>
        <a href="/studio" className="ed-mast-cta magnetic">Start a shoot</a>
      </header>

      <Hero />

      <Shatter />

      <Billboard />

      <Ribbon />

      <AutoStory />
      <LookShelf />

      <TemplateWall />

      <Carpet />

      <section className="fc2" id="start">
        <span className="ed-kicker">Start</span>
        <h2>Your product.<br /><i>Our studio.</i></h2>
        <p>Drop a photo and the first shoot is on us. 30 free credits every 5 hours, no card.</p>
        <Composer />
        <ol className="fc2-steps"><li><span>01</span>Upload one photo</li><li><span>02</span>Direct the shoot</li><li><span>03</span>Download your ads</li></ol>
      </section>

      <footer className="ed-foot">
        <div className="ed-foot-row">
          <Logo />
          <nav aria-label="Footer"><a href="/studio">Photoshoots</a><a href="/editor">Create video</a><a href="/video">Video ads</a><a href="/auto">Captions</a><a href="/templates">Video templates</a><a href="/cleanup">Watermark remover</a><a href="/pricing">Pricing</a><a href="/dashboard">Dashboard</a></nav>
        </div>
        <div className="ed-foot-word" aria-hidden="true">Editside</div>
        <small>© {new Date().getFullYear()} Editside. Example photography and clips by Unsplash and Pexels contributors under their free licences. AI models are fictional.</small>
      </footer>
    </div>
  );
}
