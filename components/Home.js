"use client";
import { useEffect, useRef, useState } from "react";
import { TOOLS } from "@/lib/ui/tools";
import Stage from "@/components/home/Stage";
import Words from "@/components/home/Words";
import Layers from "@/components/home/Layers";
import Sphere from "@/components/home/Sphere";
import TemplateWall from "@/components/home/TemplateWall";
import Erase from "@/components/home/Erase";
import End from "@/components/home/End";
import World from "@/components/home/World";
import { smooth } from "@/lib/ui/clock";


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
        <button type="button" className="ed-go" onClick={go} disabled={going} data-testid="home-go">{going ? "Opening studio…" : "Generate free"}<span aria-hidden="true">→</span></button>
      </div>
      {err && <p className="hc-err" role="alert">{err}</p>}
    </div>
  );
}

export default function Home() {
  const root = useRef(null);
  useEffect(() => { let off = null, on = true; smooth().then((f) => { if (on) off = f; else f(); }); return () => { on = false; off?.(); }; }, []);

  const drop = async (list) => { const files = [...(list || [])].filter((f) => /^(video|image)\//.test(f.type)).slice(0, 12); if (!files.length) return; const st = await import("@/lib/engine/store"); await st.setHandoff({ files }, "editor").catch(() => {}); location.href = "/editor"; };
  return (
    <div className="home ed v41" ref={root}>
      <Stage onFiles={drop} />
      <World>
        <Words />
        <Layers />
        <Sphere><Composer /></Sphere>
        <TemplateWall />
        <Erase />
        <End onFiles={drop} />
      </World>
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
