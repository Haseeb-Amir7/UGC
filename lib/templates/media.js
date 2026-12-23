// Opening the visitor's photos and clips, person cut-out, and the MP4 export.
import { pickCodecs, createEncoder } from "@/lib/engine/encode";
import { SR } from "@/lib/engine/audio";
import { DEMO_MASK } from "./list";

export const FORMATS = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080] };
export const FPS = 30, MAX_TALK = 90;
let uid = 0;

export function openImage(src, max = 1800) {
  return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => { const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); ok({ id: ++uid, kind: "photo", el: c, w: c.width, h: c.height, dur: 0, start: 0, thumb: src }); }; i.onerror = () => no(new Error("Could not open that photo.")); i.src = src; });
}
export function openVideo(src) {
  return new Promise((ok, no) => { const v = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous"; const to = setTimeout(() => no(new Error("That video took too long to open.")), 25000);
    v.onloadeddata = () => { clearTimeout(to); const c = document.createElement("canvas"); c.width = 120; c.height = Math.round((120 * v.videoHeight) / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); let thumb = ""; try { thumb = c.toDataURL("image/jpeg", 0.7); } catch {} ok({ id: ++uid, kind: "video", el: v, w: v.videoWidth, h: v.videoHeight, dur: isFinite(v.duration) ? v.duration : 5, start: 0, thumb, src }); };
    v.onerror = () => { clearTimeout(to); no(new Error("This browser cannot open that video. Try an MP4 (H.264).")); }; v.src = src; });
}
export async function openFile(f) {
  const url = URL.createObjectURL(f); if (f.type.startsWith("video/")) return { ...(await openVideo(url)), file: f, name: f.name }; if (f.type.startsWith("image/")) return { ...(await openImage(url)), file: f, name: f.name };
  throw new Error("Use photos (JPG, PNG, WebP) or videos (MP4, MOV, WebM).");
}
const cache = {};
export const openDemo = (d, hd) => { const u = hd ? d.hd : d.photo || d.video; return (cache[u] ||= (d.video ? openVideo(u) : openImage(u, hd ? 1600 : 720)).then((m) => ({ ...m, demo: true })).catch((e) => { delete cache[u]; if (hd) return openDemo(d, false); throw e; })); };

// drawing state shared by preview and export
export function makeState({ tpl, g, W, H, media, texts, accent, bpm, words = [], env = null, D, mask = null, points = [], tail = 0 }) {
  const layers = {}, n = Math.max(1, media.length), want = new Map();
  return { g, W, H, u: Math.min(W, H * 0.76) / 1080, D, B: 60 / bpm, n, T: texts, A: accent, words, env, mask, points, De: D - tail, t: 0, want,
    m(i, lt = 0) { const m = media[((i % n) + n) % n]; if (!m) return null; if (m.kind === "video" && !want.has(m)) want.set(m, m.map ? m.map(Math.max(0, lt)) : (m.start + Math.max(0, lt)) % Math.max(0.1, m.dur - 0.05)); return m; },
    layer(k, w, h) { const l = (layers[k] ||= (() => { const c = document.createElement("canvas"); return { c, g: c.getContext("2d") }; })()); if (l.c.width !== Math.round(w)) { l.c.width = Math.round(w); l.c.height = Math.round(h); } return l; },
    tpl };
}
export function paint(S, t) { const { g, W, H } = S; S.t = t; S.want.clear(); g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; if ("letterSpacing" in g) g.letterSpacing = "0px"; try { S.tpl.draw(S); } finally { g.restore(); } g.setTransform(1, 0, 0, 1, 0, 0); }

export function demoMask(photo) { const c = document.createElement("canvas"), M = DEMO_MASK; c.width = M.w / 2; c.height = M.h / 2; const g = c.getContext("2d"), l = M.l.split(",").map(Number), r = M.r.split(",").map(Number), sx = c.width / 100, sy = c.height / M.rows; g.filter = "blur(2px)"; g.beginPath(); l.forEach((x, i) => g.lineTo((x + 0.6) * sx, (M.y0 + i + 0.5) * sy)); g.lineTo((l.at(-1) + 0.6) * sx, c.height + 9); g.lineTo(r.at(-1) * sx, c.height + 9); r.map((x, i) => [x, i]).reverse().forEach(([x, i]) => g.lineTo((x + 0.4) * sx, (M.y0 + i + 0.5) * sy)); g.closePath(); g.fill(); return { el: c, w: c.width, h: c.height, frame: photo }; }

// person cut-out (MediaPipe selfie segmentation, Apache 2.0): about 6 MB, loaded only when needed
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/";
let seg = null;
export function getCutter() {
  return (seg ||= (async () => {
    if (!window.SelfieSegmentation) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = MP + "selfie_segmentation.js"; s.crossOrigin = "anonymous"; s.onload = ok; s.onerror = () => no(new Error("The cut-out model could not load.")); document.head.append(s); });
    const S = new window.SelfieSegmentation({ locateFile: (f) => MP + f }); S.setOptions({ modelSelection: 0 }); let res = null; S.onResults((r) => { res = r; }); await S.initialize();
    const mc = [0, 1].map(() => document.createElement("canvas")), fc = [0, 1].map(() => document.createElement("canvas")); let k = 0, busy = Promise.resolve();
    // returns the exact frame together with its mask, so the two never drift apart
    return (m) => (busy = busy.catch(() => {}).then(async () => { k ^= 1; const s = Math.min(1, 1280 / Math.max(m.w, m.h)), f = fc[k], q = mc[k]; f.width = q.width = Math.round(m.w * s); f.height = q.height = Math.round(m.h * s); f.getContext("2d").drawImage(m.el, 0, 0, f.width, f.height); await S.send({ image: f }); if (!res) throw new Error("no mask"); const g = q.getContext("2d"); g.clearRect(0, 0, q.width, q.height); g.drawImage(res.segmentationMask, 0, 0, q.width, q.height); return { el: q, w: q.width, h: q.height, frame: { el: f, w: f.width, h: f.height } }; }));
  })().catch((e) => { seg = null; throw e; }));
}

const seek = (v, t) => new Promise((ok) => { if (Math.abs(v.currentTime - t) < 0.004 && v.readyState >= 2 && !v.seeking) return ok(); const to = setTimeout(done, 4000); function done() { clearTimeout(to); v.removeEventListener("seeked", done); ok(); } v.addEventListener("seeked", done); v.currentTime = t; });

export async function clipAudio(m) {
  try { const ab = m.file ? await m.file.arrayBuffer() : await (await fetch(m.src)).arrayBuffer(); return await new OfflineAudioContext(2, 1, SR).decodeAudioData(ab); } catch { return null; }
}
// final stereo mix. music / voice are AudioBuffers at SR
export async function mixdown({ D, music, musicGain = 1, musicOffset = 0, voice, voiceStart = 0 }) {
  if (!music && !voice) return null; const c = new OfflineAudioContext(2, Math.ceil(D * SR), SR), out = c.createDynamicsCompressor(); out.threshold.value = -6; out.ratio.value = 8; out.connect(c.destination);
  const add = (buf, gain, off, loop) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = loop; g.gain.setValueAtTime(gain, 0); g.gain.setValueAtTime(gain, Math.max(0, D - 0.7)); g.gain.linearRampToValueAtTime(loop ? 0 : gain, D); s.connect(g).connect(out); s.start(0, Math.min(off, Math.max(0, buf.duration - 0.1))); };
  if (music) add(music, musicGain, musicOffset, true); if (voice) add(voice, 1, voiceStart, false); return c.startRendering();
}

export async function exportMp4({ tpl, format, media, texts, accent, bpm, words, env, points, tail, D, audio, onProgress, signal, scale = 1 }) {
  const [W, H] = FORMATS[format].map((v) => Math.round((v * scale) / 2) * 2), codecs = await pickCodecs(W, H, FPS); if (!audio) codecs.audio = null;
  const enc = createEncoder({ W, H, fps: FPS, codecs }), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { alpha: false }); g.imageSmoothingQuality = "high";
  let cutter = null, cutErr = false; if (tpl.needsMask) { try { cutter = await getCutter(); } catch { cutErr = true; } }
  const S = makeState({ tpl, g, W, H, media, texts, accent, bpm, words, env, points, tail, D }), total = Math.round(D * FPS), at = new Map(); media.forEach((m) => m.el.pause?.());
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) throw new Error("Stopped."); const t = i / FPS; paint(S, t);
    const need = [...S.want].filter(([m, w]) => at.get(m) === undefined || Math.abs(at.get(m) - w) > 0.004);
    if (need.length) { await Promise.all(need.map(([m, w]) => seek(m.el, w).then(() => at.set(m, w)))); }
    if (cutter && (need.length || !S.mask)) { try { S.mask = await cutter(media[0]); } catch { cutter = null; S.mask = null; cutErr = true; } }
    if (need.length || (i === 0 && S.mask)) paint(S, t);
    await enc.addFrame(c, i); if (i % 5 === 0) { onProgress?.(i / total); await new Promise((r) => setTimeout(r, 0)); }
  }
  if (audio && codecs.audio) enc.addAudio(audio.getChannelData(0), audio.getChannelData(1)); onProgress?.(1);
  return { blob: await enc.finish(), W, H, D, cutErr, noAudio: !!audio && !codecs.audio };
}
