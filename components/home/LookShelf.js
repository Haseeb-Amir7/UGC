"use client";
import { useEffect, useRef, useState } from "react";
import { Shelf, withCut } from "@/components/editor/Easy";
import { CLIP } from "@/lib/templates/fields";
import { openDemo } from "@/lib/templates/media";

// The full looks on the home page, drawn live by the same renderer that edits the visitor's video.
export default function LookShelf() {
  const box = useRef(null), [still, setStill] = useState(null);
  useEffect(() => { let on = true; const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect(); try { const m = await openDemo(CLIP.man), c = document.createElement("canvas"); await new Promise((r) => { m.el.onseeked = r; m.el.currentTime = 2.2; setTimeout(r, 2500); }); c.width = 360; c.height = Math.round((360 * m.h) / m.w); c.getContext("2d").drawImage(m.el, 0, 0, c.width, c.height); const f = { el: c, w: c.width, h: c.height }; if (!on) return; setStill(f); const z = await withCut(f); if (on) setStill(z); } catch {} }, { rootMargin: "500px" }); io.observe(box.current); return () => { on = false; io.disconnect(); }; }, []);
  return <section className="hlook" ref={box} data-testid="home-looks"><header><h2>Say it once. It comes back edited.</h2><p>Add a raw video, write one line, and a full template is built around your words.</p></header><Shelf group="talk" still={still} value={null} onPick={(id) => { if (id) location.href = `/editor?look=${id}`; }} onUse={(id) => `/editor?look=${id}`} /></section>;
}
