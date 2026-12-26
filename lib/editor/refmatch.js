// Match a reel: read a reel the visitor likes, measure how it is cut and coloured, and turn that into
// the same edit operations the rest of Editside already uses. Our own measurements, our own mapping.
// Nothing here copies another product; it only looks at the visitor's own uploaded clip.
//
// Split in two so the judgement can be tested without a browser:
//   analyzeFrames / analyzeAudio / reelProfile  -> pure, take plain arrays
//   readReel                                     -> thin browser glue that fills those arrays
import { MUSIC } from "./sound";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- frames: a run of small RGBA frames, one after another, taken at `fps` ----
// Returns cuts per minute, how much the picture moves, how dark it is, its contrast, colour and life.
export function analyzeFrames(buf, w, h, fps, duration) {
  const px = w * h, per = px * 4, n = Math.floor(buf.length / per);
  if (n < 2) return { cutsPerMin: 0, motion: 0, dark: 0.5, contrast: 0.3, sat: 0.3, hue: 0 };
  const mean = new Float32Array(n), spread = new Float32Array(n), lumaAll = new Float32Array(n * px);
  let satS = 0, satN = 0, hx = 0, hy = 0;
  for (let f = 0; f < n; f++) {
    const o = f * per, lo = f * px; let s = 0, s2 = 0;
    for (let i = 0; i < px; i++) {
      const r = buf[o + i * 4], g = buf[o + i * 4 + 1], b = buf[o + i * 4 + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b; s += y; s2 += y * y; lumaAll[lo + i] = y;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
      if (f % 4 === 0) { satS += sat; satN++;
        if (sat > 0.25) { const hu = hueOf(r, g, b); hx += Math.cos(hu); hy += Math.sin(hu); } }
    }
    mean[f] = s / px; spread[f] = Math.sqrt(Math.max(0, s2 / px - mean[f] * mean[f]));
  }
  // frame to frame change, measured per pixel so a cut between two equally bright shots still shows
  const diff = new Float32Array(n - 1); let dS = 0;
  for (let f = 1; f < n; f++) { const a = (f - 1) * px, c = f * px; let d = 0;
    for (let i = 0; i < px; i++) d += Math.abs(lumaAll[c + i] - lumaAll[a + i]);
    diff[f - 1] = d / px / 255; dS += diff[f - 1]; }
  const dMean = dS / diff.length, dStd = Math.sqrt(diff.reduce((a, v) => a + (v - dMean) ** 2, 0) / diff.length);
  const cutGate = Math.max(0.16, dMean + 2.1 * dStd);
  let cuts = 0; for (const d of diff) if (d > cutGate) cuts++;
  const dur = duration || n / fps, cutsPerMin = dur > 0 ? (cuts / dur) * 60 : 0;
  const calm = [...diff].filter((d) => d <= cutGate).sort((a, b) => a - b);
  const motionRaw = calm.length ? calm[Math.floor(calm.length / 2)] : dMean;
  const avgLuma = mean.reduce((a, v) => a + v, 0) / n, avgSpread = spread.reduce((a, v) => a + v, 0) / n;
  return {
    cutsPerMin: Math.round(cutsPerMin * 10) / 10,
    motion: clamp(motionRaw / 0.05, 0, 1),
    dark: clamp(1 - avgLuma / 255, 0, 1),
    contrast: clamp(avgSpread / 70, 0, 1),
    sat: clamp(satN ? satS / satN : 0.3, 0, 1),
    hue: Math.atan2(hy, hx),
  };
}

function hueOf(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1e-6;
  let h; if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= Math.PI / 3; return h < 0 ? h + 2 * Math.PI : h; }

// ---- audio: one channel of PCM floats ----
// Is there a music bed running, and roughly how fast is it (beats per minute).
export function analyzeAudio(samples, rate) {
  if (!samples || samples.length < rate) return { hasMusic: false, bpm: 0, loud: 0 };
  const hop = 512, nf = Math.floor(samples.length / hop), env = new Float32Array(nf); let prev = 0, loud = 0;
  for (let f = 0; f < nf; f++) { let e = 0; const o = f * hop; for (let i = 0; i < hop; i++) { const v = samples[o + i] || 0; e += v * v; } e = Math.sqrt(e / hop);
    env[f] = Math.max(0, e - prev); prev = e; loud += e; }
  loud /= nf;
  // steady, loud signal reads as a music bed rather than a bare voice
  const nz = env.filter((v) => v > 0).length / nf, hasMusic = loud > 0.02 && nz > 0.35;
  const envRate = rate / hop; let bpm = 0, best = 0;
  for (let b = 70; b <= 170; b++) { const lag = Math.round(envRate * 60 / b); let s = 0;
    for (let f = lag; f < nf; f++) s += env[f] * env[f - lag]; if (s > best) { best = s; bpm = b; } }
  return { hasMusic, bpm, loud: Math.round(loud * 1000) / 1000 };
}

const nearestMusic = (bpm) => MUSIC.reduce((a, m) => (Math.abs(m.bpm - bpm) < Math.abs(a.bpm - bpm) ? m : a), MUSIC[0]);

export function reelProfile({ buf, w, h, fps, duration, samples, rate }) {
  const v = analyzeFrames(buf, w, h, fps, duration), a = analyzeAudio(samples, rate);
  return { ...v, ...a, duration: duration || 0 };
}

// ---- turn the profile into edit operations the run() pipeline already understands ----
export function profileToPlan(p) {
  let preset, pace;
  if (p.dark > 0.5 && p.contrast > 0.42 && p.motion > 0.45) preset = "hype";
  else if (p.motion > 0.6) preset = "punchy";
  else if (p.dark > 0.45 && p.motion < 0.4) preset = "cinema";
  else if (p.sat < 0.22 && p.motion < 0.4) preset = "luxe";
  else preset = "clean";
  if (p.cutsPerMin >= 36) pace = "fast"; else if (p.cutsPerMin >= 18) pace = "medium"; else pace = "slow";

  const ops = [{ op: "preset", id: preset }];
  const zoom = clamp(0.08 + p.motion * 0.2, 0.08, 0.3);
  ops.push({ op: "zoom", strength: Math.round(zoom * 100) / 100, mode: "on" });
  if (p.hasMusic && p.bpm) { const m = nearestMusic(p.bpm); ops.push({ op: "music", id: m.id }); }
  if (pace === "fast") ops.push({ op: "transitions", id: "zoom", all: true });

  const summary = [
    `About ${Math.round(p.cutsPerMin)} cuts a minute, so ${pace} cuts`,
    `${p.motion > 0.55 ? "Lots of movement" : p.motion > 0.3 ? "Some movement" : "Calm shots"}, zoom set to match`,
    `${p.dark > 0.5 ? "Dark, high contrast look" : p.sat < 0.25 ? "Muted, soft colour" : "Bright, clean colour"}`,
    p.hasMusic && p.bpm ? `Music bed near ${p.bpm} BPM, matched to ${nearestMusic(p.bpm).name}` : "No steady music in the reel",
  ];
  return { ops, preset, pace, summary };
}

// ---- browser glue: decode the uploaded reel into the arrays above ----
// Kept thin on purpose so the judgement above can be tested without a browser.
export async function readReel(file, { fps = 6, w = 48, h = 85, maxSec = 60, onProgress } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const vid = document.createElement("video");
    vid.src = url; vid.muted = true; vid.playsInline = true;
    await new Promise((ok, no) => { vid.onloadedmetadata = ok; vid.onerror = () => no(new Error("video")); });
    const duration = Math.min(maxSec, vid.duration || 0), n = Math.max(2, Math.floor(duration * fps));
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true });
    const buf = new Uint8ClampedArray(n * w * h * 4);
    for (let f = 0; f < n; f++) {
      const t = (f / fps);
      await new Promise((ok) => { vid.onseeked = ok; vid.currentTime = Math.min(t, duration - 0.01); });
      g.drawImage(vid, 0, 0, w, h);
      buf.set(g.getImageData(0, 0, w, h).data, f * w * h * 4);
      onProgress && onProgress(f / n);
    }
    let samples = null, rate = 0;
    try {
      const ab = await file.arrayBuffer(), ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000);
      const dec = await ac.decodeAudioData(ab.slice(0)); samples = dec.getChannelData(0); rate = dec.sampleRate;
    } catch { /* no audio track is fine */ }
    return reelProfile({ buf, w, h, fps, duration, samples, rate });
  } finally { URL.revokeObjectURL(url); }
}
