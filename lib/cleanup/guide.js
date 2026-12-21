// Renders the watermark-remover guide video in the browser: real ad footage (Pexels, free licence)
// stamped with OUR sample watermark, the real remover cleaning it frame by frame, a Gemini voiceover,
// kinetic word-by-word captions, a soft music bed. Output: 1280x720 MP4 (WebCodecs) with sound.
import { inpaint, dilate } from "./core";
import { pickCodecs, createEncoder } from "@/lib/engine/encode";
import { SR } from "@/lib/engine/audio";

export const W = 1280, H = 720, FPS = 30;
export const SCRIPT = [
  { step: "The problem", line: "Got a great clip, but there's a watermark sitting on top of it?" },
  { step: "Step 1 · Upload", line: "Open Lumio's watermark remover and drop in your photo or video." },
  { step: "Step 2 · Detect", line: "AI scans every frame and finds the logos, handles, dates and text laid over it." },
  { step: "Step 3 · Confirm", line: "Tick that the content is yours, choose AI rebuild, and press remove." },
  { step: "Step 4 · Rebuild", line: "Lumio rebuilds what was underneath, frame by frame, right in your browser." },
  { step: "Step 5 · Download", line: "Download a clean MP4 with the original sound. Free, and your file never leaves your device." },
];

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const PAPER = "#f5f2ea", INK = "#111110", LIME = "#d4ff3a", MUTED = "#7b776e";
const FONT = '"Lumio Sans","Plus Jakarta Sans",system-ui,sans-serif';

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// split one voice track into lines using the long pauses between them
export function splitByPauses(ch, rate, n, chars) {
  const win = Math.round(rate * 0.02), env = [];
  for (let i = 0; i < ch.length; i += win) { let s = 0; for (let j = i; j < Math.min(ch.length, i + win); j++) s += ch[j] * ch[j]; env.push(Math.sqrt(s / win)); }
  const peak = Math.max(...env), thr = peak * 0.035, gaps = [];
  let start = -1;
  for (let k = 0; k <= env.length; k++) {
    const silent = k < env.length && env[k] < thr;
    if (silent && start < 0) start = k;
    if (!silent && start >= 0) { if ((k - start) * 0.02 > 0.32 && start > 0 && k < env.length) gaps.push({ mid: ((start + k) / 2) * 0.02, len: (k - start) * 0.02 }); start = -1; }
  }
  const dur = ch.length / rate;
  let cuts;
  if (gaps.length >= n - 1) cuts = gaps.sort((a, b) => b.len - a.len).slice(0, n - 1).map((g) => g.mid).sort((a, b) => a - b);
  else { const tot = chars.reduce((a, b) => a + b, 0); let acc = 0; cuts = chars.slice(0, -1).map((c) => (acc += c) / tot * dur); }
  const b = [0, ...cuts, dur];
  return b.slice(0, -1).map((t, i) => ({ t0: t, t1: b[i + 1] }));
}

function music(off, dur) {
  // slow major-seventh pad, quiet, with a gentle fade in/out
  const master = off.createGain(); master.gain.value = 0;
  master.gain.setValueAtTime(0, 0); master.gain.linearRampToValueAtTime(0.055, 1.5); master.gain.setValueAtTime(0.055, Math.max(1.6, dur - 2)); master.gain.linearRampToValueAtTime(0, dur);
  const lp = off.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; lp.connect(master); master.connect(off.destination);
  const chords = [[261.6, 329.6, 392, 493.9], [220, 277.2, 329.6, 415.3], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370]];
  const bar = 4;
  for (let t = 0, k = 0; t < dur; t += bar, k++) for (const f of chords[k % 4]) for (const type of ["sine", "triangle"]) {
    const o = off.createOscillator(), g = off.createGain(); o.type = type; o.frequency.value = type === "sine" ? f : f / 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(type === "sine" ? 0.18 : 0.08, t + 0.8); g.gain.linearRampToValueAtTime(0, t + bar + 0.6);
    o.connect(g); g.connect(lp); o.start(t); o.stop(Math.min(dur, t + bar + 0.7));
  }
}

async function mixAudio(voiceBuf, dur, lead) {
  const off = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
  const s = off.createBufferSource(); s.buffer = voiceBuf; const g = off.createGain(); g.gain.value = 1; s.connect(g); g.connect(off.destination); s.start(lead);
  music(off, dur);
  const r = await off.startRendering();
  return [r.getChannelData(0), r.getChannelData(1)];
}

function stampMark(g, x, y, w) {
  const s = Math.round(w / 11);
  g.save(); g.font = `800 ${s}px ${FONT}`; g.lineWidth = Math.max(1, s / 16); g.strokeStyle = "rgba(0,0,0,.35)"; g.fillStyle = "rgba(255,255,255,.82)";
  g.textAlign = "left"; g.strokeText("@yourbrand", x + s * 0.55, y + s * 1.5); g.fillText("@yourbrand", x + s * 0.55, y + s * 1.5);
  g.font = `700 ${Math.round(s * 0.62)}px ui-monospace,monospace`; g.fillStyle = "rgba(255,170,40,.95)"; g.textAlign = "right"; g.fillText("12.20.2026", x + w - s * 0.5, y + w * 1.72);
  g.restore();
}

// the phone-sized panel where footage plays
const PW = 338, PH = 600, PX = 150, PY = 60;

export async function renderGuide({ clips, voice, onProgress, signal }) {
  // voice: { buffer: AudioBuffer }
  const lead = 0.6, tail = 1.6;
  const segs = splitByPauses(voice.buffer.getChannelData(0), voice.buffer.sampleRate, SCRIPT.length, SCRIPT.map((s) => s.line.length))
    .map((s) => ({ t0: s.t0 + lead, t1: s.t1 + lead }));
  const dur = voice.buffer.duration + lead + tail; segs[segs.length - 1].t1 = dur;
  const total = Math.round(dur * FPS);

  // panel canvases: raw frame, stamped frame, cleaned frame
  const mk = () => { const c = document.createElement("canvas"); c.width = PW; c.height = PH; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  const [rawC, rawG] = mk(), [stC, stG] = mk(), [clC, clG] = mk();
  // mask of our stamp, found once
  const [mC, mG] = mk(); stampMark(mG, 0, 0, PW);
  const md = mG.getImageData(0, 0, PW, PH).data, raw = new Uint8Array(PW * PH);
  for (let i = 0; i < raw.length; i++) raw[i] = md[i * 4 + 3] > 6 ? 1 : 0;
  const mask = dilate(raw, PW, PH, 2);

  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const codecs = await pickCodecs(W, H, FPS);
  const enc = createEncoder({ W, H, fps: FPS, codecs });
  const words = SCRIPT.map((s) => s.line.split(" "));

  const seekTo = (v, t) => new Promise((ok) => { const d = () => { v.removeEventListener("seeked", d); ok(); }; v.addEventListener("seeked", d); v.currentTime = t; });
  let lastClip = -1;

  for (let i = 0; i < total; i++) {
    if (signal?.aborted) throw new Error("Stopped.");
    const t = i / FPS;
    let k = segs.findIndex((s) => t >= s.t0 && t < s.t1); if (k < 0) k = t < segs[0].t0 ? 0 : SCRIPT.length - 1;
    const sg = segs[k], p = (t - sg.t0) / Math.max(0.1, sg.t1 - sg.t0);

    // footage: clip per act (problem/upload/detect use clip 0, confirm/rebuild/download use clip 1)
    const ci = k < 3 ? 0 : Math.min(1, clips.length - 1), v = clips[ci];
    const vt = (t * 0.9) % Math.max(0.5, v.duration - 0.2);
    if (ci !== lastClip || i % 1 === 0) await seekTo(v, vt);
    lastClip = ci;
    const vw = v.videoWidth, vh = v.videoHeight, sc = Math.max(PW / vw, PH / vh), sw = PW / sc, sh = PH / sc;
    rawG.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, PW, PH);
    stG.drawImage(rawC, 0, 0); stampMark(stG, 0, 0, PW);
    if (k >= 4) { clG.drawImage(stC, 0, 0); const d = clG.getImageData(0, 0, PW, PH); inpaint(d, mask, 4, { x: 0, y: 0, w: PW, h: PH }); clG.putImageData(d, 0, 0); }

    // ---- background
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(PX + PW / 2, PY + PH / 2, 40, PX + PW / 2, PY + PH / 2, 520);
    glow.addColorStop(0, "rgba(212,255,58,.42)"); glow.addColorStop(1, "rgba(212,255,58,0)"); g.fillStyle = glow; g.fillRect(0, 0, W, H);

    // ---- phone panel with a slow cinematic push-in
    const zoom = 1 + 0.03 * Math.sin((t / dur) * Math.PI);
    g.save(); g.translate(PX + PW / 2, PY + PH / 2); g.scale(zoom, zoom); g.translate(-(PX + PW / 2), -(PY + PH / 2));
    g.shadowColor = "rgba(40,30,10,.35)"; g.shadowBlur = 50; g.shadowOffsetY = 26;
    rr(g, PX - 10, PY - 10, PW + 20, PH + 20, 44); g.fillStyle = INK; g.fill(); g.shadowColor = "transparent";
    g.save(); rr(g, PX, PY, PW, PH, 34); g.clip();
    const src = k >= 5 ? clC : k === 4 ? null : stC;
    if (src) g.drawImage(src, PX, PY);
    if (k === 4) { // before / after wipe
      const sx = PX + PW * ease(p * 1.15);
      g.drawImage(stC, PX, PY); g.save(); g.beginPath(); g.rect(PX, PY, sx - PX, PH); g.clip(); g.drawImage(clC, PX, PY); g.restore();
      g.fillStyle = "#fff"; g.fillRect(sx - 1.5, PY, 3, PH); g.shadowColor = LIME; g.shadowBlur = 24; g.fillRect(sx - 1.5, PY, 3, PH); g.shadowBlur = 0;
      pill(g, PX + 14, PY + PH - 46, "Cleaned", LIME, INK); pill(g, PX + PW - 96, PY + PH - 46, "Before", "rgba(17,17,16,.75)", "#fff");
    }
    if (k === 1) uploadUI(g, p, rawC);
    if (k === 2) detectUI(g, p);
    if (k === 3) confirmUI(g, p);
    if (k === 5) downloadUI(g, p);
    g.restore(); g.restore();

    // ---- right side: step chip + kinetic caption
    const RX = 600, RW = 600;
    const appear = ease((t - sg.t0) / 0.35);
    g.globalAlpha = appear; pill(g, RX, 150, SCRIPT[k].step, k === 0 ? "rgba(17,17,16,.08)" : LIME, INK, 16); g.globalAlpha = 1;
    caption(g, words[k], p, RX, 215, RW, appear);
    // progress dots
    for (let d = 0; d < SCRIPT.length; d++) { g.fillStyle = d <= k ? INK : "rgba(17,17,16,.15)"; rr(g, RX + d * 34, 610, 26, 5, 3); g.fill(); }
    g.fillStyle = MUTED; g.font = `600 15px ${FONT}`; g.textAlign = "left"; g.fillText("Lumio · Watermark remover", RX, 650);

    // end card fades in over the last second
    const endA = ease((t - (dur - 1.4)) / 0.6);
    if (endA > 0) {
      g.globalAlpha = endA; g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      g.fillStyle = INK; g.textAlign = "center"; g.font = `800 64px ${FONT}`; g.fillText("Lumio", W / 2, H / 2 - 6);
      g.font = `600 22px ${FONT}`; g.fillStyle = MUTED; g.fillText("Watermark remover · free · in your browser", W / 2, H / 2 + 40);
      g.globalAlpha = 1;
    }
    await enc.addFrame(c, i);
    if (i % 5 === 0) { onProgress?.(i / total); await new Promise((r) => setTimeout(r, 0)); }
  }
  enc.addAudio(...(await mixAudio(voice.buffer, dur, lead)));
  onProgress?.(1);
  return { blob: await enc.finish(), seconds: dur };
}

function pill(g, x, y, text, bg, fg, size = 14) {
  g.font = `800 ${size}px ${FONT}`; const w = g.measureText(text).width + size * 1.6, h = size * 2.1;
  rr(g, x, y, w, h, h / 2); g.fillStyle = bg; g.fill(); g.fillStyle = fg; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(text, x + size * 0.8, y + h / 2 + 1); g.textBaseline = "alphabetic";
}

// word-by-word: spoken words in ink, the current word on a lime highlight, upcoming words faint
function caption(g, ws, p, x, y, maxW, appear) {
  const size = 44, lh = 56; g.font = `800 ${size}px ${FONT}`; g.textAlign = "left";
  const cur = Math.min(ws.length - 1, Math.floor(p * 1.08 * ws.length));
  let cx = x, cy = y + size;
  ws.forEach((w, i) => {
    const ww = g.measureText(w).width, sp = g.measureText(" ").width;
    if (cx + ww > x + maxW) { cx = x; cy += lh; }
    const lift = i === cur ? 0 : i < cur ? 0 : 6 * (1 - appear);
    if (i === cur) { rr(g, cx - 8, cy - size + 4, ww + 16, size + 12, 10); g.fillStyle = LIME; g.fill(); }
    g.fillStyle = i <= cur ? INK : "rgba(17,17,16,.22)"; g.fillText(w, cx, cy - lift);
    cx += ww + sp;
  });
}

function uploadUI(g, p, thumb) {
  g.fillStyle = "rgba(245,242,234,.94)"; g.fillRect(PX, PY, PW, PH);
  g.fillStyle = INK; g.textAlign = "center"; g.font = `800 22px ${FONT}`; g.fillText("Drop an image or video", PX + PW / 2, PY + 92);
  g.font = `500 13px ${FONT}`; g.fillStyle = MUTED; g.fillText("Nothing is uploaded", PX + PW / 2, PY + 116);
  rr(g, PX + 24, PY + 150, PW - 48, 260, 24); g.setLineDash([8, 8]); g.strokeStyle = "rgba(17,17,16,.35)"; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
  const k = ease(p * 1.6), ty = PY - 160 + k * 360;
  g.save(); g.shadowColor = "rgba(0,0,0,.25)"; g.shadowBlur = 24; rr(g, PX + PW / 2 - 60, ty, 120, 160, 14); g.clip(); g.drawImage(thumb, PX + PW / 2 - 60, ty, 120, 213); g.restore();
  if (p > 0.6) { const q = ease((p - 0.6) / 0.35); rr(g, PX + 40, PY + 440, PW - 80, 8, 4); g.fillStyle = "rgba(17,17,16,.1)"; g.fill(); rr(g, PX + 40, PY + 440, (PW - 80) * q, 8, 4); g.fillStyle = INK; g.fill(); }
}

function detectUI(g, p) {
  const sy = PY + PH * ((p * 1.5) % 1);
  if (p < 0.66) { const gr = g.createLinearGradient(0, sy - 60, 0, sy); gr.addColorStop(0, "rgba(212,255,58,0)"); gr.addColorStop(1, "rgba(212,255,58,.55)"); g.fillStyle = gr; g.fillRect(PX, sy - 60, PW, 60); g.fillStyle = LIME; g.fillRect(PX, sy, PW, 3); }
  if (p > 0.45) {
    const a = ease((p - 0.45) / 0.2); g.globalAlpha = a; g.strokeStyle = LIME; g.lineWidth = 3;
    rr(g, PX + 12, PY + 20, 196, 46, 8); g.stroke(); pill(g, PX + 12, PY + 70, "AI · @yourbrand", LIME, INK, 12);
    rr(g, PX + PW - 140, PY + PW * 1.72 - 28, 128, 36, 8); g.stroke(); pill(g, PX + PW - 140, PY + PW * 1.72 + 12, "AI · date stamp", LIME, INK, 12);
    g.globalAlpha = 1;
  }
}

function confirmUI(g, p) {
  g.fillStyle = "rgba(17,17,16,.35)"; g.fillRect(PX, PY, PW, PH);
  const up = ease(p * 2.2), y = PY + PH - 300 * up;
  rr(g, PX, y, PW, 320, 26); g.fillStyle = "#fffdf8"; g.fill();
  const ticked = p > 0.28;
  rr(g, PX + 22, y + 34, 24, 24, 6); g.fillStyle = ticked ? INK : "#fff"; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  if (ticked) { g.strokeStyle = LIME; g.lineWidth = 3; g.beginPath(); g.moveTo(PX + 28, y + 46); g.lineTo(PX + 33, y + 52); g.lineTo(PX + 42, y + 40); g.stroke(); }
  g.fillStyle = INK; g.font = `600 14px ${FONT}`; g.textAlign = "left"; g.fillText("This content is mine or I have", PX + 58, y + 46); g.fillText("permission to edit it.", PX + 58, y + 64);
  const ai = p > 0.5;
  rr(g, PX + 22, y + 92, PW - 44, 54, 14); g.fillStyle = ai ? "#f4f8e4" : "#fff"; g.fill(); g.strokeStyle = ai ? INK : "rgba(17,17,16,.2)"; g.lineWidth = ai ? 2 : 1; g.stroke();
  g.fillStyle = INK; g.font = `800 15px ${FONT}`; g.fillText("AI rebuild", PX + 40, y + 117); g.font = `500 12px ${FONT}`; g.fillStyle = MUTED; g.fillText("MI-GAN model · best quality", PX + 40, y + 135);
  const press = p > 0.75 ? 1 - 0.05 * Math.sin(Math.min(1, (p - 0.75) / 0.12) * Math.PI) : 1;
  g.save(); g.translate(PX + PW / 2, y + 196); g.scale(press, press); rr(g, -(PW - 44) / 2, -26, PW - 44, 52, 14); g.fillStyle = INK; g.fill();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `800 17px ${FONT}`; g.fillText(p > 0.8 ? "Removing…" : "Remove", 0, 6); g.restore();
}

function downloadUI(g, p) {
  const up = ease((p - 0.15) * 2.5), y = PY + PH - 150 * up;
  if (up <= 0) return;
  rr(g, PX + 16, y, PW - 32, 122, 20); g.fillStyle = "#fffdf8"; g.fill();
  g.fillStyle = INK; g.textAlign = "left"; g.font = `800 16px ${FONT}`; g.fillText("clip-clean.mp4", PX + 36, y + 36);
  g.font = `500 13px ${FONT}`; g.fillStyle = MUTED; g.fillText("MP4 · original sound kept", PX + 36, y + 58);
  rr(g, PX + 36, y + 74, PW - 72, 34, 10); g.fillStyle = LIME; g.fill(); g.fillStyle = INK; g.textAlign = "center"; g.font = `800 14px ${FONT}`; g.fillText("Download", PX + PW / 2, y + 96);
}
