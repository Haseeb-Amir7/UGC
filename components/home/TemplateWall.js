"use client";
import { useEffect, useRef, useState } from "react";
import { scrollTo } from "@/lib/ui/clock";
import { useScene, dust, clamp, ease } from "./World";

import { clip, picture, sheet, SHOTS } from "./footage";

// Twelve templates on the inside of a curved wall over a dark glossy floor. The one in front plays,
// drawn by the same code that exports the video. Scroll walks along the wall. The visitor's own
// footage can be dropped in and the whole wall is edited again with it.
export const CARDS = [["first-drop", "First Drop"], ["behind-you", "Behind You"], ["hard-cut", "Hard Cut"], ["polaroids", "Polaroids"], ["price-drop", "Price Drop"], ["word-pop", "Word Pop"], ["contact-sheet", "Contact Sheet"], ["whip-pan", "Whip Pan"], ["cover-story", "Cover Story"], ["three-reasons", "Three Reasons"], ["paper-quote", "Paper Quote"], ["triptych", "Triptych"]];
const N = CARDS.length, STEP = 0.34, TW = 270, TH = 480, MEDIA = { "first-drop": [8, 6, 12], "hard-cut": ["steps", 9, "shoes", 11, "board", "coat"], polaroids: [9, 12, 7, 11, 8], "price-drop": [8, 12], "word-pop": ["man"], "contact-sheet": [6, 7, 8, 9, 11, 12, 13, 14, 15], "whip-pan": ["coat", "steps", "shoes", "colour"], "cover-story": [0, 1, 9, 5], "three-reasons": [6], "paper-quote": ["man"], triptych: ["steps", "coat", "shoes", 12, "colour", 9] };
const turn = (d) => ((((d + N / 2) % N) + N) % N) - N / 2; // the wall is a loop, so it never has an empty side
const Arrow = ({ r }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={r ? { rotate: "180deg" } : undefined}><path d="M19 12H5 M11 6l-6 6 6 6" /></svg>;
export default function TemplateWall() {
  const box = useRef(null), stage = useRef(null), pick = useRef(null), T = useRef({ pos: 0, goal: 0, mine: null, drag: 0 }), [at, setAt] = useState(0), [mine, setMine] = useState(null), [files, setFiles] = useState([]), [err, setErr] = useState("");
  T.current.mine = mine;
  useScene(box, (S, A) => {
    const s = T.current, far = dust(0, 400), L = S.layers(TW, TH, N), c = document.createElement("canvas"), g = (c.width = TW, c.height = TH, c.getContext("2d", { alpha: false })), cards = CARDS.map(([id], i) => ({ id, i, S: null, ms: null, has: false, want: false })); let K = null, alive = true, shown = -1, had = null, free = 0, img = null, playing = null;
    sheet().then((m) => { if (!m || !alive) return; img = m; for (const k of cards) { const a = (MEDIA[k.id] || ["man"])[0], i = typeof a === "number" ? a : SHOTS.find((z) => z.id === a)?.cell ?? 7; g.drawImage(m, (i % 4) * 240, Math.floor(i / 4) * 426, 240, 426, 0, 0, TW, TH); L.put(k.i, c); } });
    // the tool's drawing code is only fetched when the wall is close
    const boot = async () => { const [{ TEMPLATES, defaults }, { makeState, paint, openDemo, demoMask }, { loadFonts }, { planOf }] = await Promise.all([import("@/lib/templates/list"), import("@/lib/templates/media"), import("@/lib/templates/kit"), import("@/components/LiveTemplate")]); await loadFonts(); if (alive) { K = { TEMPLATES, defaults, makeState, paint, openDemo, demoMask, planOf, loadFonts }; for (const k of cards) k.tpl = TEMPLATES.find((z) => z.id === k.id); } }; let booted = false;
    const get = async (k) => { k.want = true; const own = s.mine; let ms; if (own) ms = own.slice(0, k.tpl.max); else if (MEDIA[k.id]) ms = await Promise.all(MEDIA[k.id].slice(0, k.tpl.max).map((a) => (typeof a === "number" ? picture(img, a) : clip(a)))); else ms = await Promise.all(k.tpl.demo.map((d) => K.openDemo(d).catch(() => null))); ms = ms.filter(Boolean); if (!alive || own !== s.mine) return; if (!ms.length) ms = [picture(img, 7)];
      const ws = k.tpl.script || [], X = K.defaults(k.tpl), D = k.tpl.tail ? Math.min(ws.at(-1).e + 0.4, 14) + k.tpl.tail : K.planOf(k.tpl, ms.length, X); await K.loadFonts(Object.values(X).join(" ") + ws.map((q) => q.w).join(" ")); if (!alive || own !== s.mine) return; k.D = D; k.ms = ms; k.S = K.makeState({ tpl: k.tpl, g, W: TW, H: TH, media: ms, texts: X, accent: k.tpl.accent, bpm: k.tpl.bpm, words: ws, points: k.tpl.demoPoints || [], tail: k.tpl.tail || 0, D, mask: k.tpl.demoMask && !own && ms[0] ? K.demoMask(ms[0]) : null }); k.has = false; };
    const run = (k) => { if (playing === k) return; playing?.ms?.forEach((m) => m.kind === "video" && m.el.pause()); playing = k; if (k) { k.t0 = null; k.ms?.forEach((m) => m.kind === "video" && m.el.play().catch(() => {})); } };
    return {
      frame({ p, off, vh, t, dt, f, m }) {
        if (!booted) { booted = true; boot(); } if (had !== s.mine) { had = s.mine; for (const k of cards) { k.S = null; k.want = false; } run(null); }
        const come = clamp(1 - Math.abs(off) / vh), raw = p * (N - 1), f0 = Math.floor(raw), fr = raw - f0; s.goal = f0 + (fr < 0.5 ? 4 * fr ** 3 : 1 - (2 - 2 * fr) ** 3 / 2); s.pos += (s.goal - s.pos) * Math.min(1, 0.1 * f); const e = ease(clamp(come * 0.7 + p * 9)), here = off === 0;
        const h = Math.min(vh * (S.small ? 0.46 : 0.54), 560), w = h * 0.5625, R = Math.max(w * 4.1, 640), cy = -vh * (S.small ? 0 : 0.045), floor = cy - h / 2 - 10; S.begin(); far(S, t, { light: 0.34, op: clamp(come * 1.3), turn: 2 + s.pos * 0.12, z0: -1.1 }); let front = null, best = 9;
        for (const k of cards) { const d = turn(k.i - s.pos), a = d * STEP * (1 + (1 - e) * 0.9), o = Math.abs(d); if (o > 4.4) continue; const n = clamp(1 - o), x = Math.sin(a) * R, z = (1 - Math.cos(a)) * R * 0.75 + n * 60 - 40 + (1 - e) * (-900 - o * 260), y = cy + (1 - e) * (o * 60), light = 0.34 + 0.66 * ease(clamp(1.35 - o)), op = clamp(e * 2) * clamp(5 - o * 1.1); if (z > S.d * 0.86) continue; k.hit = d; S.add(x, y, z, -a, 0, 0, w, h, 18, 0, 0, 1, 1, light, op, 2 + k.i); if (!S.small) S.addMirror(floor, x, y, z, -a, 0, 0, w, h, 18, 0, 0, 1, 1, light, op, 2 + k.i); if (o < best) { best = o; front = k; } }
        S.draw(S.view({ rx: 0.035 + m.y * 0.04, ry: m.x * 0.08 }), { A: A.A, B: A.B, L: L.t, off, fog: [S.d * 1.4, S.d + Math.max(1900, S.W * 2.4)], floor: [floor, 0.34, h * 0.5] });
        if (K && img) { const nx = cards.filter((k) => !k.want && Math.abs(turn(k.i - s.pos)) < 3.2).sort((a, b) => Math.abs(turn(a.i - s.pos)) - Math.abs(turn(b.i - s.pos)))[0]; if (nx) get(nx); run(here && best < 0.5 && front?.S ? front : null); const fresh = cards.filter((k) => k.S && !k.has).sort((a, b) => Math.abs(turn(a.i - s.pos)) - Math.abs(turn(b.i - s.pos)))[0]; const t0 = performance.now(); if (t0 > free) { try { if (fresh) { K.paint(fresh.S, fresh.D * fresh.tpl.poster); L.put(fresh.i, c); fresh.has = true; } else if (playing) { playing.t0 ??= t - playing.tpl.poster * playing.D; K.paint(playing.S, (t - playing.t0) % playing.D); L.put(playing.i, c); } } catch { /* a frame that is not ready yet */ } const now = performance.now(); free = now + Math.min(160, Math.max(20, (now - t0) * 3)); } }
        const q = Math.round(s.pos); if (q !== shown) { shown = q; setAt(clamp(q, 0, N - 1)); }
      },
      free() { alive = false; run(null); },
    };
  });
  async function take(list) { const fs = [...(list || [])].slice(0, 12); if (!fs.length) return; setErr(""); const { openFile } = await import("@/lib/templates/media"); const ok = [], keep = []; for (const f of fs) { try { ok.push(await openFile(f)); keep.push(f); } catch (e) { setErr(e.message); } } if (ok.length) { setMine(ok); setFiles(keep); } }
  const jump = (i) => { const b = box.current, n = clamp(i, 0, N - 1); scrollTo(b.getBoundingClientRect().top + scrollY + ((b.offsetHeight - innerHeight) * n) / (N - 1)); };
  async function use(e, id) { if (e?.metaKey || e?.ctrlKey) return; e?.preventDefault(); if (files.length) { const st = await import("@/lib/engine/store"); await st.setHandoff({ files }, "template").catch(() => {}); } location.href = `/templates?t=${id}`; }
  useEffect(() => { const el = stage.current; let x0 = null; const dn = (e) => { x0 = e.clientX; }, up = (e) => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; const at = Math.round(T.current.goal); if (Math.abs(d) > 40) return jump(at - Math.sign(d)); const x = (e.clientX - innerWidth / 2) / innerWidth; if (Math.abs(x) < (innerWidth < 760 ? 0.36 : 0.11)) use(null, CARDS[at][0]); else jump(at + Math.sign(x)); }; el.addEventListener("pointerdown", dn); el.addEventListener("pointerup", up); return () => { el.removeEventListener("pointerdown", dn); el.removeEventListener("pointerup", up); }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [files]);
  const [id, name] = CARDS[at];
  return (
    <section className="tw2 pn" id="templates" ref={box} data-testid="template-wall"><div className="pn-in" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files); }}>
      <div className="hw pn-top tw2-top"><h2>{mine ? "Your footage, twelve ways" : "Pick one. Swap the footage."}</h2></div>
      <div className="pn-stage" ref={stage} />
      <div className="hw pn-foot"><div className="ar"><button type="button" onClick={() => jump(at - 1)} disabled={at === 0} aria-label="Previous template"><Arrow /></button><button type="button" onClick={() => jump(at + 1)} disabled={at === N - 1} aria-label="Next template"><Arrow r /></button></div><b key={id} aria-live="polite">{name}</b><button type="button" className="btn-line" onClick={() => pick.current.click()} data-testid="tw-try">{mine ? "Change footage" : "Try my footage"}</button><a href={`/templates?t=${id}`} className="btn-key" onClick={(e) => use(e, id)} data-testid="tw-use">Use it</a><input ref={pick} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" data-testid="tw-files" onChange={(e) => { take(e.target.files); e.target.value = ""; }} />{err && <p className="cu-err" role="alert">{err}</p>}</div>
    </div></section>
  );
}
