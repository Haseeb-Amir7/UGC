"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePinProgress } from "@/components/fx/pin";
import Field from "./Field";
import MiniEditor from "./MiniEditor";

// The opening: loose footage hangs in space, then flies into the timeline of a working editor.
export default function Stage() {
  const box = useRef(null), pin = useRef(null), win = useRef(null), ed = useRef(null), fill = useRef(null), prog = useRef(0), [at, setAt] = useState(false);
  const slots = useCallback(() => { const e = ed.current, w = win.current; if (!e?.track || !w) return []; let x = 0, y = 0, n = e.track.querySelector(".w1-v"); const W = n.offsetWidth, H = n.offsetHeight; while (n && n !== pin.current) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } const L = [], tw = H * 0.5625; for (const c of e.clips()) { const a = x + (c.t / e.D) * W, d = (c.d / e.D) * W, k = Math.max(1, Math.round(d / tw)); for (let i = 0; i < k; i++) L.push({ x: a + (d / k) * i, y, w: d / k, h: H, shot: c.shot }); } return L; }, []);
  const go = useCallback((p) => { const q = Math.min(1, p / 0.72); prog.current = q; const s = pin.current?.style; if (!s) return; s.setProperty("--p", q.toFixed(4)); { const w = Math.min(1, q / 0.62), e = 1 - (1 - w) ** 3; s.setProperty("--w", e.toFixed(4)); } s.setProperty("--f", Math.min(1, Math.max(0, (q - 0.86) / 0.08)).toFixed(3)); setAt(q > 0.97); }, []);
  usePinProgress(box, go);
  useEffect(() => { pin.current.style.setProperty("--p", 0); pin.current.style.setProperty("--w", 0); pin.current.style.setProperty("--f", 0); }, []);
  return (
    <section className="s1" ref={box} data-testid="hero">
      <div className="s1-pin" ref={pin}>
        <Field prog={prog} slots={slots} />
        <div className="s1-copy"><h1>The video editor that does the editing</h1><div className="s1-cta"><a href="/editor" className="btn-key">Start free</a><span>No card. No watermark.</span></div></div>
        <div className="s1-win" ref={win}><MiniEditor ref={ed} fillRef={fill} active={at} /></div>
      </div>
    </section>
  );
}
