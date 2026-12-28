"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePin } from "@/lib/ui/clock";
import Edge, { load } from "./Edge";
import { SHOTS } from "./footage";

// the frame of the editor, already on screen while the working one is on its way
const Shell = () => <div className="w1" aria-hidden="true"><div className="w1-top"><b>friday-drop</b><span>9:16</span><i /></div><div className="w1-chat" /><div className="w1-view" /><div className="w1-side" /><div className="w1-bar" /><div className="w1-tl"><div className="w1-in"><div className="w1-rule" /><div className="w1-v" /></div></div></div>;

// The opening is the edit side: raw clips cross one line and come out finished. On scroll they become the timeline of a working editor.
export default function Stage({ onFiles }) {
  const box = useRef(null), pin = useRef(null), win = useRef(null), copy = useRef(null), prog = useRef(0), seen = useRef(true), pad = useRef(null), strip = useRef(null), line = useRef(null), file = useRef(null), [at, setAt] = useState(false), [Ed, setEd] = useState(null);
  useEffect(() => { let on = true; load().then(() => import("./MiniEditor")).then((m) => { if (on) setEd(() => m.default); }); return () => { on = false; }; }, []);
  useEffect(() => { if (Ed) window.dispatchEvent(new Event("resize")); }, [Ed]);
  const slots = useCallback(() => { let n = pin.current?.querySelector(".w1-v"), x = 0, y = 0; if (!n?.offsetWidth) return []; const W = n.offsetWidth / SHOTS.length, H = n.offsetHeight; while (n && n !== pin.current) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } const k = Math.max(1, Math.round(W / (H * 0.5625))); return SHOTS.flatMap((c, j) => Array.from({ length: k }, (_, i) => ({ x: x + j * W + (W / k) * i, y, w: W / k, h: H, shot: c.id }))); }, []);
  // styles are written on the three parts that move, so the editor inside is never laid out again
  usePin(box, ({ p, off, vh }) => {
    const q = Math.min(1, p / 0.76), g = 1 - Math.max(0, 1 - Math.max(0, q - 0.06) / 0.62) ** 3, r = 1 - g, small = innerWidth < 821; prog.current = q; seen.current = Math.abs(off) < vh;
    if (copy.current) { copy.current.style.opacity = Math.max(0, 1 - q * 7).toFixed(3); copy.current.style.transform = `translate3d(0,${(q * -260).toFixed(1)}px,0)`; copy.current.style.visibility = q > 0.16 ? "hidden" : ""; } if (pad.current) pad.current.style.display = q > 0.1 ? "none" : "";
    if (win.current) { win.current.style.visibility = q < 0.05 ? "hidden" : "visible"; win.current.style.transform = r < 0.001 ? "none" : `translate3d(0,${(r * vh * 1.06).toFixed(1)}px,0) rotateX(${(r * (small ? 40 : 50)).toFixed(2)}deg) scale(${(1 - r * 0.05).toFixed(4)})`; }
    const v = pin.current?.querySelector(".w1-v"); if (v) v.style.opacity = Math.min(1, Math.max(0, (q - 0.86) / 0.08)).toFixed(3); setAt(q > 0.97 && Math.abs(off) < vh * 0.6);
  });
  return (
    <section className="s1" ref={box} data-testid="hero">
      <div className="s1-pin" ref={pin} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { if (e.defaultPrevented || e.target.closest(".w1")) return; e.preventDefault(); onFiles(e.dataTransfer.files); }}>
        <Edge prog={prog} slots={slots} seen={seen} pad={pad} strip={strip} line={line} />
        <div className="s1-strip" ref={strip} aria-hidden="true" /><div className="s1-pad" ref={pad} /><div className="s1-line" ref={line} aria-hidden="true"><i /><span>Raw</span><b>Edited</b></div>
        <div className="s1-copy" ref={copy}><h1>Your clips, <br />edited for&nbsp;you</h1><div className="s1-cta"><p>Drop in raw footage or one product photo. Get back a finished reel, a photoshoot or an ad.</p><button type="button" className="btn-go" onClick={() => file.current.click()} data-testid="hero-add">Add your clips</button><span>Free. No watermark.</span><input ref={file} type="file" hidden multiple accept="video/*,image/*" onChange={(e) => onFiles(e.target.files)} data-testid="hero-files" /></div></div>
        <div className="s1-win" ref={win}>{Ed ? <Ed active={at} /> : <Shell />}</div>
      </div>
    </section>
  );
}
