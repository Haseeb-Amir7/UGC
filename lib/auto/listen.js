// Speech to timed words, always free: Groq Whisper first, and when that is not available the
// small Whisper model runs inside the visitor's own browser (about 77 MB, once).
import { SR } from "@/lib/engine/audio";
import { transcribe } from "@/lib/templates/captions";

export function to16k(x) { const n = Math.floor(x.length / 3), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (x[i * 3] + x[i * 3 + 1] + x[i * 3 + 2]) / 3; return o; }
export function loudness(x, rate = 50) { const k = Math.round(SR / rate), n = Math.floor(x.length / k), o = new Float32Array(n); let mx = 1e-6; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j += 3) { const v = x[i * k + j]; s += v * v; } o[i] = Math.sqrt((s * 3) / k); } const top = [...o].sort((a, b) => b - a)[Math.floor(n * 0.03)] || mx; mx = Math.max(mx, top); for (let i = 0; i < n; i++) o[i] = Math.min(1, o[i] / mx); return o; }
// long clips go up in parts, cut at the quietest moment near every 95 seconds
export function parts(x, env, max = 95, rate = 50) { const D = x.length / SR, out = []; let a = 0; while (D - a > max) { let best = a + max, q = 9; for (let i = Math.floor((a + max - 15) * rate); i < (a + max) * rate; i++) { const v = (env[i] || 0) + (env[i + 1] || 0) + (env[i - 1] || 0); if (v < q) { q = v; best = i / rate; } } out.push([a, best]); a = best; } out.push([a, D]); return out; }

let pipe = null;
async function local(x, onProgress, language) {
  const T = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2"); const seen = {};
  pipe ||= T.pipeline("automatic-speech-recognition", "onnx-community/whisper-base_timestamped", { device: "wasm", dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, progress_callback: (p) => { if (p.total && /onnx/.test(p.file || "")) { seen[p.file] = [p.loaded, p.total]; const v = Object.values(seen); onProgress?.(v.reduce((a, b) => a + b[0], 0) / Math.max(7.7e7, v.reduce((a, b) => a + b[1], 0))); } } }).catch((e) => { pipe = null; throw e; });
  const p = await pipe, r = await p(to16k(x), { return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5, ...(language ? { language, task: "transcribe" } : {}) }); return (r.chunks || []).map((c) => ({ w: c.text.trim(), s: c.timestamp[0], e: c.timestamp[1] ?? c.timestamp[0] + 0.3 })).filter((c) => c.w);
}
export async function listen(x, env, { language, onStage, cloudOnly }) {
  const ps = parts(x, env); let out = [];
  try { for (let i = 0; i < ps.length; i++) { onStage?.("cloud", i / ps.length); const [a, b] = ps[i], w = await transcribe(x.subarray(Math.round(a * SR), Math.round(b * SR)), language); out.push(...w.map((q) => ({ ...q, s: q.s + a, e: q.e + a }))); } return { words: out, by: "Groq Whisper" }; }
  catch (e) { if (cloudOnly) throw e; onStage?.("local", 0, e.message); return { words: await local(x, (p) => onStage?.("local", p), language), by: "Whisper on your device" }; }
}
