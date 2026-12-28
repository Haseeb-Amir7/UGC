"use client";
import { useEffect, useRef, useState } from "react";
import { TOOLS } from "@/lib/ui/tools";
import { onFrame } from "@/lib/ui/clock";

// The whole product as a list you can read in one look. The row under the pointer shows what it makes.
const SHOW = { reel: ["/app/k-reel.mp4"], shoot: ["/home/phones.webp"], captions: ["/app/k-talk.mp4"], templates: ["/app/t.mp4"], ad: ["/app/k-ad.mp4"], clean: ["/home/glasses.webp"] };
const ORDER = ["reel", "shoot", "ad", "captions", "templates", "clean"].map((id) => TOOLS.find((t) => t.id === id));
export default function Index() {
  const [at, setAt] = useState(0), box = useRef(null), pic = useRef(null);
  useEffect(() => { box.current.querySelectorAll("video").forEach((v) => (v.dataset.id === ORDER[at].id ? v.play().catch(() => {}) : v.pause())); }, [at]);
  // the picture leans after the pointer and rides level with the row
  useEffect(() => { if (!matchMedia("(hover: hover)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return; let x = 0, y = 0, tx = 0, ty = 0, on = false; const b = box.current, mv = (e) => { const r = b.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; on = true; }; b.addEventListener("pointermove", mv); const off = onFrame((t, dt) => { if (!on || !pic.current) return; const k = 1 - 0.9 ** (dt / 16.7); x += (tx - x) * k; y += (ty - y) * k; if (Math.abs(tx - x) + Math.abs(ty - y) < 0.0004) on = false; pic.current.style.transform = `translate3d(${(x * 26).toFixed(1)}px,${(y * 90).toFixed(1)}px,0) rotate(${((tx - x) * 10).toFixed(2)}deg)`; }); return () => { off(); b.removeEventListener("pointermove", mv); }; }, []);
  return (
    <section className="ix hw" ref={box} data-testid="tool-index">
      <h2>Everything a post needs</h2>
      <ul>{ORDER.map((t, i) => <li key={t.id}><a href={t.href} className={i === at ? "on" : ""} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} data-testid={`ix-${t.id}`}><b>{t.name}</b><span>{t.desc}</span><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></a></li>)}</ul>
      <div className="ix-pic" ref={pic} aria-hidden="true">{ORDER.map((t, i) => { const s = SHOW[t.id][0]; return s.endsWith("mp4") ? <video key={t.id} data-id={t.id} src={s} muted loop playsInline preload="metadata" className={i === at ? "on" : ""} /> : <img key={t.id} src={s} alt="" loading="lazy" className={i === at ? "on" : ""} />; })}</div>
    </section>
  );
}
