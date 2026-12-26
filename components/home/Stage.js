"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePin } from "@/lib/ui/clock";
import Field from "./Field";
import { SHOTS, sheet } from "./footage";

// the frame of the editor, already on screen while the working one is on its way
const Shell = () => <div className="w1" aria-hidden="true"><div className="w1-top"><b>friday-drop</b><span>9:16</span><i /></div><div className="w1-chat" /><div className="w1-view" /><div className="w1-side" /><div className="w1-bar" /><div className="w1-tl"><div className="w1-in"><div className="w1-rule" /><div className="w1-v" /></div></div></div>;

// The opening: loose footage hangs in space, then flies into the timeline of a working editor.
export default function Stage() {
  const box = useRef(null), pin = useRef(null), win = useRef(null), copy = useRef(null), prog = useRef(0), seen = useRef(true), [at, setAt] = useState(false), [Ed, setEd] = useState(null);
  useEffect(() => { let on = true; sheet().then(() => import("./MiniEditor")).then((m) => { if (on) setEd(() => m.default); }); return () => { on = false; }; }, []);
  useEffect(() => { if (Ed) window.dispatchEvent(new Event("resize")); }, [Ed]);
  const slots = useCallback(() => { let n = pin.current?.querySelector(".w1-v"), x = 0, y = 0; if (!n?.offsetWidth) return []; const W = n.offsetWidth / SHOTS.length, H = n.offsetHeight; while (n && n !== pin.current) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } const k = Math.max(1, Math.round(W / (H * 0.5625))); return SHOTS.flatMap((c, j) => Array.from({ length: k }, (_, i) => ({ x: x + j * W + (W / k) * i, y, w: W / k, h: H, shot: c.id }))); }, []);
  // styles are written on the three parts that move, so the editor inside is never laid out again
  usePin(box, ({ p, off, vh }) => {
    const q = Math.min(1, p / 0.72), g = 1 - Math.max(0, 1 - q / 0.62) ** 3, r = 1 - g, small = innerWidth < 821; prog.current = q; seen.current = Math.abs(off) < vh;
    if (copy.current) { copy.current.style.opacity = Math.max(0, 1 - q * 3.4).toFixed(3); copy.current.style.transform = `translate3d(0,${(q * -140).toFixed(1)}px,0)`; copy.current.style.visibility = q > 0.32 ? "hidden" : ""; }
    if (win.current) win.current.style.transform = r < 0.001 ? "none" : `translate3d(0,${(r * vh * (small ? 0.54 : 0.58)).toFixed(1)}px,0) rotateX(${(r * (small ? 40 : 46)).toFixed(2)}deg) scale(${(1 - r * 0.05).toFixed(4)})`;
    const v = pin.current?.querySelector(".w1-v"); if (v) v.style.opacity = Math.min(1, Math.max(0, (q - 0.86) / 0.08)).toFixed(3); setAt(q > 0.97 && Math.abs(off) < vh * 0.6);
  });
  return (
    <section className="s1" ref={box} data-testid="hero">
      <div className="s1-pin" ref={pin}>
        <Field prog={prog} slots={slots} seen={seen} />
        <div className="s1-copy" ref={copy}><h1>The video editor that does the editing</h1><div className="s1-cta"><a href="/editor" className="btn-key">Start free</a><span>No card. No watermark.</span></div></div>
        <div className="s1-win" ref={win}>{Ed ? <Ed active={at} /> : <Shell />}</div>
      </div>
    </section>
  );
}
