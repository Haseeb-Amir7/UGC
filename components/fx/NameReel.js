"use client";
import { useEffect, useMemo, useState } from "react";
import LiveTemplate from "@/components/LiveTemplate";
import { STYLES, card } from "@/lib/templates/capstyles";
import { footage } from "@/components/home/reel";

// Sign in and account: a real clip that says the person's name in a moving caption as they type it.
const STYLE = { ...card(STYLES.find((s) => s.id === "block")), max: 1 };
export default function NameReel({ name = "", hello = "Hi" }) {
  const [M, setM] = useState(null), [n, setN] = useState(name);
  useEffect(() => { let on = true; footage().then((m) => { const a = m.get("board") || m.values().next().value; if (on && a) setM([a]); }); return () => { on = false; }; }, []);
  useEffect(() => { const id = setTimeout(() => setN(name), 250); return () => clearTimeout(id); }, [name]);
  const words = useMemo(() => { let t = 0.15; return `${hello} ${n.trim().slice(0, 24) || "there"}`.split(/\s+/).map((w, i) => { const o = { w, s: t, e: t + 0.9, k: i > 0 }; t += 0.95; return o; }); }, [n, hello]);
  return <div className="nr" aria-hidden="true">{M && <LiveTemplate tpl={STYLE} media={M} words={words} w={620} ratio={1.02} />}</div>;
}
