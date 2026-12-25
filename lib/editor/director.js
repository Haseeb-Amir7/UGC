// The director: turns raw takes into a reel the way an editor would, with no text and no frames.
// One take becomes several camera angles, speed bends inside a shot, and the camera moves with the song.
import { uid, clamp, linesOf, wordsOf } from "./doc";

/* ---------- camera angles, all made from the same recording ---------- */
// z: how much closer than the whole picture (lowest and highest), h: wanted head size in the frame,
// ax / ay: where the head sits, yaw / pitch: the picture turned in space, r: a slanted horizon
export const ANGLES = {
  wide: { size: 0, z: [1.05, 1.05], ax: 0.5, ay: 0.36 }, low: { size: 0, z: [1.14, 1.2], ax: 0.5, ay: 0.33, pitch: 0.12 },
  mid: { size: 1, z: [1.32, 1.65], h: 0.2, ax: 0.5, ay: 0.36 }, left: { size: 1, z: [1.36, 1.7], h: 0.21, ax: 0.36, ay: 0.36, yaw: 0.1 }, right: { size: 1, z: [1.36, 1.7], h: 0.21, ax: 0.64, ay: 0.36, yaw: -0.1 }, slant: { size: 1, z: [1.36, 1.7], h: 0.2, ax: 0.5, ay: 0.38, r: 0.075 },
  close: { size: 2, z: [1.85, 2.7], h: 0.42, ax: 0.5, ay: 0.42 }, face: { size: 2, z: [1.75, 2.5], h: 0.38, ax: 0.58, ay: 0.4, yaw: -0.07, r: -0.03 }, down: { size: 2, z: [1.7, 2.3], h: 0.36, ax: 0.46, ay: 0.44, pitch: -0.09 },
};
const NAMES = Object.keys(ANGLES);

/* ---------- how a mood edits ---------- */
// cuts: how busy, fx: share of cuts with a camera move through them, slow: speed of the calm shots, go: which moves,
// pulse: light and shake on the drum, soul: echo on strong shots, hero: freeze with the person cut out on a drop, tone: how much the quiet part loses colour
export const MOODS = {
  real: { cuts: 1, fx: 0.62, slow: 0.62, bend: 0.85, kick: 0.07, pulse: 0.7, soul: 0.4, hero: 2, tone: 0.55, go: ["jolt", "whipL", "whipR", "burst", "zoom", "streak", "tilt"] },
  beat: { cuts: 1.35, fx: 0.6, slow: 0.8, bend: 0.5, kick: 0.1, pulse: 1, soul: 0.45, hero: 2, tone: 0.3, go: ["burst", "jolt", "zoom", "tilt", "whipU"] },
  velocity: { cuts: 0.8, fx: 0.7, slow: 0.5, bend: 1, kick: 0.06, pulse: 0.8, soul: 0.5, hero: 3, tone: 0.45, go: ["jolt", "burst", "streak", "zoom", "roll"] },
  shadow: { cuts: 0.6, fx: 0.4, slow: 0.55, bend: 0.6, kick: 0.04, pulse: 0.45, soul: 0.3, hero: 1, tone: 0.6, go: ["jolt", "streak", "zoom"] },
  cine: { cuts: 0.45, fx: 0.12, slow: 0.6, bend: 0.25, kick: 0, pulse: 0, soul: 0, hero: 0, tone: 0.2, go: ["whipL", "whipR", "streak"] },
  dream: { cuts: 0.5, fx: 0.25, slow: 0.55, bend: 0.2, kick: 0.02, pulse: 0.3, soul: 0.5, hero: 0, tone: 0.1, go: ["burst", "streak"] },
  tape: { cuts: 0.9, fx: 0.6, slow: 0.85, bend: 0.4, kick: 0.07, pulse: 0.5, soul: 0.2, hero: 1, tone: 0.2, go: ["whipL", "whipR", "roll", "whipU", "tilt"] },
};
const rng = (s) => { let r = (s * 48271 + 7919) % 2147483647 || 1; return () => (r = (r * 16807) % 2147483647) / 2147483647; };
const from = (R, L) => L[Math.floor(R() * L.length) % L.length];

// what each bar of the song asks for
export function roles(hot, bars) {
  const e = Array.from({ length: bars }, (_, i) => { const L = hot?.length ? [0, 1, 2, 3].map((k) => hot[(i * 4 + k) % hot.length]) : [0.8]; return L.reduce((a, b) => a + b, 0) / L.length; }), top = Math.max(0.01, ...e);
  const out = e.map((v, i) => (i === 0 ? "hook" : v < top * 0.68 ? "calm" : i > 0 && e[i - 1] < top * 0.7 ? "drop" : "hot")); if (bars === 3 && out[1] !== "calm") out[1] = "drop"; if (!out.includes("calm") && bars > 3) { out[1] = "calm"; out[2] = "drop"; } // a chorus that never rests still needs a breath before the hit
  for (let i = 6; i < bars - 1; i += 6) if (out[i] === "hot") { out[i] = "breath"; if (out[i + 1] === "hot") out[i + 1] = "drop"; } if (bars > 1) out[bars - 1] = "end"; return out;
}
const CUTS = { hook: [[1, 1, 2], [2, 1, 1], [1, 1, 1, 1]], calm: [[4], [2, 2], [3, 1]], hot: [[1, 1, 2], [2, 2], [1, 1, 1, 1], [2, 1, 1], [1.5, 0.5, 2], [0.5, 0.5, 1, 2]], drop: [[1, 1, 1, 1], [0.5, 0.5, 1, 1, 1], [2, 1, 1]], breath: [[4]], end: [[4]] };
const SLOWER = { hook: [[2, 2], [4]], calm: [[4]], hot: [[2, 2], [4], [3, 1]], drop: [[2, 2], [1, 1, 2]], breath: [[4]], end: [[4]] };

// the next framing: never the size we just saw, so a cut inside one take reads as another camera
function framing(R, last, role, first) {
  if (first) return "mid"; const ban = last ? ANGLES[last].size : -1, want = role === "breath" || role === "end" ? ["close", "face", "mid"] : role === "calm" ? ["wide", "mid", "left", "right", "low", "down"] : NAMES, L = want.filter((n) => ANGLES[n].size !== ban && n !== last); return from(R, L.length ? L : NAMES.filter((n) => ANGLES[n].size !== ban));
}
const MOVE = { hook: ["snap", "in", "in"], calm: ["in", "out", "orbit", "slide"], hot: ["snap", "in", "hold", "out", "slide"], drop: ["snap", "snap", "in"], breath: ["orbit", "in"], end: ["out"] };
// the move through a cut: never the same one twice running, so it does not feel like a preset
const mover = (R, M) => { let was = null; return () => { const L = M.go.filter((x) => x !== was); return (was = from(R, L.length ? L : M.go)); }; };
export const HERO = 0.62; // longest freeze with the person cut out, in seconds
const camOf = (R, name, role, o = {}) => ({ n: name, mv: from(R, MOVE[role] || MOVE.hot), dir: R() < 0.5 ? -1 : 1, sd: Math.floor(R() * 90), ...o });

// song: { bpm, hot }, shots: scored pieces of the files. Returns clips and the moments the camera answers the song
export function direct(shots, { song = null, target = 18, mood = "real", seed = 0, pace = 1, vol = 0 } = {}) {
  const M = MOODS[mood] || MOODS.real, R = rng(seed * 131 + 17), usable = shots.filter((s) => !s.dark && s.e - s.s > 0.35), good = usable.filter((s) => !s.boring), pool = (good.length >= Math.min(4, usable.length) ? good : usable).map((s, i) => ({ ...s, i, n: 0, used: [] })); if (!pool.length) return { clips: [], hits: [] };
  let B = 60 / (song?.bpm || 110); while (B < 0.4) B *= 2; while (B > 0.95) B /= 2; const step = 60 / (song?.bpm || 110) / B, hot = song?.hot?.length ? Array.from({ length: 200 }, (_, i) => song.hot[Math.round(i / step) % song.hot.length]) : null;
  const stock = pool.reduce((a, s) => a + (s.photo ? 3 : s.e - s.s), 0), files = new Set(pool.map((s) => s.a)).size, T = Math.min(target, Math.max(6, stock * 1.7)), bars = Math.max(2, Math.round(T / (4 * B))), RO = roles(hot, bars), busy = M.cuts * pace, mv = pool.filter((s) => !s.photo).map((s) => s.move).sort((a, b) => a - b), still = !mv.length || mv[Math.floor(mv.length * 0.6)] < 0.3; // nothing moves in the footage: the camera has to
  const slots = []; RO.forEach((role, i) => { const slow = busy < 0.75 || (busy < 1 && R() < 0.4), P = from(R, (slow ? SLOWER : CUTS)[role]); let L = still && busy >= 0.7 && role !== "end" ? P.flatMap((b) => (b > 2 ? [b / 2, b / 2] : [b])) : P; if (busy > 1.6 && role !== "breath" && role !== "end") L = P.flatMap((b) => (b >= 2 ? [b / 2, b / 2] : [b])); if (B < 0.5) L = L.reduce((a, b) => { if (b < 1 && a.length && a.at(-1) < 1) a[a.length - 1] += b; else a.push(b); return a; }, []); let b = i * 4; for (const n of L) { slots.push({ b, t: b * B, d: n * B, role, first: b === i * 4 }); b += n; } });
  // pictures
  const free = (s) => { if (s.photo) return s.n ? 0 : 6; let best = [0, s.s], c = s.s; for (const [a, b] of [...s.used, [s.e, s.e]].sort((p, q) => p[0] - q[0])) { if (a - c > best[0]) best = [a - c, c]; c = Math.max(c, b); } s.gap = best[1]; return best[0]; };
  const names = [...new Set(pool.map((s) => s.a))], clips = [], hits = []; let take = null, last = null, angle = null, stay = 0, heroes = 0, quiet = 0; const go1 = mover(R, M); const most = pool.length < 5 ? 3 : files > 5 ? 1 : 2;
  const choose = (sl, need, k) => { let top = null, q = -1e9; for (const s of pool) { const have = free(s), fit = have >= need; if (have < 0.25) continue; let v = (k === 0 || sl.role === "drop" || sl.role === "end") && s.who ? 0.7 : 0; v += s.q * (k === 0 || sl.role === "drop" ? 1.6 : 1) + (fit ? 0.4 : -0.8 + have / need) - s.n * 0.45 + R() * (0.06 + seed * 0.12); if (last) v += (s.a !== last.a && files > 1 ? 0.35 : 0) + (s.tag && s.tag !== last.tag ? 0.2 : 0) - (s === last ? 0.5 : 0); v += (sl.role === "hot" || sl.role === "drop" || k === 0 ? 0.35 : -0.1) * s.move; if (k && sl.role !== "drop") v -= 0.5 * Math.abs((names.indexOf(s.a) + s.at / Math.max(1, s.e)) / names.length - k / slots.length); if (v > q) { q = v; top = s; } } return top; };
  slots.forEach((sl, k) => {
    const next = slots[k + 1], long = sl.d >= 0.75; let curve = null, sp = 1; if (sl.role === "breath") sp = Math.min(0.5, M.slow); else if (sl.role === "calm" || sl.role === "end") sp = M.slow; if (long && sl.role !== "end" && R() < M.bend) { if (next?.role === "drop" && next.first) { curve = "pull"; sp = 1.2; } else if (sl.role === "hot" || sl.role === "drop" || sl.role === "hook") { curve = R() < 0.65 ? "hit" : "dip"; sp = 1.05; } }
    let need = sl.d * sp; const go = take && !take.s.photo && stay < most && take.s.a === last?.a && take.end - take.at >= need * 0.98 && !(sl.role === "drop" && sl.first); let s, a;
    if (go) { s = take.s; a = take.at; stay++; }
    else { s = choose(sl, need, k); if (!s) { pool.forEach((p) => { p.used = []; }); s = choose(sl, need, k) || pool[0]; free(s); } const have = Math.max(0.2, free(s)); if (need > have) { need = have; sp = need / sl.d; if (sp < 0.45) { sp = 0.45; need = sp * sl.d; if (s.e - s.s < need) { need = s.e - s.s; sp = need / sl.d; } } } const room = Math.max(0, have - need), ahead = most > 1 ? Math.min(room, sl.d * 1.2) : 0; a = s.gap + clamp(s.at - need / 2 - s.gap, 0, Math.max(0, room - ahead)); stay = 1; }
    if (sp < 0.5) curve = null; angle = framing(R, go || last?.a === s.a ? angle : null, sl.role, k === 0); let e = null; if (k && !go && R() < M.fx * (sl.role === "calm" || sl.role === "breath" ? 0.5 : 1)) e = "x"; if (sl.role === "drop" && sl.first) e = "burst"; if (e && !(sl.role === "drop" && sl.first)) e = go1();
    // the hit after the build: the picture stops, the person stands out, then everything runs again
    const hero = sl.role === "drop" && sl.first && s.who && !s.photo && heroes < M.hero && sl.d >= 0.35; if (hero) { heroes++; angle = ANGLES[angle].size === 0 ? "low" : from(R, ["mid", "slant"]); if (sl.d >= 0.75) { curve = "hold"; } }
    const strong = ["hot", "drop", "hook"].includes(sl.role), soul = !hero && k > 0 && strong && k - quiet > 2 && R() < M.soul; if (soul) quiet = k; const tone = sl.role === "calm" || sl.role === "breath" ? M.tone : 0;
    const cam = camOf(R, angle, sl.role, { ...(e ? { e } : {}), ...(still ? { big: 1 } : {}), ...(hero ? { hero: +Math.min(HERO, sl.d * 0.5).toFixed(3) } : {}), ...(soul ? { soul: 1 } : {}), ...(tone ? { tone } : {}), ...(next?.role === "drop" && next.first && k ? { suck: 1 } : {}) }); if (s.photo) clips.push({ id: uid(), a: s.a, s: 0, e: +sl.d.toFixed(4), speed: 1, vol: 0, x: null, y: null, z: 1, tr: null, cam }); else clips.push({ id: uid(), a: s.a, s: +a.toFixed(3), e: +(a + need).toFixed(4), speed: need / sl.d, curve, vol, x: null, y: null, z: 1, tr: null, cam });
    if (!s.photo) s.used.push([a, a + need]); if (!go) s.n++; take = { s, at: a + need, end: s.e }; last = s;
    // the camera answers the drum
    if (sl.role === "drop" && sl.first) hits.push([+sl.t.toFixed(3), "drop"]); else if (M.kick && ["hot", "drop", "hook"].includes(sl.role)) for (let b = Math.ceil(sl.b + 0.6); b < sl.b + sl.d / B - 0.1; b++) hits.push([+(b * B).toFixed(3), "kick"]);
  });
  return { clips, hits, kick: M.kick, pulse: M.pulse, B, roles: RO };
}

// people carry a reel: a shot where somebody is seen beats an empty room, and the best moment is where they are
export function people(shots, seen) { // seen(asset) -> { n: frames looked at, L: [{ t, h }] } or null
  return shots.flatMap((s) => {
    const z = seen(s.a); if (s.photo || !z || z.L.length < Math.max(2, z.n * 0.06)) return [s]; const L = z.L.filter((p) => (p.x == null || (p.x > 0.17 && p.x < 0.83)) && p.t >= s.s - 0.1 && p.t <= s.e + 0.1), step = z.step || 0.5, runs = []; for (const p of L) { const r = runs.at(-1); if (r && p.t - r.at(-1).t < step * 1.7) r.push(p); else runs.push([p]); }
    const best = runs.sort((x, y) => y.length - x.length)[0]; if (!best || (best.length < 2 && s.e - s.s > step * 2)) return [{ ...s, q: s.q - 0.45, boring: true, empty: true }]; const a = Math.max(s.s, best[0].t - step * 0.4), e = Math.min(s.e, best.at(-1).t), whole = e - a > (s.e - s.s) * 0.8; return [{ ...s, q: s.q + 0.18, ...(whole ? {} : { s: +a.toFixed(3), e: +e.toFixed(3) }), at: clamp(s.at, a, e), who: best.length * step >= 1.25 }];
  }).filter((s) => s.e - s.s > 0.35);
}

// lip-sync, dance or a performance: the sound stays whole, only the camera changes, on the beat
export function multicam(m, { song, from: s0 = 0, len, mood = "real", seed = 0, pace = 1 }) {
  const M = MOODS[mood] || MOODS.real, R = rng(seed * 97 + 5); let B = 60 / song.bpm; while (B < 0.4) B *= 2; while (B > 0.95) B /= 2; const step = 60 / song.bpm / B, hot = Array.from({ length: 400 }, (_, i) => song.hot[Math.round(i / step) % Math.max(1, song.hot.length)] ?? 0.8), lead = Math.max(0, song.from - s0) % (4 * B), n = Math.max(1, Math.round((len - lead) / (4 * B))), RO = roles(hot, n), busy = M.cuts * pace, at = [0]; const hits = [], role = ["hook"];
  RO.forEach((r, i) => { const P0 = from(R, (busy < 0.9 || r === "calm" ? SLOWER : CUTS)[r]), P = (busy > 1.3 ? P0.flatMap((b) => (b >= 2 && r !== "end" ? [b / 2, b / 2] : [b])) : P0).reduce((a, b) => { if (a.length && a.at(-1) < 1) a[a.length - 1] += b; else a.push(b); return a; }, []); let b = i * 4; for (const q of P) { const t = lead + b * B; if (t > at.at(-1) + 0.45 && t < len - 0.5) { at.push(t); role.push(r); } if (r === "drop" && b === i * 4) hits.push([+t.toFixed(3), "drop"]); b += q; } });
  let angle = null, was = -9; const go1 = mover(R, M), clips = at.map((t, i) => { const e = at[i + 1] ?? len, r = role[i]; angle = framing(R, angle, r, i === 0); const fx = i && (hits.some((h) => Math.abs(h[0] - t) < 0.02) ? "burst" : R() < M.fx * 0.7 ? go1() : null), soul = i - was > 2 && ["hot", "drop"].includes(r) && R() < M.soul; if (soul) was = i; return { id: uid(), a: m.id, s: +(s0 + t).toFixed(4), e: +(s0 + e).toFixed(4), speed: 1, vol: 1, x: null, y: null, z: 1, tr: null, cam: camOf(R, angle, r, { ...(fx ? { e: fx } : {}), ...(soul ? { soul: 1 } : {}), ...(role[i + 1] === "drop" && r !== "drop" ? { suck: 1 } : {}) }) }; });
  for (const c of clips) { const t = c.s - s0; for (let b = Math.ceil((t - lead) / B + 0.6); lead + b * B < c.e - s0 - 0.1; b++) if (b > 0 && M.kick) hits.push([+(lead + b * B).toFixed(3), "kick"]); } hits.sort((a, b) => a[0] - b[0]); return { clips, hits: hits.filter((h, i) => !i || h[0] - hits[i - 1][0] > 0.2), kick: M.kick * 0.8, pulse: M.pulse * 0.85 };
}

// somebody talks: the picture changes where a sentence starts or a strong word lands, never mid-word
export function talkcam(clips, words, { seed = 0, pace = 1 } = {}) {
  const R = rng(seed * 53 + 3), max = 4.2 / pace, min = 1.15 / Math.sqrt(pace), out = []; let angle = null, older = null, k = 0;
  for (const c of clips) {
    const ws = (words[c.a] || []).filter((w) => w.s >= c.s - 0.05 && w.e <= c.e + 0.2), starts = new Set(linesOf(ws.map((w) => ({ ...w, a: c.a })), 11).map((l) => l.s)), cut = [c.s]; for (const w of ws) { const d = w.s - cut.at(-1); if (d < min || c.e - w.s < min * 0.8) continue; if (starts.has(w.s) || (w.k && d > min * 1.4) || d > max) cut.push(Math.max(c.s, w.s - 0.06)); }
    for (let i = cut.length - 1; i >= 0; i--) { const e = cut[i + 1] ?? c.e, n = Math.floor((e - cut[i]) / (max * 1.35)); for (let j = n; j > 0; j--) cut.splice(i + 1, 0, cut[i] + ((e - cut[i]) * j) / (n + 1)); }
    cut.forEach((s, i) => { const e = cut[i + 1] ?? c.e, hard = ws.some((w) => w.k && Math.abs(w.s - s) < 0.12); const was = angle; for (let q = 0; q < 4; q++) { angle = framing(R, was, "hot", k === 0); if (angle !== older) break; } older = was; if (hard && ANGLES[angle].size === 0) angle = "close"; out.push({ ...c, id: i ? uid() : c.id, s: +s.toFixed(3), e: +e.toFixed(3), tr: null, cam: { n: angle, mv: hard ? "snap" : from(R, ["in", "hold", "in", "out"]), dir: R() < 0.5 ? -1 : 1, sd: Math.floor(R() * 90), soft: 1 } }); k++; });
  }
  return out;
}
// is the recording itself a song somebody performs to? sure: how regular the beat is, env: loudness 0..1
export function musical(sure, env) { if (!sure || !env?.length) return false; let quiet = 0, n = 0; for (let i = 0; i < env.length; i += 10) { let top = 0; for (let j = i; j < i + 20 && j < env.length; j++) top = Math.max(top, env[j]); n++; if (top < 0.1) quiet++; } quiet /= n; /* a drum fades between hits, a speaker stops */ return sure >= 12 ? quiet < 0.35 : sure >= 7 && quiet < 0.06; }
// framings for clips that are already in order (a voice-over, photos)
export function frameAll(clips, seed = 0) { const R = rng(seed * 71 + 11); let angle = null, prev = null; return clips.map((c, i) => { angle = framing(R, prev === c.a ? angle : null, "calm", i === 0); prev = c.a; return { ...c, cam: camOf(R, angle, "calm", { soft: 1 }) }; }); }

/* ---------- the camera at one moment ---------- */
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, expo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const OUT = 0.1, IN = 0.24; // a move leaves fast and lands soft
const lastHit = (hits, t) => { let lo = 0, hi = hits.length; while (lo < hi) { const m = (lo + hi) >> 1; if (hits[m][0] <= t + 0.02) lo = m + 1; else hi = m; } return hits[lo - 1]; };
// numbers for the drawing: zoom factor, drift in parts of the frame, roll, turn in space, light and echo
export function moveAt(c, lt, d, t, next, hits, kick = 0.05, pulse = 0) {
  const a = c.cam, A = ANGLES[a.n] || ANGLES.wide, k = clamp(lt / Math.max(0.01, d)), q = a.dir || 1, sd = a.sd || 0, o = { z: 1, x: 0, y: 0, r: A.r || 0, yaw: A.yaw || 0, pitch: A.pitch || 0, ca: 0, flash: 0, exp: 0, glow: 0, streak: 0, bx: 0, by: 0, bz: 0, soul: null, hero: 0, hk: 0, dark: 0, tone: a.tone || 0 }, amp = Math.min(1, 0.45 + d * 0.3) * (a.big ? 1.7 : 1);
  o.x += 0.007 * Math.sin(t * 1.9 + sd) + 0.004 * Math.sin(t * 4.3 + sd * 2); o.y += 0.006 * Math.sin(t * 1.6 + sd * 3) + 0.003 * Math.sin(t * 3.7 + sd); o.r += 0.005 * Math.sin(t * 1.2 + sd); // a hand holds the camera
  if (a.mv === "in") o.z *= 1 + 0.17 * amp * smooth(k); else if (a.mv === "out") o.z *= 1 + 0.17 * amp * (1 - smooth(k)); else if (a.mv === "slide") o.x += (0.09 * (k - 0.5) * q) * amp; else if (a.mv === "orbit") { o.yaw += 0.2 * (k - 0.5) * q * amp; o.x += 0.05 * (k - 0.5) * q; o.z *= 1.03 + 0.05 * k; } else if (a.mv === "snap") o.z *= 1 + (a.soft ? 0.12 : 0.34) * (1 - expo(lt / (a.soft ? 0.35 : 0.26))) + 0.03 * k;
  // w: 1 at the cut, 0 at the end of the move. side: 1 after the cut, -1 before it
  const through = (id, w, side) => { const e = side > 0 ? w * w * w : w * w, s = (1 - w) * (side > 0 ? IN : OUT);
    if (id.startsWith("whip")) { const v = id[4]; o.z *= 1 + 0.42 * e; const p = side * 0.2 * e; if (v === "L") o.x += p; else if (v === "R") o.x -= p; else o.y += p; o[v === "U" ? "by" : "bx"] += 0.1 * e; o.ca += 0.004 * e; }
    else if (id === "zoom") { o.z *= 1 + (side > 0 ? 0.36 : 0.85) * e; o.bz += 0.14 * e; } else if (id === "roll") { o.z *= 1 + 0.5 * e; o.r += side * -0.42 * e; o.bz += 0.08 * e; }
    else if (id === "jolt") { o.z *= 1 + 0.24 * e; o.y += 0.075 * e * Math.cos(s * 78) * -side; o.x += 0.02 * e * Math.sin(s * 63); o.by += 0.15 * e; o.exp += 0.16 * e; o.ca += 0.007 * e; if (side > 0) o.soul = { a: 0.55 * e, z: 1.05 + 0.1 * (1 - w), y: 0.05 * e }; }
    else if (id === "burst") { o.z *= 1 + 0.28 * e; o.exp += (side > 0 ? 1.15 : 0.45) * e; o.glow += 1.3 * e; o.bz += 0.13 * e; if (side > 0) { o.x += 0.02 * e * Math.sin(s * 80); o.y += 0.026 * e * Math.cos(s * 66); } }
    else if (id === "streak") { o.z *= 1 + 0.2 * e; o.streak += 1.1 * e; o.bx += 0.15 * e; o.x += side * 0.08 * e * q; o.exp += 0.2 * e; }
    else if (id === "tilt") { o.z *= 1 + 0.42 * e; o.r += side * 0.2 * e * q; o.yaw += side * 0.3 * e * q; o.y += side * 0.06 * e; o.bz += 0.06 * e; o.by += 0.05 * e; } };
  if (a.e && lt < IN) through(a.e, 1 - lt / IN, 1); if (next?.cam?.e && d - lt < OUT) through(next.cam.e, 1 - (d - lt) / OUT, -1);
  // the breath before the hit: closer and darker
  if (a.suck) { const w = clamp(1 - (d - lt) / Math.min(0.5, d * 0.7)); o.z *= 1 + 0.16 * w * w; o.dark = Math.max(o.dark, 0.5 * w * w); }
  // the echo leaves the body: a bigger, lighter copy that fades
  if (a.soul && lt < 0.55) { const w = lt / 0.55; o.soul = { a: 0.62 * (1 - w) ** 1.4, z: 1.02 + 0.34 * expo(w * 0.7), y: 0 }; o.ca += 0.006 * (1 - w); }
  if (a.hero && lt < a.hero) { const w = lt / a.hero; o.hero = Math.min(1, lt / 0.05) * (1 - smooth((w - 0.72) / 0.28)); o.hk = w; }
  if (hits?.length) { const h = lastHit(hits, t); if (h) { const s = Math.max(0, t - h[0]); if (h[1] === "drop") { const v = Math.exp(-s * 6); o.z *= 1 + 0.14 * v; o.x += 0.026 * v * Math.sin(s * 74); o.y += 0.022 * v * Math.cos(s * 61); o.r += 0.012 * v * Math.sin(s * 52); o.ca += 0.013 * v; o.glow += 0.8 * v * (pulse || 0.3); o.flash = Math.max(0, 0.4 * Math.exp(-s * 17)); } else { const v = Math.exp(-s * 9), p = pulse * (h[2] ?? 1); o.z *= 1 + kick * v; o.exp += 0.34 * p * v; o.glow += 0.75 * p * v; o.y += 0.012 * p * v * Math.cos(s * 82); o.x += 0.009 * p * v * Math.sin(s * 70); o.ca += 0.0035 * p * v; } } }
  return o;
}
// where that camera looks: the middle of the frame in the scaled picture, kept inside its edges
export function lens(c, m, W, H, mo, head) {
  const A = ANGLES[c.cam.n] || ANGLES.wide, s = Math.max(W / m.w, H / m.h), top = Math.max(1.4, 2.7 / (Math.max(1080 / m.w, 1920 / m.h) * (W > H ? 0.56 : 1))); let z = A.z[0]; if (head) { const own = head.h ? (head.h * m.h * s) / H : 0, far = own ? clamp(0.5 / own, 1.02, A.z[0]) : A.z[0]; z = A.h && own ? clamp(A.h / own, far, A.z[1]) : A.z[0] + (A.z[1] - A.z[0]) * 0.25; } /* a head that already fills the picture gets no extra zoom */ else z = 1.04 + (z - 1) * 0.62; z = Math.min(z, top); let ay = head && head.h == null ? A.ay * 0.35 + 0.5 * 0.65 : A.ay; if (c.cam.soft && head?.h) { z = Math.max(1.05, Math.min(z, 0.4 / ((head.h * m.h * s) / H))); ay = Math.min(ay, 0.37); } /* somebody talks: room stays for the captions under the chin */ z *= Math.max(1, c.z || 1);
  const Z = s * z * mo.z, w = m.w * Z, h = m.h * Z, C = Math.abs(Math.cos(mo.r)), S = Math.abs(Math.sin(mo.r)), hw = (W * C + H * S) / 2, hh = (H * C + W * S) / 2, fit = Math.max(1, (2 * hw) / w, (2 * hh) / h), ww = w * fit, hhh = h * fit; let x = head ? head.x * ww + (0.5 - A.ax) * W : (0.5 + (A.ax - 0.5) * 0.7) * ww, y = head ? head.y * hhh + (0.5 - ay) * H : 0.48 * hhh; if (c.x != null) x = W / 2 + c.x * (ww - W); if (c.y != null) y = H / 2 + c.y * (hhh - H); x += mo.x * W; y += mo.y * H; return { x: clamp(x, hw, Math.max(hw, ww - hw)), y: clamp(y, hh, Math.max(hh, hhh - hh)), w: ww, h: hhh, k: (Z * fit) / s, up: Z * fit };
}

/* ---------- speed that bends inside a shot ---------- */
const N = 48, prof = { hold: (k) => 0.03 + 2.2 * smooth((k - 0.44) / 0.1) - 1.5 * smooth((k - 0.62) / 0.3), hit: (k) => 0.42 + 3.4 * (1 - smooth((k - 0.1) / 0.3)), pull: (k) => 0.5 + 2.9 * smooth((k - 0.5) / 0.38), dip: (k) => 0.5 + 1.8 * (1 - smooth(k / 0.32)) + 1.8 * smooth((k - 0.7) / 0.3) }, TB = {};
const table = (id) => (TB[id] ||= (() => { const v = Array.from({ length: N + 1 }, (_, i) => prof[id](i / N)), a = [0]; for (let i = 1; i <= N; i++) a.push(a[i - 1] + (v[i] + v[i - 1]) / 2); const S = a[N]; return { a: a.map((x) => x / S), v: v.map((x) => (x * N) / S) }; })());
export const warp = (id, k) => { if (!prof[id]) return k; const { a } = table(id), x = clamp(k) * N, i = Math.min(N - 1, Math.floor(x)); return a[i] + (a[i + 1] - a[i]) * (x - i); };
export const unwarp = (id, y) => { if (!prof[id]) return y; const { a } = table(id); y = clamp(y); let i = 0; while (i < N - 1 && a[i + 1] < y) i++; return (i + (y - a[i]) / Math.max(1e-9, a[i + 1] - a[i])) / N; };
export const rateAt = (id, k) => { if (!prof[id]) return 1; const { v } = table(id), x = clamp(k) * N, i = Math.min(N - 1, Math.floor(x)); return v[i] + (v[i + 1] - v[i]) * (x - i); };
export { wordsOf };
