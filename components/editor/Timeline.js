"use client";
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { segs, total, placed, wordsOf, patchClip, patchItem, moveClip, anchor, clamp, MIN } from "@/lib/editor/doc";
import { sceneCut, FXS, transAt } from "@/lib/editor/draw";
import { chunk } from "@/lib/templates/kit";
import { MUSIC } from "@/lib/editor/sound";

const mm = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const lanes = (L) => { const ends = []; return L.map((i) => { let k = ends.findIndex((e) => e <= i.t + 0.06); if (k < 0) k = Math.min(ends.length, 2); ends[k] = i.t + i.d; return k; }); };
const label = (i) => (i.kind === "gfx" ? (i.text || (i.items || []).join(", ")) : i.kind === "text" || i.kind === "emoji" ? i.text : i.kind === "fx" ? FXS.find((f) => f.id === i.fx)?.name : i.name || "B-roll");

const Clip = memo(function Clip({ g, m, w, on, drag, tr }) {
  const cv = useRef(null), c = g.c, H = 58;
  useEffect(() => { const el = cv.current, W = Math.max(4, Math.min(3000, Math.round(w))); el.width = W; el.height = H; const x = el.getContext("2d"); x.fillStyle = "#26261f"; x.fillRect(0, 0, W, H); const S = m?.scan; if (S?.length) { const f = S[0].c, tw = Math.max(12, (H * f.width) / f.height); for (let p = 0; p < W; p += tw) { const s = c.s + ((p + tw / 2) / W) * (c.e - c.s); let b = S[0]; for (const q of S) if (Math.abs(q.t - s) < Math.abs(b.t - s)) b = q; x.drawImage(b.c, p, 0, tw, H); } }
    if (m?.env) { x.fillStyle = "rgba(11,11,10,.55)"; x.fillRect(0, H - 17, W, 17); x.fillStyle = c.vol ? "#d4ff3a" : "#77756c"; for (let p = 0; p < W; p += 3) { const v = m.env[Math.floor((c.s + (p / W) * (c.e - c.s)) * 50)] || 0, h = Math.max(1, v * 14); x.fillRect(p, H - 1.5 - h, 2, h); } } }, [c.s, c.e, c.vol, m, m?.scan, m?.env, w]);
  return <div className={`tl-clip${on ? " on" : ""}`} style={{ left: 0, width: w, transform: `translateX(${drag || 0}px)`, zIndex: drag ? 5 : undefined }}><canvas ref={cv} />{c.speed !== 1 && <em>{c.speed}x</em>}{tr && <i title="Transition" />}<b data-h="l" /><b data-h="r" /></div>;
});

export default forwardRef(function Timeline({ doc, assets, sel, setSel, commit, seek, now, locked, tools }, ref) {
  const box = useRef(null), head = useRef(null), [pps, setPps] = useState(60), [w0, setW0] = useState(900), [drag, setDrag] = useState(null), D = total(doc), S = segs(doc), fit = useRef(true);
  useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW0(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const fitP = clamp((w0 - 60) / Math.max(1, D), 4, 200), P = fit.current ? fitP : pps; const PP = useRef(P); PP.current = P;
  const place = useCallback((t, follow) => { const h = head.current, b = box.current; if (!h) return; const x = t * PP.current + 16; h.style.transform = `translateX(${x}px)`; if (follow && (x > b.scrollLeft + b.clientWidth - 60 || x < b.scrollLeft)) b.scrollLeft = x - 80; }, []);
  useImperativeHandle(ref, () => place, [place]); useEffect(() => { place(now()); }, [P, D, doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomTo = (v) => { fit.current = false; setPps(clamp(v, 4, 320)); };
  const items = useMemo(() => placed(doc), [doc]), of = (k) => items.filter((i) => k.includes(i.kind)), caps = useMemo(() => (doc.caps.on ? chunk(wordsOf(doc), 6, 30) : []), [doc]);
  const snap = (t, skip) => { const pts = [0, D, now(), ...S.map((g) => g.t)]; let b = t, q = 7 / P; for (const p of pts) if (p !== skip && Math.abs(p - t) < q) { q = Math.abs(p - t); b = p; } return b; };
  const time = (e) => { const r = box.current.getBoundingClientRect(); return clamp((e.clientX - r.left + box.current.scrollLeft - 16) / P, 0, D); };
  // one drag handler for everything on the tracks
  const down = (e, kind, o) => {
    if (locked || e.button) return; e.stopPropagation(); e.preventDefault(); const h = e.target.dataset.h, x0 = e.clientX, id = kind === "clip" ? o.c.id : o.id, key = `drag${Date.now()}`; setSel({ kind, id }); let moved = false; const start = doc; let dx = 0;
    const move = (ev) => { dx = ev.clientX - x0; if (Math.abs(dx) > 4) moved = true; if (!moved) return; const dt = dx / P;
      if (kind === "clip") { const c = o.c, m = assets.get(c.a), max = m?.kind === "video" ? m.dur : 60; if (h === "l") { const s = clamp(c.s + (snap(o.t + dt, o.t) - o.t) * c.speed, 0, c.e - MIN * 2); commit(() => patchClip(start, id, m?.kind === "video" ? { s } : { s: 0, e: Math.max(0.3, c.e - (s - c.s)) }), key); } else if (h === "r") { const e2 = clamp(c.s + (snap(o.t + o.d + dt, o.t + o.d) - o.t) * c.speed, c.s + MIN * 2, max); commit(() => patchClip(start, id, { e: e2 }), key); } else setDrag({ id, dx }); }
      else if (h === "r") commit(() => patchItem(start, id, { d: Math.max(0.25, snap(o.t + o.d + dt) - o.t) }), key); else { const t = clamp(snap(o.t + dt), 0, Math.max(0, D - 0.1)); commit(() => patchItem(start, id, { ...anchor(start, t), pin: null, d: Math.min(o.d, 600) }), key); } };
    const up = (ev) => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); if (kind === "clip" && !h && moved) { const mid = o.t + o.d / 2 + dx / P, i = S.findIndex((g) => g.c.id === id); let to = S.findIndex((g) => mid < g.t + g.d / 2); if (to < 0) to = S.length; if (to !== i && to !== i + 1) commit(moveClip(start, id, to)); setDrag(null); } else if (!moved) seek(clamp(o.t + 0.02 > now() || now() > o.t + o.d ? o.t + Math.min(0.4, o.d / 2) : now(), 0, D)); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const scrub = (e) => { if (locked) return; seek(time(e)); const move = (ev) => seek(time(ev)), up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); };
  const step = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * P > 58) || 120, marks = []; for (let t = 0; t <= D + 0.01; t += step) marks.push(t);
  const Row = ({ list, cls, h = 21 }) => { if (!list.length) return null; const L = lanes(list), n = Math.max(...L) + 1; return <div className="tl-row" style={{ height: n * (h + 3) }}>{list.map((i, k) => <div key={i.id} role="button" tabIndex={-1} className={`tl-item ${cls} ${sel?.id === i.id ? "on" : ""}`} style={{ left: i.t * P, width: Math.max(10, i.d * P - 2), top: L[k] * (h + 3), height: h }} onPointerDown={(e) => down(e, "item", i)} title={label(i)} data-testid={`tl-${i.kind}`}><span dir="auto">{label(i)}</span><b data-h="r" /></div>)}</div>; };
  return (
    <section className="tl" aria-label="Timeline" data-testid="timeline">
      <div className="tl-bar">{tools}<span className="tl-zoom"><button type="button" onClick={() => zoomTo(P / 1.5)} aria-label="Zoom out">−</button><button type="button" onClick={() => { fit.current = true; setPps((p) => p + 0.001); }}>Fit</button><button type="button" onClick={() => zoomTo(P * 1.5)} aria-label="Zoom in">+</button></span></div>
      <div className="tl-scroll" ref={box} onWheel={(e) => { if (e.ctrlKey || e.metaKey) zoomTo(P * (e.deltaY > 0 ? 0.87 : 1.15)); }}>
        <div className="tl-in" style={{ width: Math.max(w0, D * P + 60) }} onPointerDown={(e) => { if (!e.button && !e.target.closest(".tl-item, .tl-clip")) { setSel(null); scrub(e); } }}>
          <div className="tl-ruler">{marks.map((t) => <span key={t} style={{ left: t * P }}>{mm(t)}</span>)}</div>
          <Row list={of(["text", "emoji", "gfx"])} cls="text" /><Row list={of(["fx"])} cls="fx" h={20} /><Row list={of(["broll"])} cls="broll" h={24} />
          <div className="tl-row tl-main">{S.map((g, i) => <div key={g.c.id} className="tl-slot" style={{ left: g.t * P, width: Math.max(3, g.d * P - 1.5) }} onPointerDown={(e) => down(e, "clip", g)} data-testid="tl-clip"><Clip g={g} m={assets.get(g.c.a)} w={Math.max(3, g.d * P - 1.5)} on={sel?.id === g.c.id} drag={drag?.id === g.c.id ? drag.dx : 0} tr={transAt(doc, i)} /></div>)}</div>
          {caps.length > 0 && <div className="tl-row tl-caps">{caps.map((c, i) => <button type="button" key={i} tabIndex={-1} dir="auto" style={{ left: c.s * P, width: Math.max(4, (Math.min(c.end, D) - c.s) * P - 1.5) }} onPointerDown={(e) => e.stopPropagation()} onClick={() => seek(c.s + 0.12)}>{c.words.map((w) => w.w).join(" ")}</button>)}</div>}
          {doc.vo && <div className="tl-row tl-music tl-vo" style={{ width: Math.min(D, assets.get(doc.vo.a)?.dur || D) * P, marginLeft: (doc.vo.at || 0) * P }}><span>Your voice</span></div>}
          {doc.music.id && <div className="tl-row tl-music" style={{ width: D * P }}><span>{doc.music.id === "own" ? assets.get(doc.music.a)?.name || "Your music" : MUSIC.find((m) => m.id === doc.music.id)?.name}</span></div>}
          <div className="tl-head" ref={head}><i /></div>
        </div>
      </div>
    </section>
  );
});
