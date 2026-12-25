// Opening the visitor's photos and clips, person cut-out, and the MP4 export.
import { pickCodecs, createEncoder } from "@/lib/engine/encode";
import { SR } from "@/lib/engine/audio";
import { DEMO_MASK } from "./list";
import { openReader, readAudio } from "./reader";

export const FORMATS = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080] };
export const FPS = 30, MAX_TALK = 90;
let uid = 0;

export function openImage(src, max = 1800) {
  return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => { const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); ok({ id: ++uid, kind: "photo", el: c, w: c.width, h: c.height, dur: 0, start: 0, thumb: src }); }; i.onerror = () => no(new Error("Could not open that photo.")); i.src = src; });
}
export function openVideo(src) {
  return new Promise((ok, no) => { const v = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous"; const to = setTimeout(() => no(new Error("That video took too long to open.")), 25000);
    v.onloadeddata = async () => { clearTimeout(to); v.onloadeddata = null; if (!isFinite(v.duration)) await new Promise((k) => { const z = setTimeout(k, 6000); v.ondurationchange = () => { if (isFinite(v.duration)) { clearTimeout(z); v.ondurationchange = null; v.onseeked = () => { v.onseeked = null; k(); }; v.currentTime = 0; } }; v.currentTime = 1e8; }); /* browser recordings carry no length */ const c = document.createElement("canvas"); c.width = 120; c.height = Math.round((120 * v.videoHeight) / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); let thumb = ""; try { thumb = c.toDataURL("image/jpeg", 0.7); } catch {} ok({ id: ++uid, kind: "video", el: v, w: v.videoWidth, h: v.videoHeight, dur: isFinite(v.duration) ? v.duration : 5, start: 0, thumb, src }); };
    v.onerror = () => { clearTimeout(to); no(new Error("This browser cannot play that video format. On iPhone use Settings, Camera, Formats, Most Compatible, or save it as MP4 (H.264) and try again.")); }; v.src = src; });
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
    const own = {}; let busy = Promise.resolve(); // every caller has its own pair of canvases, so a small preview never paints over the big one
    const pair = (id) => (own[id] ||= { k: 0, mc: [0, 1].map(() => document.createElement("canvas")), fc: [0, 1].map(() => document.createElement("canvas")) });
    // returns the exact frame together with its mask, so the two never drift apart
    return (m, id = "x") => (busy = busy.catch(() => {}).then(async () => { const O = pair(id), k = (O.k ^= 1), { mc, fc } = O; const s = Math.min(1, 1280 / Math.max(m.w, m.h)), f = fc[k], q = mc[k]; f.width = q.width = Math.round(m.w * s); f.height = q.height = Math.round(m.h * s); f.getContext("2d").drawImage(m.el, 0, 0, f.width, f.height); await S.send({ image: f }); if (!res) throw new Error("no mask"); const g = q.getContext("2d"); g.clearRect(0, 0, q.width, q.height); g.drawImage(res.segmentationMask, 0, 0, q.width, q.height); return { el: q, w: q.width, h: q.height, frame: { el: f, w: f.width, h: f.height } }; }));
  })().catch((e) => { seg = null; throw e; }));
}

const seek = (v, t) => new Promise((ok) => { if (Math.abs(v.currentTime - t) < 0.004 && v.readyState >= 2 && !v.seeking) return ok(); const to = setTimeout(done, 4000); function done() { clearTimeout(to); v.removeEventListener("seeked", done); ok(); } v.addEventListener("seeked", done); v.currentTime = t; });

export async function clipAudio(m) {
  try { const ab = m.file ? await m.file.arrayBuffer() : await (await fetch(m.src)).arrayBuffer(); return await new OfflineAudioContext(2, 1, SR).decodeAudioData(ab); } catch { return m.file ? readAudio(m.file, SR).catch(() => null) : null; }
}
// final stereo mix. music / voice are AudioBuffers at SR
export async function mixdown({ D, music, musicGain = 1, musicOffset = 0, voice, voiceStart = 0 }) {
  if (!music && !voice) return null; if (!music && !voiceStart && voice.numberOfChannels === 2 && voice.duration <= D + 0.02) return voice; // the voice alone goes out exactly as recorded
  const c = new OfflineAudioContext(2, Math.ceil(D * SR), SR), out = c.destination;
  const add = (buf, gain, off, loop) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = loop; g.gain.setValueAtTime(gain, 0); g.gain.setValueAtTime(gain, Math.max(0, D - 0.7)); g.gain.linearRampToValueAtTime(loop ? 0 : gain, D); s.connect(g).connect(out); s.start(0, Math.min(off, Math.max(0, buf.duration - 0.1))); };
  if (music) add(music, musicGain, musicOffset, true); if (voice) add(voice, 1, voiceStart, false);
  const r = await c.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)]; let top = 0; for (const x of ch) for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i])); if (top > 0.98) for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= 0.98 / top; return r;
}

export async function exportMp4({ tpl, format, media, texts, accent, bpm, words, env, points, tail, D, audio, onProgress, signal, scale = 1, size = null }) {
  const [W, H] = (size || FORMATS[format]).map((v) => Math.round((v * scale) / 2) * 2), rds = await Promise.all(media.map(openReader)), rate = tpl.cap && rds[0]?.fps > 22 && rds[0].fps < 30.5 ? Math.round(rds[0].fps) : FPS, codecs = await pickCodecs(W, H, rate); if (!audio) codecs.audio = null;
  const enc = createEncoder({ W, H, fps: rate, codecs }), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { alpha: false }); g.imageSmoothingQuality = "high";
  let cutter = null, cutErr = false; if (tpl.needsMask) { try { cutter = await getCutter(); } catch { cutErr = true; } }
  media.forEach((m) => m.el.pause?.()); media = media.map((m, i) => (rds[i] ? { ...m, el: rds[i].el, rd: rds[i] } : m));
  const S = makeState({ tpl, g, W, H, media, texts, accent, bpm, words, env, points, tail, D }), total = Math.max(1, Math.round(D * rate)), at = new Map();
  try {
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) throw new Error("Stopped."); const t = i / rate; if (tpl.cap) { S.want.clear(); S.m(0, t); } else paint(S, t);
    const need = [...S.want].filter(([m, w]) => at.get(m) === undefined || Math.abs(at.get(m) - w) > 0.004);
    if (need.length) { await Promise.all(need.map(async ([m, w]) => { if (m.rd) await m.rd.frame(w); else await seek(m.el, w); at.set(m, w); })); }
    if (cutter && (need.length || !S.mask)) { try { S.mask = await cutter(media[0]); } catch { cutter = null; S.mask = null; cutErr = true; } }
    if (tpl.cap || need.length || (i === 0 && S.mask)) paint(S, t);
    await enc.addFrame(c, i); if (i % 5 === 0) { onProgress?.(i / total); await new Promise((r) => setTimeout(r, 0)); }
  }
  } finally { rds.forEach((r) => r?.close()); }
  if (audio && codecs.audio) enc.addAudio(audio.getChannelData(0), audio.getChannelData(1)); onProgress?.(1);
  return { blob: await enc.finish(), W, H, D, cutErr, noAudio: !!audio && !codecs.audio };
}
