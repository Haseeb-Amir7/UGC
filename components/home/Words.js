"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import LiveTemplate from "@/components/LiveTemplate";
import { STYLES, card } from "@/lib/templates/capstyles";

// The headline is an input. Whatever is typed is drawn on real footage in every caption style, live.
const PICK = ["pop", "block", "neon", "poster", "bubble", "slam", "marker", "drop", "echo", "labels", "shine", "scribble"], L = PICK.map((id) => STYLES.find((s) => s.id === id)), N = L.length, STEP = 360 / N;
const FIRST = "Type anything here";
const timed = (s) => { let t = 0.2; return s.trim().split(/\s+/).slice(0, 14).map((w, i, a) => { const d = 0.26 + Math.min(0.3, w.length * 0.03), o = { w, s: t, e: t + d, k: w.length === Math.max(...a.map((x) => x.length)) }; t += d + 0.05; return o; }); };
export default function Words() {
  const [v, setV] = useState(FIRST), [say, setSay] = useState(FIRST), [at, setAt] = useState(0), ring = useRef(null), box = useRef(null), S = useRef({ a: 0, v: 0, goal: null });
  const cards = useMemo(() => L.map(card), []), words = useMemo(() => timed(say || FIRST), [say]);
  useEffect(() => { const id = setTimeout(() => setSay(v.trim() || FIRST), 260); return () => clearTimeout(id); }, [v]);
  useEffect(() => {
    const el = ring.current, C = [...el.children], s = S.current, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; let raf = 0, vis = false, shown = -1, last = 0, drag = null, moved = 0;
    const loop = (now) => { raf = 0; if (!vis) return; const dt = Math.min(50, now - last); last = now; if (drag == null) { if (s.goal != null) { let d = ((s.goal - s.a + 540) % 360) - 180; s.a += d * 0.1; if (Math.abs(d) < 0.2) s.goal = null; } else { s.v += ((reduce ? 0 : -0.006) - s.v) * 0.04; s.a += s.v * dt; } } const R = el.offsetWidth * (innerWidth < 760 ? 3.7 : 3.85);
      C.forEach((c, i) => { const a = (((i * STEP + s.a) % 360) + 540) % 360 - 180, r = (a * 0.56 * Math.PI) / 180, n = Math.max(0, 1 - Math.abs(a) / 125); if (Math.abs(a) > 118) { c.style.visibility = "hidden"; return; } c.style.visibility = "visible"; c.style.transform = `translate3d(${(Math.sin(r) * R).toFixed(1)}px,0,${((Math.cos(r) - 1) * R).toFixed(1)}px) rotateY(${(a * 0.56).toFixed(2)}deg)`; c.style.setProperty("--n", n.toFixed(3)); c.style.zIndex = Math.round(n * 100); c.dataset.on = Math.abs(a) < 78 ? "1" : ""; });
      const k = ((Math.round(-s.a / STEP) % N) + N) % N; if (k !== shown) { shown = k; setAt(k); } raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "60px" }); io.observe(box.current);
    const st = box.current.querySelector(".wd-stage"), dn = (e) => { if (e.button) return; drag = e.clientX; moved = 0; s.goal = null; }, mv = (e) => { if (drag == null) return; const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); s.a += d * 0.16; s.v = d * 0.012; }, up = () => { drag = null; }, ck = (e) => { if (moved > 8) { e.preventDefault(); e.stopPropagation(); } };
    st.addEventListener("pointerdown", dn); addEventListener("pointermove", mv, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up); st.addEventListener("click", ck, true);
    return () => { cancelAnimationFrame(raf); io.disconnect(); st.removeEventListener("pointerdown", dn); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); st.removeEventListener("click", ck, true); };
  }, []);
  return (
    <section className="wd" ref={box} data-testid="words">
      <div className="hw wd-top"><h2 className="wd-h"><span className="wd-size" aria-hidden="true">{v || FIRST}</span><input value={v} maxLength={44} onChange={(e) => setV(e.target.value)} onFocus={(e) => v === FIRST && e.target.select()} aria-label="Type words to see them as captions" spellCheck="false" data-testid="words-input" /></h2></div>
      <div className="wd-stage"><div className="wd-ring" ref={ring}>{cards.map((c, i) => <button type="button" key={c.id} onClick={() => { S.current.goal = -i * STEP; }} aria-label={`${c.name} captions`}><LiveTemplate tpl={c} words={words} w={300} enabled={() => ring.current?.children[i]?.dataset.on === "1"} /></button>)}</div></div>
      <div className="wd-foot"><b key={at} aria-live="polite">{L[at].name}</b><a href="/auto?for=captions" className="btn-key">Caption my video</a></div>
    </section>
  );
}
