// The visitor's files: opening, listening, looking through, and keeping the project in this browser.
import { openFile, openImage, clipAudio, getCutter } from "@/lib/templates/media";
import { readAudio } from "@/lib/templates/reader";
import { loudness } from "@/lib/auto/listen";
import { mono } from "@/lib/templates/captions";
import { SR } from "@/lib/engine/audio";

export const MAX = 600;
let k = 0;
export async function openAsset(file, id) {
  if (file.type.startsWith("audio/")) { const buf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await file.arrayBuffer()).catch(() => readAudio(file, SR).catch(() => null)); if (!buf) throw new Error("This browser cannot read that sound file."); return { id: id ?? `s${Date.now()}${k++}`, kind: "audio", name: file.name, file, buf, dur: buf.duration }; }
  const m = await openFile(file); return { ...m, id: id ?? `m${Date.now()}${k++}`, name: file.name || "clip", dur: m.kind === "video" ? Math.min(m.dur, MAX) : 0, long: m.dur > MAX + 1 };
}
export async function readSound(m) { const buf = await clipAudio(m); if (!buf) return { buf: null, env: null }; let top = 0; const d = buf.getChannelData(0); for (let i = 0; i < d.length; i += 50) top = Math.max(top, Math.abs(d[i])); if (top < 0.004) return { buf: null, env: null, silent: true }; return { buf, env: loudness(mono(buf, 0, m.dur)) }; }

// small frames through the whole file: the filmstrip, the scene scores and the contact sheet
export async function scan(m, onFrame) {
  if (m.kind === "photo") { const c = thumb(m.el, m.w, m.h); return [{ t: 0, c, diff: 0.2, sharp: 0.5, light: 0.5 }]; }
  const n = Math.max(4, Math.min(110, Math.ceil(m.dur / 0.5))), ts = Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * m.dur), out = []; const q = document.createElement("canvas"); q.width = 32; q.height = 24; const g = q.getContext("2d", { willReadFrequently: true }); let prev = null;
  const take = (t, src, w, h) => { const c = thumb(src, w, h); g.drawImage(c, 0, 0, 32, 24); const d = g.getImageData(0, 0, 32, 24).data, y = new Float32Array(768); let li = 0; for (let i = 0; i < 768; i++) { y[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; li += y[i]; } let df = 0, sh = 0; for (let i = 0; i < 768; i++) { if (prev) df += Math.abs(y[i] - prev[i]); if (i % 32 < 31) sh += Math.abs(y[i] - y[i + 1]); } prev = y; const cg = c.getContext("2d", { willReadFrequently: true }), px = cg.getImageData(0, 0, c.width, c.height).data, W = c.width; let lap = 0, cnt = 0, rich = 0; for (let yy = 2; yy < 198; yy += 3) for (let xx = 2; xx < W - 2; xx += 3) { const i = (yy * W + xx) * 4 + 1; lap += Math.abs(4 * px[i] - px[i - 4] - px[i + 4] - px[i - W * 4] - px[i + W * 4]); rich += Math.max(px[i - 1], px[i], px[i + 1]) - Math.min(px[i - 1], px[i], px[i + 1]); cnt++; } const o = { crisp: lap / cnt, rich: Math.min(1, rich / cnt / 90), t, c, diff: df / 768, sharp: Math.min(1, sh / 768 / 0.09), light: li / 768 }; out.push(o); onFrame?.(out.length / n); };
  try { if (!m.file || typeof VideoDecoder === "undefined") throw 0; const M = await import("mediabunny"), input = new M.Input({ source: new M.BlobSource(m.file), formats: M.ALL_FORMATS }); try { const tr = await input.getPrimaryVideoTrack(); if (!tr || !(await tr.canDecode())) throw 0; const s = new M.CanvasSink(tr, { height: 200, poolSize: 1 }); for await (const r of s.canvasesAtTimestamps(ts)) if (r) take(ts[out.length], r.canvas, r.canvas.width, r.canvas.height); } finally { input.dispose(); } if (out.length < n / 2) throw 0; }
  catch { out.length = 0; prev = null; const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.crossOrigin = "anonymous"; v.src = m.src; await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 9000); }); for (const t of ts) { await new Promise((r) => { const z = setTimeout(r, 2500); v.onseeked = () => { clearTimeout(z); r(); }; v.currentTime = t; }); take(t, v, m.w, m.h); } v.removeAttribute("src"); v.load(); }
  return out;
}
function thumb(src, w, h) { const c = document.createElement("canvas"); c.height = 200; c.width = Math.max(2, Math.round((200 * w) / h)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; }
export function sheet(frames, n = 12) { const pick = Array.from({ length: Math.min(n, frames.length) }, (_, i) => frames[Math.floor(((i + 0.5) / Math.min(n, frames.length)) * frames.length)]), cols = 4, w = 240, h = Math.round((w * 200) / pick[0].c.width), hh = Math.min(h, 320), c = document.createElement("canvas"); c.width = cols * w; c.height = Math.ceil(pick.length / cols) * hh; const g = c.getContext("2d"); pick.forEach((f, i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * hh, s = Math.max(w / f.c.width, hh / 200); g.drawImage(f.c, (f.c.width - w / s) / 2, (200 - hh / s) / 2, w / s, hh / s, x, y, w, hh); g.fillStyle = "#000"; g.fillRect(x, y, 34, 26); g.fillStyle = "#fff"; g.font = "bold 18px sans-serif"; g.fillText(String(i), x + 7, y + 19); }); return { image: c.toDataURL("image/jpeg", 0.8).split(",")[1], times: pick.map((f) => f.t) }; }

// where the person is, from the cut-out mask of each small frame: keeps the speaker in a tall frame
// how tall the head is. rows: widths of the silhouette from the top down, sq: cell shape.
// The first height that fits the width above it is the head; shoulders and long hair come later
export function headOf(rows, top, sq = 1) { let h = rows.length - top; for (let n = 3; top + n <= rows.length; n++) { const w = Math.max(...rows.slice(top, top + Math.ceil(n * 0.45))); if (n >= 1.12 * sq * w) { h = n; break; } } return Math.min(0.7, Math.max(0.04, h / rows.length)); }
export async function follow(m, frames, onP, least = 0.3) {
  const cut = await getCutter(), c = document.createElement("canvas"); c.width = 48; c.height = 36; const g = c.getContext("2d", { willReadFrequently: true }), raw = [];
  for (const [i, f] of frames.entries()) { const r = await cut({ el: f.c, w: f.c.width, h: f.c.height }, "find"); g.clearRect(0, 0, 48, 36); g.drawImage(r.el, 0, 0, 48, 36); const d = g.getImageData(0, 0, 48, 36).data; let top = -1, sx = 0, n = 0; const W = []; for (let y = 0; y < 36; y++) { let c = 0; for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 140) c++; W.push(c); } for (let y = 0; y < 36 && (top < 0 || y < top + 9); y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 140) { if (top < 0) top = y; sx += x; n++; } if (n > 14) { const h = headOf(W, top, (f.c.width / 48) / (f.c.height / 36)); raw.push({ t: f.t, x: (sx / n + 0.5) / 48, y: Math.min(0.8, top / 36 + Math.max(5 / 36, h * 0.55)), h }); } onP?.(i / frames.length); }
  m.seen = raw.map((p) => ({ t: p.t, h: p.h })); if (raw.length < Math.max(least < 0.3 ? 3 : 1, frames.length * least)) return null; const L = []; raw.forEach((p, i) => { const w = raw.slice(Math.max(0, i - 1), i + 2), med = (k) => w.map((q) => q[k]).sort((a, b) => a - b)[Math.floor(w.length / 2)]; L.push({ t: p.t, x: med("x"), y: med("y"), h: med("h") }); }); return L;
}
// the cover-fit focus that puts point p in the middle of the box
export function focusAt(track, t, m, W, H) { if (!track?.length) return null; let i = track.findIndex((p) => p.t >= t); if (i < 0) i = track.length - 1; const b = track[i], a = track[Math.max(0, i - 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1, e = k * k * (3 - 2 * k), x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e, s = Math.max(W / m.w, H / m.h), vw = W / s / m.w, vh = H / s / m.h; const fx = vw >= 0.999 ? 0.5 : Math.min(1, Math.max(0, (x - vw / 2) / (1 - vw))), fy = vh >= 0.999 ? 0.5 : Math.min(1, Math.max(0, (y - vh * 0.4) / (1 - vh))); return { x: fx, y: fy, hx: (x - (1 - vw) * fx) / vw, hy: (y - (1 - vh) * fy) / vh, sx: x, sy: y, sh: a.h != null ? a.h + (b.h - a.h) * e : null }; }

const open = () => new Promise((ok, no) => { const r = indexedDB.open("editside-editor", 1); r.onupgradeneeded = () => { r.result.createObjectStore("p"); r.result.createObjectStore("f"); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (s, mode, fn) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction(s, mode), r = fn(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
export const saveFile = (id, file) => tx("f", "readwrite", (s) => s.put(file, id));
export const saveDoc = (o) => tx("p", "readwrite", (s) => s.put(o, "last"));
export const loadDoc = () => tx("p", "readonly", (s) => s.get("last"));
export const loadFile = (id) => tx("f", "readonly", (s) => s.get(id));
export const wipe = async () => { await tx("p", "readwrite", (s) => s.clear()); await tx("f", "readwrite", (s) => s.clear()); };
