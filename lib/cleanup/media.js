// Browser helpers for the cleanup tool: loading, frame grabbing, video processing.
import { detectVideo, inpaint, maskBBox, scaleMask } from "./core";
import { pickCodecs, createEncoder } from "@/lib/engine/encode";
import { SR } from "@/lib/engine/audio";

export const MAX_IMAGE = 2400, MAX_VIDEO = 1280, MAX_SECONDS = 60, FPS = 30;

export function fit(w, h, max) { const k = Math.min(1, max / Math.max(w, h)); return { w: Math.max(2, Math.round((w * k) / 2) * 2), h: Math.max(2, Math.round((h * k) / 2) * 2) }; }

export function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("Could not open that image.")); i.src = src; });
}

export function imageData(source, w, h) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(source, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}

export function loadVideo(url) {
  return new Promise((res, rej) => {
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
    v.onloadeddata = () => res(v); v.onerror = () => rej(new Error("This browser cannot open that video. Try an MP4 (H.264).")); v.src = url;
  });
}

export function seek(v, t) {
  return new Promise((res) => {
    const done = () => { v.removeEventListener("seeked", done); res(); };
    v.addEventListener("seeked", done); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001));
  });
}

// sample frames across the clip and find overlays that stay still while the picture moves
export async function analyseVideo(v, onStep) {
  const { w, h } = fit(v.videoWidth, v.videoHeight, 480), n = 12, frames = [];
  const dur = Math.min(v.duration, MAX_SECONDS);
  for (let k = 0; k < n; k++) { await seek(v, (dur * (k + 0.5)) / n); frames.push(imageData(v, w, h)); onStep?.(k / n); }
  await seek(v, 0);
  return { ...detectVideo(frames), w, h, first: imageData(v, w, h) };
}

// mask (aw x ah) -> clean every frame at output size, keep the original audio, encode MP4 in the browser
export async function cleanVideo({ v, file, mask, aw, ah, onProgress, signal, engine = "fast" }) {
  const { w: W, h: H } = fit(v.videoWidth, v.videoHeight, MAX_VIDEO);
  const big = scaleMask(mask, aw, ah, W, H), box = maskBBox(big, W, H, 12);
  const dur = Math.min(v.duration, MAX_SECONDS), total = Math.max(1, Math.round(dur * FPS));
  const codecs = await pickCodecs(W, H, FPS);
  let pcm = null;
  if (codecs.audio && file) {
    try {
      const buf = await file.arrayBuffer();
      const tmp = new OfflineAudioContext(2, 1, SR);
      const dec = await tmp.decodeAudioData(buf);
      const off = new OfflineAudioContext(2, Math.ceil(Math.min(dec.duration, dur) * SR), SR);
      const s = off.createBufferSource(); s.buffer = dec; s.connect(off.destination); s.start();
      const r = await off.startRendering();
      pcm = [r.getChannelData(0), r.numberOfChannels > 1 ? r.getChannelData(1) : r.getChannelData(0)];
    } catch { pcm = null; }
  }
  if (!pcm) codecs.audio = null;
  const enc = createEncoder({ W, H, fps: FPS, codecs });
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  // local mask for the box only
  let local = null;
  if (box) { local = new Uint8Array(box.w * box.h); for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) local[y * box.w + x] = big[(y + box.y) * W + x + box.x]; }
  const radius = Math.max(4, Math.round(Math.max(W, H) / 260));
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) throw new Error("Stopped.");
    await seek(v, i / FPS);
    g.drawImage(v, 0, 0, W, H);
    if (box && engine === "ai") {
      const { aiInpaint } = await import("./ai");
      const fr = g.getImageData(0, 0, W, H); g.putImageData(await aiInpaint(fr, big), 0, 0);
    } else if (box) { const roi = g.getImageData(box.x, box.y, box.w, box.h); inpaint(roi, local, radius); g.putImageData(roi, box.x, box.y); }
    await enc.addFrame(c, i);
    if (engine === "ai" || i % 3 === 0) { onProgress?.((i + 1) / total); await new Promise((r) => setTimeout(r, 0)); }
  }
  if (pcm) enc.addAudio(pcm[0], pcm[1]);
  onProgress?.(1);
  return { blob: await enc.finish(), W, H, seconds: dur };
}

// stamp a sample watermark on a demo image (the demo shows our own mark, never someone else's)
export function stampSample(img) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.putImageData(img, 0, 0);
  const s = Math.round(img.width / 22);
  g.font = `800 ${s}px "Plus Jakarta Sans", system-ui, sans-serif`; g.textAlign = "right"; g.textBaseline = "alphabetic";
  g.lineWidth = Math.max(1, s / 18); g.strokeStyle = "rgba(0,0,0,.35)"; g.fillStyle = "rgba(255,255,255,.78)";
  const x = img.width - s * 0.8, y = img.height - s * 0.9;
  g.strokeText("© YOUR STUDIO", x, y); g.fillText("© YOUR STUDIO", x, y);
  g.font = `700 ${Math.round(s * 0.62)}px ui-monospace, monospace`; g.textAlign = "left"; g.fillStyle = "rgba(255,170,40,.9)";
  g.fillText("12.20.2026", s * 0.7, s * 1.4);
  return g.getImageData(0, 0, img.width, img.height);
}

// ask the server's free vision models (Groq first) where the overlays are; boxes come back 0..1
export async function aiDetect(img) {
  const { w, h } = fit(img.width, img.height, 1024);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const bmp = await createImageBitmap(img); c.getContext("2d").drawImage(bmp, 0, 0, w, h);
  const r = await fetch("/api/cleanup/detect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: c.toDataURL("image/jpeg", 0.85) }) });
  if (!r.ok) return { marks: [], provider: null };
  return r.json();
}
