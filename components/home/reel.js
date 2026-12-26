// The footage on the home page and the edit made from it. The editor in the hero runs the same
// engine as /editor, so everything it shows is something the tool really does.
import { segs, uid } from "@/lib/editor/doc";
import { blank } from "@/lib/editor/doc";
const V = (id, f) => `https://videos.pexels.com/video-files/${id}/${id}-sd_360_640_${f}fps.mp4`;
export const SHOTS = [["coat", 8738298, 25], ["steps", 5561960, 25], ["board", 7539227, 25], ["shoes", 15689185, 24], ["colour", 9710787, 25], ["grass", 8055973, 30]].map(([id, n, f]) => ({ id, src: V(n, f) }));
export const B = 60 / 122; // the tempo of the house track
const c = (a, s, e, id) => ({ id: id || uid(), a, s, e, speed: 1, vol: 0, x: null, y: null, z: 1, tr: null });
export const RAW_LEN = 3.6;
export const raw = () => ({ ...blank(), sfx: false, clips: SHOTS.map((s) => c(s.id, 0.2, 0.2 + RAW_LEN, `r-${s.id}`)), caps: { ...blank().caps, on: false } });

// [shot, start in the shot, beats, word on screen]
const PLAN = [["steps", 0.4, 4, "Friday"], ["coat", 0.6, 2, "new"], ["board", 0.4, 2, "drop"], ["shoes", 0.3, 1, "for"], ["grass", 0.5, 1, "every"], ["colour", 0.4, 2, "street"], ["steps", 2.6, 2, ""], ["shoes", 1.6, 2, "Six"], ["board", 2.1, 1, "colours"], ["colour", 1.9, 1, "two"], ["coat", 2.2, 2, "hundred"], ["grass", 2.0, 2, "pieces"], ["steps", 1.4, 4, "Friday"]];
export function edit(from) {
  const used = new Set(), words = {}, clips = PLAN.map(([a, s, b, w]) => { const e = s + b * B, k = c(a, s, e, used.has(a) ? null : `r-${a}`); used.add(a); if (w) (words[a] ||= []).push({ w, s: s + 0.03, e: e - 0.04, k: w.length > 5 }); return k; });
  Object.values(words).forEach((l) => l.sort((p, q) => p.s - q.s));
  return { ...from, clips, words, look: { ...from.look, id: "reel" }, trans: { id: "zoom", d: 0.24, all: true }, caps: { ...from.caps, on: true, style: "pop", y: 0.7, size: 1.25 }, music: { ...from.music, id: "house", vol: 0.8 } };
}
let got = null;
// opens the clips once and takes a still from each, for the timeline and the 3D field
export function footage() {
  return (got ||= (async () => {
    const { openVideo } = await import("@/lib/templates/media");
    const L = await Promise.all(SHOTS.map(async (s) => { try { const m = await openVideo(s.src); return { ...m, id: s.id, src: s.src, still: await still(m.el, m.w, m.h) }; } catch { return null; } }));
    return new Map(L.filter(Boolean).map((m) => [m.id, m]));
  })());
}
export async function still(el, w, h) {
  if (el.play) { await new Promise((r) => { const z = setTimeout(r, 1500); el.addEventListener("seeked", () => { clearTimeout(z); r(); }, { once: true }); el.currentTime = Math.min(1, (el.duration || 2) / 2); }); }
  const c = document.createElement("canvas"); c.width = 180; c.height = Math.round((180 * h) / w); c.getContext("2d").drawImage(el, 0, 0, c.width, c.height); return c;
}
export { segs };
