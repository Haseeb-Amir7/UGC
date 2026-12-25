// The editor's judgement. The director can cut the same footage in many ways; the brain knows what a good reel
// does, marks several versions against those rules and keeps the best one. The rules are our own wording of
// editing craft: strong opening, one idea at a time, cuts on the drum, contrast between quiet and loud,
// moves that are not repeated, and effects that are saved for the moment that earns them.
import { direct, ANGLES, MOODS } from "./director";

export const RULES = [
  ["open", 3, "Start on the strongest moment, already moving. The picture changes within the first two seconds."],
  ["beat", 2, "Every cut lands on the drum."],
  ["contrast", 2, "Quiet parts breathe with long slow shots, loud parts cut fast. The difference is what feels exciting."],
  ["build", 2, "Before the hit the picture closes in and darkens, on the hit it opens up."],
  ["angle", 2, "A cut changes the size of the picture, otherwise it looks like a mistake."],
  ["fresh", 2, "Do not repeat the same shot, or the same move through two cuts in a row."],
  ["restraint", 2, "Big effects only at a few chosen moments. If everything is loud, nothing is."],
  ["people", 1, "Stay with faces and action. Empty pictures are for breathing."],
  ["end", 1, "Finish on one calm picture, never in the middle of a move."],
];
// what the language model is told when it plans an edit from somebody's words
export const CRAFT = `Editing rules: ${RULES.map((r) => r[2]).join(" ")} In talking videos remove silence and false starts, begin with the line that makes people curious, change framing on a new sentence or a strong word, show extra footage only while it explains the words, keep music well under the voice, and never put text over a face.`;

// every clip gets its own black point, white point and a gentle white balance, so different phones and rooms match
export function develop(doc, scanOf, k = 0.8) {
  const mid = (L, i) => L.map((f) => f[i]).sort((a, b) => a - b)[Math.floor(L.length / 2)];
  return { ...doc, clips: doc.clips.map((c) => {
    const F = (scanOf(c.a) || []).filter((f) => f.rgb); if (!F.length) return c; const near = F.filter((f) => f.t >= c.s - 0.6 && f.t <= c.e + 0.6), L = near.length ? near : F, avg = (f) => L.reduce((a, x) => a + f(x), 0) / L.length, light = avg((f) => f.light), lo0 = mid(L, "lo"), hi0 = mid(L, "hi"), m = [0, 1, 2].map((q) => avg((f) => f.rgb[q])), g = (m[0] + m[1] + m[2]) / 3 || 1;
    const lo = Math.min(0.22, lo0) * k * 0.75, room = Math.min(1, Math.max(0, (0.7 - light) / 0.2)), hi = 1 - (1 - Math.max(0.62, hi0)) * k * 0.8 * room, down = 1 - Math.min(0.2, Math.max(0, light - 0.66) * 0.6), soft = Math.min(1, Math.max(0, (hi0 - lo0 - 0.62) / 0.3)); // a bright picture is held back, a dull one is opened
    return { ...c, fo: { x: +avg((f) => f.eye?.x ?? 0.5).toFixed(3), y: +avg((f) => f.eye?.y ?? 0.5).toFixed(3) }, lv: { soft: +soft.toFixed(2), glow: +Math.min(1, Math.max(0, 1.5 - 1.6 * light)).toFixed(2), lo: +lo.toFixed(3), hi: +hi.toFixed(3), gain: m.map((x) => +(Math.min(1.07, Math.max(0.93, 1 + (g / Math.max(0.02, x) - 1) * 0.3)) * down).toFixed(3)) } };
  }) };
}
const near = (x, y) => clampTo(1 - Math.abs(x - y) / Math.max(0.01, y));
const clampTo = (x) => Math.min(1, Math.max(0, x));
// 0..1 for every rule, and the total
export function mark(r, shots = [], { style = "real" } = {}) {
  const C = r.clips, d = C.map((c) => (c.e - c.s) / c.speed), t = d.map((_, i) => d.slice(0, i).reduce((a, b) => a + b, 0)), D = d.reduce((a, b) => a + b, 0), B = r.B || 0.5, o = {}; if (!C.length) return { total: 0, by: {} };
  const shot = (c) => shots.find((s) => s.a === c.a && (s.photo || (c.s >= s.s - 0.05 && c.e <= s.e + 0.05))), best = Math.max(0.01, ...shots.map((s) => s.q + 0.35 * s.move + (s.who ? 0.5 : 0))), first = shot(C[0]);
  o.open = 0.65 * clampTo(first ? (first.q + 0.35 * first.move + (first.who ? 0.5 : 0)) / best : 0.5) + 0.35 * (d[0] <= 2.1 ? 1 : 0);
  o.beat = t.filter((x) => Math.abs(x / (B / 2) - Math.round(x / (B / 2))) < 0.08).length / t.length;
  const role = (x) => r.roles?.[Math.min(r.roles.length - 1, Math.floor(x / (4 * B) + 0.01))], avg = (L) => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0), lo = avg(d.filter((_, i) => ["calm", "breath", "end"].includes(role(t[i])))), hi = avg(d.filter((_, i) => ["hot", "drop", "hook"].includes(role(t[i])))); o.contrast = lo && hi ? clampTo((lo / hi - 1) / 0.9) : 0.4;
  const drops = r.hits.filter((h) => h[1] === "drop"); o.build = drops.length ? clampTo(drops.length / Math.max(1, Math.round(D / 14))) * (C.some((c) => c.cam?.suck) ? 1 : 0.6) * (MOODS[style]?.hero && shots.some((s) => s.who) && !C.some((c) => c.cam?.hero) ? 0.6 : 1) : 0.2;
  o.angle = C.length < 2 ? 1 : C.slice(1).filter((c, i) => c.a !== C[i].a || ANGLES[c.cam?.n]?.size !== ANGLES[C[i].cam?.n]?.size).length / (C.length - 1);
  let same = 0, over = 0; C.forEach((c, i) => { for (let j = 0; j < i; j++) if (c.a === C[j].a && !shot(c)?.photo) over += Math.max(0, Math.min(c.e, C[j].e) - Math.max(c.s, C[j].s)) / (c.e - c.s); if (i && c.cam?.e && c.cam.e === C[i - 1].cam?.e) same++; }); o.fresh = clampTo(1 - over / C.length - same / C.length);
  const want = { cine: 0.12, dream: 0.25, shadow: 0.35 }[style] ?? 0.45, big = C.filter((c) => c.cam?.e || c.cam?.soul || c.cam?.hero).length / C.length; o.restraint = near(big, want);
  o.people = shots.some((s) => s.who) ? C.filter((c) => shot(c)?.who).length / C.length : 1; o.end = clampTo(d.at(-1) / (2.5 * B)) * (C.at(-1).cam?.e ? 0.7 : 1);
  const W = RULES.reduce((a, x) => a + x[1], 0); return { total: RULES.reduce((a, [k, w]) => a + w * o[k], 0) / W, by: o };
}
// several versions of the same reel, the best one wins. seed 0, 1, 2 ... still gives a different edit every time
export function think(shots, o = {}, tries = 14) {
  let top = null; for (let i = 0; i < tries; i++) { const r = direct(shots, { ...o, seed: (o.seed || 0) * tries + i }), m = mark(r, shots, { style: o.mood }); if (!top || m.total > top.mark.total) top = { ...r, mark: m }; } return top;
}
