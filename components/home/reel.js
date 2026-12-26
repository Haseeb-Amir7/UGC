// The footage on the home page and the edit made from it. The editor in the hero runs the same
// engine as /editor, so everything it shows is something the tool really does.
import { segs, uid, blank } from "@/lib/editor/doc";
import { SHOTS } from "./footage";
export { SHOTS };
export const B = 60 / 122; // the tempo of the house track
const c = (a, s, e, id) => ({ id: id || uid(), a, s, e, speed: 1, vol: 0, x: null, y: null, z: 1, tr: null });
export const RAW_LEN = 2.9;
export const raw = () => ({ ...blank(), sfx: false, clips: SHOTS.map((s) => c(s.id, 0.05, 0.05 + RAW_LEN, `r-${s.id}`)), caps: { ...blank().caps, on: false } });
// [shot, start in the shot, beats, word on screen]
const PLAN = [["steps", 0.2, 4, "Friday"], ["coat", 0.3, 2, "new"], ["board", 0.2, 2, "drop"], ["shoes", 0.2, 1, "for"], ["unbox", 0.9, 1, "every"], ["colour", 0.3, 2, "street"], ["steps", 2.05, 2, ""], ["shoes", 1.2, 2, "Six"], ["board", 1.6, 1, "colours"], ["colour", 1.6, 1, "two"], ["coat", 1.7, 2, "hundred"], ["unbox", 1.5, 2, "pieces"], ["steps", 0.2, 4, ""]];
export function edit(from) {
  const used = new Set(), words = {}, clips = PLAN.map(([a, s, b, w]) => { const e = s + b * B, k = c(a, s, e, used.has(a) ? null : `r-${a}`); used.add(a); if (w) (words[a] ||= []).push({ w, s: s + 0.03, e: e - 0.04, k: w.length > 5 }); return k; });
  Object.values(words).forEach((l) => l.sort((p, q) => p.s - q.s));
  return { ...from, clips, words, look: { ...from.look, id: "reel" }, trans: { id: "zoom", d: 0.24, all: true }, caps: { ...from.caps, on: true, style: "pop", y: 0.7, size: 1.25 }, music: { ...from.music, id: "house", vol: 0.8 } };
}
export async function still(el, w, h) {
  if (el.play) { await new Promise((r) => { const z = setTimeout(r, 1500); el.addEventListener("seeked", () => { clearTimeout(z); r(); }, { once: true }); el.currentTime = Math.min(1, (el.duration || 2) / 2); }); }
  const c = document.createElement("canvas"); c.width = 180; c.height = Math.round((180 * h) / w); c.getContext("2d").drawImage(el, 0, 0, c.width, c.height); return c;
}
export { segs };
