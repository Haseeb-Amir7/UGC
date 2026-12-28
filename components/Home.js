"use client";
import { useEffect, useRef, useState } from "react";
import { TOOLS } from "@/lib/ui/tools";
import Stage from "@/components/home/Stage";
import Layers from "@/components/home/Layers";
import TemplateWall from "@/components/home/TemplateWall";
import Index from "@/components/home/Index";
import End from "@/components/home/End";
import World from "@/components/home/World";
import { smooth } from "@/lib/ui/clock";


function Logo() {
  return <a href="/" className="h-logo" aria-label="Editside home"><img src="/editside-mark.svg" alt="" width="30" height="30" className="lm-mark" /><b className="lm-word">Editside</b></a>;
}

export default function Home() {
  const root = useRef(null);
  useEffect(() => { let off = null, on = true; smooth().then((f) => { if (on) off = f; else f(); }); return () => { on = false; off?.(); }; }, []);

  const drop = async (list) => { const files = [...(list || [])].filter((f) => /^(video|image)\//.test(f.type)).slice(0, 12); if (!files.length) return; const st = await import("@/lib/engine/store"); await st.setHandoff({ files }, "editor").catch(() => {}); location.href = "/editor"; };
  return (
    <div className="home ed v41" ref={root}>
      <Stage onFiles={drop} />
      <World>
        <TemplateWall />
        <Layers />
      </World>
      <Index />
      <End onFiles={drop} />
      <footer className="ed-foot">
        <div className="ed-foot-row">
          <Logo />
          <nav aria-label="Footer">{TOOLS.map((t) => <a key={t.id} href={t.href}>{t.name}</a>)}<a href="/pricing">Pricing</a><a href="/projects">Projects</a><a href="/signin">Sign in</a></nav>
        </div>
        <small>© {new Date().getFullYear()} Editside. Photos and clips by Unsplash and Pexels contributors under their free licences.</small>
      </footer>
    </div>
  );
}
