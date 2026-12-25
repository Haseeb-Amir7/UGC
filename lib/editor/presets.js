// Edit styles: each one is a full recipe for the visitor's own footage. One tap, everything changes.
import { autoZoom, uid, segs, total, wordsOf, linesOf, anchor } from "./doc";

const P = (id, name, desc, o) => ({ id, name, desc, ...o });
export const PRESETS = [
  P("punchy", "Punchy", "Big words, fast zooms, flashes", { accent: "#ffe14d", caps: { style: "pop", y: 0.72 }, look: "crisp", trans: ["flash", 0.3], zoom: 0.2, title: "stamp", music: ["trap", 0.32], gap: "tight", jump: true, sfx: true }),
  P("clean", "Clean creator", "Tidy, bright, easy to watch", { accent: "#d4ff3a", caps: { style: "glide", y: 0.76 }, look: "fresh", trans: ["dissolve", 0.35], zoom: 0.12, title: "headline", music: ["lofi", 0.3], gap: "normal", jump: true, sfx: true }),
  P("cinema", "Cinematic", "Wide bars, film colour, slow moves", { accent: "#f2c879", caps: { style: "editorial", y: 0.76 }, look: "cinema", trans: ["dip", 0.7], zoom: 0.1, slow: true, title: "serif", music: ["cinema", 0.42], gap: "gentle", bars: true, sfx: false }),
  P("podcast", "Podcast clip", "Framed speaker, words fill as said", { accent: "#ffd23f", caps: { style: "karaoke", y: 0.86 }, look: "luxe", trans: ["none", 0.4], zoom: 0.08, slow: true, title: "headline", titleY: 0.105, titleSize: 0.62, hold: true, music: [null, 0], gap: "normal", frame: "card", progress: true, sfx: false }),
  P("product", "Product ad", "Poster words and a button at the end", { accent: "#d4ff3a", caps: { style: "poster", y: 0.7 }, look: "pop", trans: ["whip", 0.4], zoom: 0.18, title: "box", cta: true, music: ["house", 0.36], gap: "tight", jump: true, sfx: true }),
  P("story", "Story", "Warm film look, handwritten feel", { accent: "#ffb02e", caps: { style: "scribble", y: 0.74 }, look: "golden", trans: ["dissolve", 0.5], zoom: 0.1, slow: true, title: "hand", music: ["soft", 0.4], gap: "gentle", sfx: false }),
  P("teach", "Tutorial", "Steps on screen, clear labels", { accent: "#5ce1e6", caps: { style: "marker", y: 0.8 }, look: "crisp", trans: ["push", 0.4], zoom: 0.14, title: "headline", steps: true, music: ["lofi", 0.22], gap: "normal", progress: true, jump: true, sfx: true }),
  P("news", "News", "Name tag and a running strip", { accent: "#ff4b2e", caps: { style: "subtitles", y: 0.79 }, look: "crisp", trans: ["bars", 0.4], zoom: 0.08, title: "lower", ticker: true, music: ["soft", 0.16], gap: "normal", sfx: false }),
  P("hype", "Hype reel", "Best moments, cut to the beat", { accent: "#ff3df2", caps: { style: "glitch", y: 0.7 }, look: "night", trans: ["zoom", 0.32], all: true, zoom: 0.22, title: "outline", music: ["house", 0.6], gap: "tight", beat: true, sfx: true }),
  P("vlog", "Vlog", "Tape look, playful cuts", { accent: "#ff8ad8", caps: { style: "labels", y: 0.76 }, look: "retro", trans: ["spin", 0.45], zoom: 0.14, title: "hand", music: ["funk", 0.3], gap: "normal", jump: true, sfx: true }),
  P("calm", "Calm", "Quiet and respectful, no music", { accent: "#f2c879", caps: { style: "focus", y: 0.78 }, look: "emerald", trans: ["dissolve", 0.7], zoom: 0.07, slow: true, title: "serif", music: [null, 0], gap: "gentle", sfx: false }),
  P("luxe", "Luxury", "Muted colour, wide letters", { accent: "#e8dcc4", caps: { style: "focus", y: 0.8 }, look: "luxe", trans: ["dip", 0.6], zoom: 0.09, slow: true, title: "serif", music: ["cinema", 0.34], gap: "gentle", bars: true, sfx: false }),
];
export const presetById = (id) => PRESETS.find((p) => p.id === id);

const TY = { headline: 0.2, box: 0.2, stamp: 0.22, serif: 0.22, outline: 0.22, hand: 0.2, lower: 0.64 };
// texts: { title, kicker, name, cta, points: [{ a, s, text }] } from the AI plan (or plain words)
export function applyPreset(doc, id, plan = {}) {
  const p = presetById(id); if (!p) return doc; const words = wordsOf(doc).length > 0, wide = false;
  let d = { ...doc, scene: null, preset: id, accent: p.accent, caps: { ...doc.caps, on: true, style: p.caps.style, y: p.caps.y, size: 1, color: p.accent }, look: { ...doc.look, id: p.look, amt: 1 }, trans: { id: p.trans[0], d: p.trans[1], all: !!p.all }, music: { ...doc.music, id: p.music[0], vol: words ? p.music[1] : Math.max(0.5, p.music[1]) }, frame: p.frame || "full", bars: !!p.bars, progress: !!p.progress, jump: !!p.jump, sfx: p.sfx, clips: doc.clips.map((c) => (c.tr ? { ...c, tr: null } : c)) };
  if (!words && !p.music[0] && p.id !== "calm") d.music = { ...d.music, id: "soft" };
  const mine = d.items.filter((i) => !i.auto), add = [], D = total(d), t = plan.title && String(plan.title).trim();
  if (t) add.push({ id: uid("i"), auto: true, kind: "text", style: p.title, text: t, sub: p.title === "lower" ? plan.kicker || "" : "", pin: "start", at: p.hold ? 0 : 0.15, d: p.hold ? 9999 : p.title === "lower" ? 4.5 : 2.8, y: p.titleY ?? TY[p.title], size: p.titleSize || 1 });
  if (p.ticker && t) add.push({ id: uid("i"), auto: true, kind: "text", style: "ticker", text: [plan.kicker, t].filter(Boolean).join("   •   "), pin: "start", at: 0, d: 9999, y: 0.93 });
  if (p.steps) (plan.points || []).forEach((q, i) => add.push({ id: uid("i"), auto: true, kind: "text", style: "step", text: `${i + 1}. ${q.text}`, a: q.a, s: q.s, d: 3, y: 0.11 }));
  if (p.cta && D > 5) add.push({ id: uid("i"), auto: true, kind: "text", style: "button", text: plan.cta || "Order now", pin: "end", d: 2.6, y: 0.89, size: 1 });
  d = { ...d, items: [...mine, ...add] }; return p.zoom ? autoZoom(d, { z: p.zoom, kind: p.slow ? "push" : "punch", every: p.slow ? 4.5 : 2.6 }) : d;
}
