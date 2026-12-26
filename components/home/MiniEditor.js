"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePreview } from "@/components/editor/usePreview";
import { makeStage, drawFrame } from "@/lib/editor/draw";
import { segs, total, split, removeClip, moveClip, clipOf, wordsOf } from "@/lib/editor/doc";
import { rules, run } from "@/lib/editor/ops";
import { raw, edit, still, B } from "./reel";
import { stills, clip, SHOTS } from "./footage";

// A small version of the editor on the home page. Same engine, same commands, real footage.
const I = { play: "M8 5v14l11-7z", pause: "M7 5h3.5v14H7z M13.5 5H17v14h-3.5z", undo: "M9 7L4 12l5 5 M4 12h10a6 6 0 0 1 0 12", split: "M12 3v18 M8 8l-4 4 4 4 M16 8l4 4-4 4", bin: "M5 7h14 M10 7V4h4v3 M7 7l1 13h8l1-13", plus: "M12 5v14 M5 12h14", up: "M12 19V5 M6 11l6-6 6 6", on: "M4 9v6h4l5 4V5L8 9z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12", off: "M4 9v6h4l5 4V5L8 9z M17 9.5l5 5 M22 9.5l-5 5", redo: "M4 12a8 8 0 1 0 2.5-5.8 M4 4v4.5h4.5" };
const Ic = ({ n, fill }) => <svg viewBox="0 0 24 24" width="18" height="18" fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;
const LOOK = [["none", "Original"], ["reel", "Reel"], ["golden", "Golden hour"], ["night", "Night city"], ["noir", "Noir"], ["retro", "Retro tape"]];
const CAP = [["pop", "Pop"], ["glide", "Glide"], ["poster", "Poster"], ["neon", "Neon"]];
const CUT = [["none", "Hard cut"], ["zoom", "Zoom"], ["whip", "Whip"], ["flash", "Flash"]];
const ASK = "Cut this to the beat, big captions";
const clock = (t) => `0:${String(Math.floor(t)).padStart(2, "0")}.${Math.floor((t % 1) * 10)}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function MiniEditor({ active }) {
  const [M, setM] = useState(null), [doc, setDoc] = useState(raw), [past, setPast] = useState([]), [sel, setSel] = useState(null), [log, setLog] = useState([]), [say, setSay] = useState(""), [quiet, setQuiet] = useState(true), [busy, setBusy] = useState(false), [thumbs, setThumbs] = useState({}), [looks, setLooks] = useState({});
  const box = useRef(null), track = useRef(null), head = useRef(null), clk = useRef(null), ptr = useRef(null), file = useRef(null), amb = useRef(null), live = useRef({}), auto = useRef("idle"), empty = useMemo(() => new Map(), []);
  const D = total(doc), S = segs(doc); live.current = { doc, D, M };
  const tick = useCallback((t) => { const { D } = live.current; if (head.current) head.current.style.left = `${(t / Math.max(D, 0.1)) * 100}%`; if (clk.current) clk.current.textContent = clock(t); }, []);
  const pv = usePreview({ doc, assets: M || empty, W: 720, H: 1280, onTick: tick, locked: !M, quiet });
  const set = useCallback((next) => { const d = live.current.doc, n = typeof next === "function" ? next(d) : next; if (n === d) return false; setPast((p) => [...p.slice(-30), d]); setDoc(n); return true; }, []);
  const undo = () => setPast((p) => { if (p.length) setDoc(p.at(-1)); return p.slice(0, -1); });
  const take = (m) => setThumbs((t) => ({ ...t, [m.id]: m.still.toDataURL("image/jpeg", 0.8) }));

  useEffect(() => { // pictures first, then each clip starts to move as soon as it is here
    let on = true; stills().then(async (m) => { if (!on || !m.size) return; setM((o) => new Map([...m, ...(o || [])])); m.forEach(take); await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true }))); for (const s of [1, 0, 2, 3, 5, 4]) { const v = await clip(SHOTS[s].id); if (!on) return; if (v) setM((o) => new Map(o).set(v.id, v)); } }); return () => { on = false; }; }, []);
  useEffect(() => { // what each look does to this footage, made with the real grader
    const m = M?.get("steps") || M?.values().next().value; if (!m) return; const R = makeStage(90, 120), c = document.createElement("canvas"); c.width = 90; c.height = 120; const g = c.getContext("2d"), o = {}, d = raw(), one = { ...d, clips: [clipOf({ id: m.id, kind: "photo" })] }; for (const [id] of LOOK) { try { drawFrame(R, g, { ...one, look: { ...d.look, id } }, 0.1, { get: () => ({ el: m.still, w: m.still.width, h: m.still.height, id: m.id }) }); o[id] = c.toDataURL("image/jpeg", 0.8); } catch { /* the label is enough */ } } R.free(); setLooks(o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!M]);

  const command = useCallback((text) => { // the same words the real editor understands
    if (/start over|reset|shuru se/i.test(text)) { set({ ...raw(), clips: live.current.doc.clips.some((c) => !raw().clips.some((r) => r.a === c.a)) ? live.current.doc.clips : raw().clips }); return ["Back to the raw clips"]; }
    if (/beat|reel bana|edit (this|it)|make (a|the) reel/i.test(text)) { set(edit(live.current.doc)); return [`13 cuts on the beat`, "Captions in Pop", "Colour set to Reel"]; }
    const d = live.current.doc, { ops } = rules(text, {}); if (ops.some((o) => o.op === "undo")) { undo(); return ["Last change undone"]; }
    const r = ops.length ? run(d, ops, { info: (a) => live.current.M?.get(a) }) : { doc: d, did: [] }; if (r.did.length) { set(r.doc); return r.did; } return null;
  }, [set]);
  const send = async (text) => { const q = text.trim(); if (!q || busy) return; setSay(""); setBusy(true); setLog((l) => [...l.slice(-3), { q }]); await wait(420); const did = command(q); setLog((l) => [...l.slice(0, -1), { q, did: did || ["That one needs the full editor"], full: !did }]); setBusy(false); };
  useEffect(() => { const e = box.current?.querySelector(".w1-log"); if (e) e.scrollTop = 1e5; }, [log]);

  // plays by itself once, until the visitor takes over
  const stop = () => { if (auto.current !== "done") { if (auto.current === "run") setSay((v) => (ASK.startsWith(v) ? "" : v)); auto.current = "done"; ptr.current?.classList.remove("on"); } };
  const goTo = async (q, dx = 0.5, dy = 0.5) => { const e = box.current?.querySelector(q), p = ptr.current; if (!e || !p) return; let x = e.offsetWidth * dx, y = e.offsetHeight * dy, n = e; while (n && n !== box.current) { x += n.offsetLeft - (n.scrollLeft && n !== e ? n.scrollLeft : 0); y += n.offsetTop; n = n.offsetParent; } p.style.transform = `translate(${x}px,${y}px)`; await wait(760); };
  const press = async () => { ptr.current?.classList.add("dn"); await wait(150); ptr.current?.classList.remove("dn"); };
  useEffect(() => {
    if (!active || !M || auto.current !== "idle") return; auto.current = "run"; const on = () => auto.current === "run", reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      if (reduce) { set(edit(live.current.doc)); auto.current = "done"; return; }
      ptr.current.classList.add("on"); await goTo(".w1-say input", 0.3); if (!on()) return; await press(); for (let i = 1; i <= ASK.length; i++) { if (!on()) return; setSay(ASK.slice(0, i)); await wait(26); } await goTo(".w1-say button"); if (!on()) return; await press(); await send(ASK); if (!on()) return; pv.seek(0); await wait(500); await goTo(".w1-play"); if (!on()) return; await press(); pv.setPlay(true); await wait(3600);
      for (const [q, f] of [['[data-look="golden"]', (d) => ({ ...d, look: { ...d.look, id: "golden" } })], ['[data-cap="poster"]', (d) => ({ ...d, caps: { ...d.caps, style: "poster" } })], ['[data-look="reel"]', (d) => ({ ...d, look: { ...d.look, id: "reel" } })]]) { if (!on()) return; await goTo(q); if (!on()) return; await press(); set(f); await wait(2600); }
      stop();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, M]);
  useEffect(() => { if (!active) pv.setPlay(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [active]);

  useEffect(() => { if (!M || !active) return; const id = setInterval(() => { const c = pv.ref.current, a = amb.current; if (c && a && !document.hidden) a.getContext("2d").drawImage(c, 0, 0, 18, 32); }, 140); return () => clearInterval(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [M, active]); // the room around the screen takes its light

  // timeline: drag anywhere to scrub, drag a clip to move it
  const atX = (x) => { const r = track.current.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)) * live.current.D; };
  const scrub = (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); pv.setPlay(false); pv.seek(atX(e.clientX)); const mv = (q) => pv.seek(atX(q.clientX)), t = e.currentTarget, up = () => { t.removeEventListener("pointermove", mv); t.removeEventListener("pointerup", up); }; t.addEventListener("pointermove", mv); t.addEventListener("pointerup", up); };
  const grab = (e, id) => { if (e.button) return; e.stopPropagation(); const el = e.currentTarget, x0 = e.clientX; let moved = false; el.setPointerCapture(e.pointerId); const mv = (q) => { const dx = q.clientX - x0; if (!moved && Math.abs(dx) < 5) return; moved = true; el.classList.add("drag"); el.style.translate = `${dx}px 0`; }, up = (q) => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.classList.remove("drag"); el.style.translate = ""; if (!moved) { setSel(id); pv.seek(atX(q.clientX)); return; } const t = atX(q.clientX), L = segs(live.current.doc); let to = L.findIndex((s) => t < s.t + s.d / 2); if (to < 0) to = L.length; set((d) => moveClip(d, id, to)); }; el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); };
  const cutHere = () => set((d) => split(d, pv.now())), del = () => { const id = S.some((s) => s.c.id === sel) ? sel : S.find((s) => pv.now() < s.t + s.d)?.c.id; set((d) => removeClip(d, id)); setSel(null); };
  async function add(list) { const files = [...list].slice(0, 6); stop(); const { openFile } = await import("@/lib/templates/media"); for (const f of files) { try { const m = await openFile(f), a = { ...m, id: `u${Date.now()}${Math.random().toString(36).slice(2, 5)}` }; a.still = await still(m.el, m.w, m.h); const c = { ...clipOf(a), e: a.kind === "video" ? Math.min(a.dur, 6) : 2 }; setM((o) => new Map(o).set(a.id, a)); take(a); set((d) => ({ ...d, clips: [c, ...d.clips] })); pv.seek(0); setLog((l) => [...l.slice(-3), { q: null, did: ["Your clip is in. It stays on this device"] }]); } catch (e) { setLog((l) => [...l.slice(-3), { q: null, did: [e.message] }]); } } }
  const keys = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); pv.setPlay((p) => !p); } else if (k === "s") cutHere(); else if (k === "delete" || k === "backspace") del(); else if (k === "z" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); } };

  const words = wordsOf(doc), beats = Math.floor(D / B);
  return (
    <div className="w1" ref={box} onPointerDownCapture={(e) => e.isTrusted && stop()} onKeyDown={(e) => { if (e.isTrusted) stop(); keys(e); }} tabIndex={0} role="group" aria-label="Try the editor" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }} data-testid="mini-editor">
      <div className="w1-top"><b>friday-drop</b><span>9:16</span><i /><button type="button" className="w1-b" onClick={() => file.current.click()} data-testid="mini-add"><Ic n="plus" />Add your clip</button><a href="/editor" className="btn-key sm">Open editor</a><input ref={file} type="file" hidden multiple accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp" onChange={(e) => { add(e.target.files); e.target.value = ""; }} /></div>
      <div className="w1-chat">
        <div className="w1-log" aria-live="polite">{!log.length && <p className="w1-hint">Tell it what you want.<br />English, Urdu or Roman Urdu.</p>}{log.map((l, i) => <div key={i}>{l.q && <p className="me">{l.q}</p>}{l.did ? <ul>{l.did.map((d) => <li key={d}>{d}</li>)}{l.full && <li><a href="/editor">Open the editor</a></li>}</ul> : <i className="w1-dots"><u /><u /><u /></i>}</div>)}</div>
        <div className="w1-try">{["Black and white", "Captions neon", "Undo"].map((t) => <button key={t} type="button" onClick={() => send(t)}>{t}</button>)}</div>
        <form className="w1-say" onSubmit={(e) => { e.preventDefault(); send(say); }}><input value={say} onChange={(e) => setSay(e.target.value)} placeholder="Captions peele karo" aria-label="Tell the editor what to change" data-testid="mini-say" /><button type="submit" aria-label="Send" disabled={!say.trim()}><Ic n="up" /></button></form>
      </div>
      <div className="w1-view"><canvas className="w1-amb" ref={amb} width="18" height="32" aria-hidden="true" /><canvas ref={pv.ref} width={pv.pw} height={pv.ph} onClick={() => pv.setPlay((p) => !p)} data-testid="mini-canvas" /></div>
      <div className="w1-side">
        <h3>Colour</h3><div className="w1-looks">{LOOK.map(([id, n]) => <button key={id} type="button" data-look={id} aria-pressed={doc.look.id === id} onClick={() => set((d) => ({ ...d, look: { ...d.look, id } }))}><span style={looks[id] ? { backgroundImage: `url(${looks[id]})` } : undefined} />{n}</button>)}</div>
        <h3>Captions</h3><div className="w1-chips">{CAP.map(([id, n]) => <button key={id} type="button" data-cap={id} aria-pressed={doc.caps.on && doc.caps.style === id} onClick={() => set((d) => (Object.keys(d.words).length ? { ...d, caps: { ...d.caps, on: !(d.caps.on && d.caps.style === id), style: id } } : { ...edit(d), caps: { ...edit(d).caps, style: id } }))}>{n}</button>)}</div>
        <h3>Cuts</h3><div className="w1-chips">{CUT.map(([id, n]) => <button key={id} type="button" aria-pressed={doc.trans.id === id} onClick={() => set((d) => ({ ...d, trans: { ...d.trans, id, all: true } }))}>{n}</button>)}</div>
      </div>
      <div className="w1-bar"><button type="button" onClick={undo} disabled={!past.length} aria-label="Undo"><Ic n="undo" /></button><button type="button" onClick={cutHere} aria-label="Split at the playhead" data-testid="mini-split"><Ic n="split" /></button><button type="button" onClick={del} aria-label="Delete clip" data-testid="mini-del"><Ic n="bin" /></button><button type="button" className="w1-play" onClick={() => pv.setPlay((p) => !p)} aria-label={pv.play ? "Pause" : "Play"} data-testid="mini-play"><Ic n={pv.play ? "pause" : "play"} fill /></button><span className="w1-t"><b ref={clk}>0:00.0</b> / {clock(D)}</span><button type="button" onClick={() => setQuiet((q) => !q)} aria-pressed={!quiet} aria-label={quiet ? "Turn sound on" : "Turn sound off"} data-testid="mini-sound"><Ic n={quiet ? "off" : "on"} /></button></div>
      <div className="w1-tl" onPointerDown={scrub} data-testid="mini-timeline"><div className="w1-in" ref={track}>
        <div className="w1-rule" aria-hidden="true">{Array.from({ length: Math.ceil(D) }, (_, i) => <i key={i} style={{ left: `${(i / D) * 100}%` }}>{i % 2 ? "" : `${i}s`}</i>)}</div>
        <div className="w1-v">{S.map((s) => <button type="button" key={s.c.id} className={sel === s.c.id ? "on" : ""} style={{ left: `${(s.t / D) * 100}%`, width: `${(s.d / D) * 100}%`, backgroundImage: thumbs[s.c.a] ? `url(${thumbs[s.c.a]})` : undefined }} onPointerDown={(e) => grab(e, s.c.id)} aria-label={`Clip, ${s.d.toFixed(1)} seconds`} />)}</div>
        <div className="w1-w" aria-hidden="true">{doc.caps.on && words.map((w) => <i key={w.a + w.src} style={{ left: `${(w.s / D) * 100}%`, width: `${((w.e - w.s) / D) * 100}%` }}>{w.w}</i>)}</div>
        <div className={`w1-m ${doc.music.id ? "on" : ""}`} aria-hidden="true">{Array.from({ length: Math.min(beats * 4, 240) }, (_, i) => <i key={i} style={{ height: `${i % 4 === 0 ? 92 : i % 4 === 2 ? 54 : 22 + ((i * 7) % 5) * 6}%` }} />)}</div>
        <div className="w1-head" ref={head}><i /></div>
      </div></div>
      <svg className="w1-ptr" ref={ptr} viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 3l14 8.2-6.2 1.6L9.6 19z" fill="#fff" stroke="#0b0b0a" strokeWidth="1.4" strokeLinejoin="round" /></svg>
    </div>
  );
}
