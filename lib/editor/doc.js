// The edit itself, as plain data. Nothing here touches the page, so every edit can be undone,
// saved and tested. Clips sit on one magnetic track; texts, B-roll and effects hang on a moment of
// the ORIGINAL recording ({ a: asset, s: second }), so they stay with the right words after a cut.
import { warp, unwarp } from "./director";
const FILLER = /^(u+m+|u+h+|e+r+m*|h+m+|a+h+m*|mm+|اممم*|اہہ*|ہمم*)[.,!?…]*$/i;
export const isFiller = (w) => FILLER.test(w);
let n = 0; export const uid = (p = "c") => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const MIN = 0.12;

export const blank = () => ({ v: 1, format: "9:16", fill: "crop", clips: [], items: [], words: {}, caps: { on: true, style: "pop", y: 0.74, size: 1, color: null, lang: "original" }, look: { id: "none", amt: 1, bright: 0, contrast: 0, sat: 0, warm: 0, vig: 0, grain: 0 }, trans: { id: "none", d: 0.4 }, music: { id: null, vol: 0.5, duck: true }, voice: { vol: 1, clean: false }, frame: "full", bars: false, progress: false, bg: "none", jump: false, sfx: true, accent: "#d4ff3a", preset: null, scene: null, tone: 0, beats: null, hits: null, kick: 0.05, pulse: 0, outro: false });
export const clipOf = (m) => ({ id: uid(), a: m.id, s: 0, e: m.kind === "video" ? m.dur : 3.5, speed: 1, vol: 1, x: null, y: null, z: 1, tr: null });

const SEG = new WeakMap();
export function segs(doc) { let r = SEG.get(doc.clips); if (!r) { let t = 0; r = doc.clips.map((c) => { const d = (c.e - c.s) / c.speed, o = { c, t, d }; t += d; return o; }); r.D = t; SEG.set(doc.clips, r); } return r; }
export const total = (doc) => segs(doc).D;
export function at(doc, t) { const S = segs(doc); if (!S.length) return null; let i = 0; while (i < S.length - 1 && t >= S[i].t + S[i].d - 1e-6) i++; const { c, t: t0, d } = S[i]; return { i, c, t0, d, lt: clamp(t - t0, 0, d), src: Math.min(c.curve ? c.s + warp(c.curve, clamp((t - t0) / d)) * (c.e - c.s) : c.s + clamp(t - t0, 0, d) * c.speed, c.e - 0.001) }; }
// where a moment of a recording lands in the edit; null when it was cut away
export function toEdit(doc, a, s, slack = 0) { if (doc.vo && a === doc.vo.a) { const t = (doc.vo.at || 0) + s; return t >= 0 && t <= total(doc) ? t : null; } for (const g of segs(doc)) if (g.c.a === a && s >= g.c.s - slack - 1e-6 && s <= g.c.e + slack) return g.t + (g.c.curve ? unwarp(g.c.curve, (s - g.c.s) / (g.c.e - g.c.s)) * g.d : clamp((s - g.c.s) / g.c.speed, 0, g.d)); return null; }
export function near(doc, a, s) { const hit = toEdit(doc, a, s); if (hit != null) return hit; let best = null, q = 1e9; for (const g of segs(doc)) if (g.c.a === a) for (const [p, t] of [[g.c.s, g.t], [g.c.e, g.t + g.d]]) if (Math.abs(p - s) < q) { q = Math.abs(p - s); best = t; } return best ?? 0; }
export const anchor = (doc, t) => { const p = at(doc, t); return p ? { a: p.c.a, s: +p.src.toFixed(3) } : { a: null, s: 0 }; };

const PL = new WeakMap(); // items with their place in the edit, cut ones left out
export function placed(doc) { let m = PL.get(doc.items); if (m && m.clips === doc.clips && m.vo === doc.vo) return m; const D = total(doc); m = doc.items.map((it) => { const t = it.pin === "start" ? it.at || 0 : it.pin === "end" ? Math.max(0, D - it.d) : toEdit(doc, it.a, it.s, 0.3); return t == null || t >= D - 0.05 ? null : { ...it, t, d: Math.min(it.d, D - t) }; }).filter(Boolean).sort((p, q) => p.t - q.t); m.clips = doc.clips; m.vo = doc.vo; PL.set(doc.items, m); return m; }

const WD = new WeakMap(); // the words that are still in, on edit time
export function wordsOf(doc) { let r = WD.get(doc.clips); if (r && r.src === doc.words && r.vo === doc.vo) return r; r = []; if (doc.vo) { const D = total(doc); for (const w of doc.words[doc.vo.a] || []) if (!isFiller(w.w) && w.s + doc.vo.at < D) r.push({ ...w, a: doc.vo.a, src: w.s, s: w.s + doc.vo.at, e: Math.max(w.e, w.s + 0.08) + doc.vo.at }); } for (const g of segs(doc)) for (const w of doc.words[g.c.a] || []) { const mid = (w.s + w.e) / 2; if (mid < g.c.s || mid > g.c.e || isFiller(w.w)) continue; const s = g.t + Math.max(0, w.s - g.c.s) / g.c.speed, e = g.t + Math.min(g.c.e - g.c.s, w.e - g.c.s) / g.c.speed; r.push({ ...w, a: g.c.a, src: w.s, s, e: Math.max(e, s + 0.08) }); } r.src = doc.words; r.vo = doc.vo; if (doc.vo) r.sort((p, q) => p.s - q.s); WD.set(doc.clips, r); return r; }
export function linesOf(words, max = 9) { const out = []; let cur = null; words.forEach((w, i) => { const p = words[i - 1]; if (!cur || cur.words.length >= max || (p && (w.s - p.e > 0.6 || p.a !== w.a || /[.!?۔؟।]$/.test(p.w)))) { cur = { words: [], s: w.s, e: w.e, a: w.a, src: w.src ?? w.s, text: "" }; out.push(cur); } cur.words.push(w); cur.e = w.e; cur.srcE = (w.src ?? w.s) + (w.e - w.s); cur.text += (cur.text ? " " : "") + w.w; }); return out; }

/* ---------- cutting ---------- */
const keepIf = (l) => l.filter((c) => c.e - c.s >= MIN * Math.min(1, c.speed));
export function cutRange(doc, a, s, e) { if (e - s < 0.02) return doc; const clips = keepIf(doc.clips.flatMap((c) => (c.a !== a || e <= c.s || s >= c.e ? [c] : [{ ...c, e: Math.max(c.s, s) }, { ...c, id: uid(), s: Math.min(c.e, e), tr: null }]))); return clips.length ? { ...doc, clips } : doc; }
export function cutTime(doc, t0, t1) { let d = doc; for (const g of [...segs(doc)].reverse()) { const a = Math.max(t0, g.t), b = Math.min(t1, g.t + g.d); if (b - a < 0.02) continue; const i = d.clips.indexOf(g.c), s = g.c.s + (a - g.t) * g.c.speed, e = g.c.s + (b - g.t) * g.c.speed; d = { ...d, clips: [...d.clips.slice(0, i), ...keepIf([{ ...g.c, e: s }, { ...g.c, id: uid(), s: e, tr: null }]), ...d.clips.slice(i + 1)] }; } return d.clips.length ? d : doc; }
export function restoreRange(doc, a, s, e) { const L = doc.clips, i = L.findLastIndex((c) => c.a === a && c.e <= s + 0.3), nx = L[i + 1]; if (i >= 0) { const c = L[i], join = nx && nx.a === a && nx.s >= s - 0.3 && nx.s - e < 0.25 && nx.speed === c.speed; const c2 = { ...c, e: join ? nx.e : Math.max(c.e, e) }; return { ...doc, clips: [...L.slice(0, i), c2, ...L.slice(join ? i + 2 : i + 1)] }; } const j = L.findIndex((c) => c.a === a && c.s >= e - 0.3); if (j >= 0) return { ...doc, clips: L.map((c, k) => (k === j ? { ...c, s: Math.min(c.s, s) } : c)) }; return { ...doc, clips: [...L, { ...clipOf({ id: a, kind: "video", dur: e }), s, e }] }; }
export function split(doc, t) { const p = at(doc, t); if (!p || p.lt < MIN || p.d - p.lt < MIN) return doc; const m = p.src; return { ...doc, clips: [...doc.clips.slice(0, p.i), { ...p.c, e: m, curve: null }, { ...p.c, id: uid(), s: m, tr: null, curve: null }, ...doc.clips.slice(p.i + 1)] }; }
export const removeClip = (doc, id) => (doc.clips.length > 1 ? { ...doc, clips: doc.clips.filter((c) => c.id !== id) } : doc);
export const patchClip = (doc, id, p) => ({ ...doc, clips: doc.clips.map((c) => (c.id === id ? { ...c, ...p } : c)) });
export function moveClip(doc, id, to) { const i = doc.clips.findIndex((c) => c.id === id), c = doc.clips[i], L = doc.clips.filter((x) => x.id !== id); L.splice(clamp(to > i ? to - 1 : to, 0, L.length), 0, c); return { ...doc, clips: L }; }
export const patchItem = (doc, id, p) => ({ ...doc, items: doc.items.map((c) => (c.id === id ? { ...c, ...p } : c)) });
export const addItem = (doc, it) => ({ ...doc, items: [...doc.items, { id: uid("i"), ...it }] });

/* ---------- pauses ---------- */
export const GAPS = { gentle: 0.9, normal: 0.5, tight: 0.28 };
const loud = (env, a, b, v = 0.2) => { if (!env) return false; let n = 0, m = 0; for (let i = Math.floor(a * 50); i < b * 50 && i < env.length; i++) { m++; if (env[i] > v) n++; } return m > 0 && n / m > 0.35; };
export function keepsOf(words, dur, env, gap = 0.5) {
  const say = (words || []).filter((w) => !isFiller(w.w)), pad = gap < 0.4 ? 0.09 : 0.16;
  if (say.length) {
    const um = words.filter((w) => isFiller(w.w)), out = [{ s: Math.max(0, say[0].s - 0.2), e: say[0].e }];
    for (let i = 1; i < say.length; i++) { const p = out.at(-1), w = say[i], g = w.s - p.e, f = um.some((q) => q.s >= p.e - 0.05 && q.e <= w.s + 0.05); if ((g <= gap && !f) || (!f && loud(env, p.e + 0.1, w.s - 0.1))) p.e = Math.max(p.e, w.e); else { p.e += Math.max(0, Math.min(pad, g / 2)); out.push({ s: w.s - Math.max(0, Math.min(pad * 0.75, g / 2)), e: w.e }); } }
    out.at(-1).e = Math.min(dur, out.at(-1).e + 0.4); return out.map((k) => ({ s: Math.max(0, k.s), e: Math.min(dur, k.e) })).filter((k) => k.e - k.s > 0.06);
  }
  if (!env) return [{ s: 0, e: dur }]; const out = []; let q = 0; // no words: go by loudness
  for (let i = 0; i <= env.length; i++) { if (env[i] > 0.07) { const t = i / 50; if (!out.length || t - out.at(-1).e > gap) out.push({ s: Math.max(0, t - pad), e: t }); out.at(-1).e = t + 0.02; q++; } } if (q < 10) return [{ s: 0, e: dur }]; return out.map((k) => ({ s: k.s, e: Math.min(dur, k.e + pad) }));
}
export function cutPauses(doc, info, level = "normal") { // info(assetId) -> { dur, env, silent }
  const K = {}; const clips = keepIf(doc.clips.flatMap((c) => { const m = info(c.a); if (!m || m.kind === "photo" || !m.env) return [c]; const ks = (K[c.a] ||= keepsOf(doc.words[c.a], m.dur, m.env, GAPS[level] || 0.5)); return ks.map((k, i) => ({ ...c, id: i ? uid() : c.id, s: Math.max(c.s, k.s), e: Math.min(c.e, k.e), tr: i ? null : c.tr })).filter((x) => x.e - x.s > 0.06); }));
  return clips.length ? { ...doc, clips } : doc;
}
// the best parts of a video without speech, in order, cut on the beat
export function highlights(doc, info, target, beat = 0.5, n = 4) { // n beats per shot; every file is used at least once
  const cand = []; for (const c of doc.clips) { const m = info(c.a); if (!m || m.kind === "photo") { cand.push({ c, s: c.s, e: c.s + beat * n, q: 0.6 }); continue; } const len = Math.min(beat * n, c.e - c.s); for (let s = c.s; s + len <= c.e + 0.01; s += len) { const f = (m.scan || []).filter((x) => x.t >= s && x.t < s + len); const q = f.length ? f.reduce((a, x) => a + Math.min(0.35, x.diff) * 1.4 + x.sharp * 0.8 + (x.light > 0.12 && x.light < 0.92 ? 0.25 : 0), 0) / f.length : 0.4; cand.push({ c, s, e: s + len, q }); } }
  if (!cand.length) return doc; const want = Math.max(1, Math.round(target / (beat * n))), pick = []; const pool = [...cand].sort((a, b) => b.q - a.q); for (const a of new Set(cand.map((c) => c.c.a))) if (new Set(cand.map((c) => c.c.a)).size > 1) pick.push(pool.splice(pool.findIndex((p) => p.c.a === a), 1)[0]); while (pick.length < want && pool.length) { const far = pool.findIndex((p) => pick.every((k) => k.c.a !== p.c.a || Math.abs(k.s - p.s) > beat * 5)); pick.push(pool.splice(Math.max(0, far), 1)[0]); }
  pick.sort((a, b) => cand.indexOf(a) - cand.indexOf(b)); return { ...doc, clips: pick.map((p) => ({ ...p.c, id: uid(), s: p.s, e: Math.min(p.c.e, p.e), tr: null })) };
}
// shorten speech to about `sec` by keeping the strongest whole lines, never cutting mid-sentence
export function toLength(doc, sec, keep = null) { const D = total(doc); if (D <= sec + 0.5) return doc; const L = linesOf(wordsOf(doc), 14); if (L.length < 3) return cutTime(doc, sec, D); const span = L.map((l, i) => ({ i, a: i ? (L[i - 1].e + l.s) / 2 : 0, b: L[i + 1] ? (l.e + L[i + 1].s) / 2 : D, q: (keep?.has(i) ? 5 : 0) + (i === 0 ? 3 : 0) + (i === L.length - 1 ? 1.5 : 0) + l.words.filter((w) => w.k).length * 0.8 + Math.min(1, l.words.length / 8) - (i / L.length) * 0.4 })); let left = sec; const on = new Set(); for (const s of [...span].sort((p, q) => q.q - p.q)) { const d = s.b - s.a; if (d <= left + 0.6) { on.add(s.i); left -= d; } } let out = doc; for (const s of [...span].reverse()) if (!on.has(s.i)) out = cutTime(out, s.a, s.b); return out; }

/* ---------- emphasis ---------- */
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");
export function markKeys(words, keys) { const set = new Set(keys.flatMap((k) => k.split(/\s+/)).map(norm).filter((k) => k.length > 2)); let last = -9; return words.map((w, i) => { const k = set.has(norm(w.w)) && i - last > 2; if (k) last = i; return { ...w, k }; }); }
export function plainKeys(words) { return linesOf(words, 8).filter((_, i) => i % 2 === 0).map((l) => l.words.reduce((a, b) => (norm(b.w).length > norm(a.w).length ? b : a)).w); }
export function autoZoom(doc, { every = 2.6, z = 0.16, kind = "punch" } = {}) { const rest = doc.items.filter((i) => !(i.kind === "fx" && i.auto)); const ws = wordsOf(doc); let last = -9; const add = []; const hit = (a, s, t) => { last = t; add.push({ id: uid("i"), kind: "fx", fx: kind, auto: true, a, s, d: kind === "push" ? 2.6 : 1.5, z }); }; if (ws.length) { for (const w of ws) if (w.k && w.s - last > every) hit(w.a, w.src, w.s); } else for (const g of segs(doc)) if (g.t - last > every && g.d > 0.8) hit(g.c.a, g.c.s + 0.02, g.t); return { ...doc, items: [...rest, ...add] }; }
