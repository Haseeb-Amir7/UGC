"use client";
import { useEffect, useRef, useState } from "react";
import { TOOLS } from "@/lib/ui/tools";
import Stage from "@/components/home/Stage";
import Words from "@/components/home/Words";
import Layers from "@/components/home/Layers";
import Sphere from "@/components/home/Sphere";
import TemplateWall from "@/components/home/TemplateWall";
import Erase from "@/components/home/Erase";
import { splitChars, splitWords } from "@/components/fx/split";


const CASTS = [["girl", "Girl"], ["woman", "Woman"], ["man", "Man"], ["boy", "Boy"], ["hands", "Hands only"], ["none", "No model"]];
const RATIOS = ["9:16", "4:5", "1:1", "16:9"];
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
        <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="A girl unboxing it on her bed"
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
    </div>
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
        gsap.fromTo(".s1-copy > *", { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.09, ease: "expo.out", delay: 0.15, clearProps: "transform,opacity" });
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
      }, root);
    })();
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); window.__lenis = null; ctx?.revert(); };
  }, []);

  const drop = async (list) => { const files = [...(list || [])].filter((f) => /^(video|image)\//.test(f.type)).slice(0, 12); if (!files.length) return; const st = await import("@/lib/engine/store"); await st.setHandoff({ files }, "editor").catch(() => {}); location.href = "/editor"; };
  return (
    <div className="home ed v41" ref={root}>
      <Stage />
      <Words />
      <Layers />
      <Sphere><Composer /></Sphere>
      <TemplateWall />
      <Erase />
      <section className="end1 hw">
        <label onDragOver={(e) => { e.preventDefault(); e.currentTarget.dataset.over = "1"; }} onDragLeave={(e) => { e.currentTarget.dataset.over = ""; }} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.files); }} data-testid="end-drop"><input type="file" multiple accept="video/*,image/*" onChange={(e) => drop(e.target.files)} /><h2>Drop your clips here</h2><span className="btn-key">Choose files</span></label>
      </section>
      <footer className="ed-foot">
        <div className="ed-foot-row">
          <Logo />
          <nav aria-label="Footer">{TOOLS.map((t) => <a key={t.id} href={t.href}>{t.name}</a>)}<a href="/pricing">Pricing</a><a href="/dashboard">Projects</a><a href="/signin">Sign in</a></nav>
        </div>
        <small>© {new Date().getFullYear()} Editside. Photos and clips by Unsplash and Pexels contributors under their free licences.</small>
      </footer>
    </div>
  );
}
