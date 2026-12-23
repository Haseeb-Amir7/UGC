// The timing brain of Auto Edit. Pure functions: what to keep, how source time maps to edited
// time, and how words, points and sound follow.
const FILLER = /^(u+m+|u+h+|e+r+m*|h+m+|a+h+m*|mm+|اممم*|اہہ*|ہمم*)[.,!?…]*$/i;

// words: [{ w, s, e }] in source seconds. env: loudness 0..1 at `rate` samples a second.
export function plan(words, dur, { cut = true, env = null, rate = 50 } = {}) {
  if (!cut || !words.length) return { keeps: [{ s: 0, e: dur }], removed: 0, fillers: 0 };
  const loud = (a, b) => { if (!env) return false; let n = 0, m = 0; for (let i = Math.floor(a * rate); i < b * rate && i < env.length; i++) { m++; if (env[i] > 0.2) n++; } return m > 0 && n / m > 0.35; }; // laughter, music or missed speech stays in
  const say = words.filter((w) => !FILLER.test(w.w)), fillers = words.length - say.length; if (!say.length) return { keeps: [{ s: 0, e: dur }], removed: 0, fillers: 0 };
  const raw = [{ s: Math.max(0, say[0].s - 0.22), e: say[0].e }];
  for (let i = 1; i < say.length; i++) { const p = raw.at(-1), w = say[i], gap = w.s - p.e, um = words.some((q) => FILLER.test(q.w) && q.s >= p.e - 0.05 && q.e <= w.s + 0.05); if (gap <= 0.5 && !um) p.e = Math.max(p.e, w.e); else if (!um && loud(p.e + 0.1, w.s - 0.1)) p.e = Math.max(p.e, w.e); else { const a = Math.min(0.16, gap / 2), z = Math.min(0.12, gap / 2); p.e += Math.max(0, a); raw.push({ s: w.s - Math.max(0, z), e: w.e }); } }
  raw.at(-1).e = Math.min(dur, raw.at(-1).e + 0.45); const keeps = raw.map((k) => ({ s: Math.max(0, k.s), e: Math.min(dur, k.e) })).filter((k) => k.e - k.s > 0.06), kept = keeps.reduce((a, k) => a + k.e - k.s, 0); return { keeps, removed: Math.max(0, dur - kept), fillers };
}
export const lengthOf = (keeps) => keeps.reduce((a, k) => a + k.e - k.s, 0);
export function toSource(keeps, t) { for (const k of keeps) { const d = k.e - k.s; if (t < d) return k.s + t; t -= d; } return Math.max(0, keeps.at(-1).e - 0.05); }
export function toEdit(keeps, s) { let t = 0; for (const k of keeps) { if (s < k.s) return t; if (s <= k.e) return t + s - k.s; t += k.e - k.s; } return t; }
export function moveWords(words, keeps) { return words.filter((w) => !FILLER.test(w.w) || keeps.length === 1).map((w) => { const s = toEdit(keeps, w.s), e = toEdit(keeps, w.e); return { ...w, s, e: Math.max(e, s + 0.08) }; }); }

// caption-sized lines for the language models: up to 8 words, broken at pauses and sentence ends
export function linesOf(words, max = 8) { const out = []; let cur = null; words.forEach((w, i) => { const p = words[i - 1]; if (!cur || cur.n >= max || (p && (w.s - p.e > 0.6 || /[.!?۔؟।]$/.test(p.w)))) { cur = { from: i, n: 0, s: w.s, e: w.e, text: "" }; out.push(cur); } cur.n++; cur.e = w.e; cur.text += (cur.text ? " " : "") + w.w; }); return out; }
// put rewritten lines back on the original timing
export function rewrite(lines, texts) { return lines.flatMap((l, i) => { const ws = String(texts[i] || "").split(/\s+/).filter(Boolean), sum = ws.reduce((a, w) => a + w.length + 2, 0); let t = l.s; return ws.map((w) => { const d = ((w.length + 2) / sum) * (l.e - l.s), o = { w, s: t, e: t + d * 0.96 }; t += d; return o; }); }); }
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");
export function markKeys(words, keys) { const set = new Set(keys.flatMap((k) => k.split(/\s+/)).map(norm).filter((k) => k.length > 2)); let last = -9; return words.map((w, i) => { const k = set.has(norm(w.w)) && i - last > 2; if (k) last = i; return { ...w, k }; }); }

// when no language model answers: an honest, plain plan from the words themselves
const HINT = { islamic: /allah|quran|namaz|dua\b|prophet|islam|اللہ|نماز|قرآن|دعا/i, estate: /house|property|plot|apartment|bedroom|marla|kanal|گھر|پلاٹ/i, education: /learn|student|exam|lesson|study|tip\b|سبق|امتحان|پڑھ/i, news: /news|reported|minister|police|breaking|خبر/i, announcement: /announce|launch|opening|introducing|join us|اعلان|افتتاح/i, business: /shop|store|order|price|customer|service|دکان|قیمت/i, vlog: /today i|vlog|trip|travel|morning routine|سفر/i };
export function plainPlan(lines) { const all = lines.map((l) => l.text).join(" "), field = Object.keys(HINT).find((k) => HINT[k].test(all)) || "podcast", first = (lines[0]?.text || "").split(/\s+/).slice(0, 6).join(" ").replace(/[.,!?۔،؟]+$/, ""); const keys = lines.filter((_, i) => i % 2 === 0).map((l) => l.text.split(/\s+/).reduce((a, b) => (norm(b).length > norm(a).length ? b : a), "")); return { field, kicker: "", title: first, name: "", cta: "Follow for more", points: [], keys, plain: true }; }
