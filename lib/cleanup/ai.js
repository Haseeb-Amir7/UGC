// AI inpainting in the browser: MI-GAN (Picsart AI Research, MIT licence, ~28 MB ONNX) run with
// ONNX Runtime Web, WebGPU when available, WASM otherwise. Downloaded once, then kept in Cache Storage.
// Mask convention here: 1 = rebuild. The MI-GAN pipeline wants 255 = keep, 0 = hole.
export const ORT_VER = "1.31.1";
export const ORT_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`;
export const MODEL_URL = process.env.NEXT_PUBLIC_MIGAN_URL || "https://huggingface.co/andraniksargsyan/migan/resolve/main/migan_pipeline_v2.onnx";

let ortP = null, sessP = null;

function loadScript(src) {
  return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = ok; s.onerror = () => no(new Error("Could not load the AI runtime.")); document.head.appendChild(s); });
}

export function getOrt() {
  ortP ??= (async () => {
    if (!window.ort) await loadScript(`${ORT_BASE}ort.all.min.js`);
    window.ort.env.wasm.wasmPaths = ORT_BASE;
    window.ort.env.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 2);
    return window.ort;
  })().catch((e) => { ortP = null; throw e; });
  return ortP;
}

async function fetchModel(onProgress) {
  const cache = typeof caches !== "undefined" ? await caches.open("lumio-models-v1").catch(() => null) : null;
  const hit = cache && (await cache.match(MODEL_URL));
  if (hit) { onProgress?.(1); return new Uint8Array(await hit.arrayBuffer()); }
  const r = await fetch(MODEL_URL);
  if (!r.ok || !r.body) throw new Error(`Model download failed (${r.status}).`);
  const total = +r.headers.get("content-length") || 28e6, reader = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(0.99, got / total)); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  try { await cache?.put(MODEL_URL, new Response(buf, { headers: { "content-type": "application/octet-stream" } })); } catch {}
  onProgress?.(1);
  return buf;
}

export function getSession(onProgress) {
  sessP ??= (async () => {
    const ort = await getOrt(), model = await fetchModel(onProgress);
    const gpu = typeof navigator !== "undefined" && "gpu" in navigator && (await navigator.gpu.requestAdapter().catch(() => null));
    const eps = gpu ? ["webgpu", "wasm"] : ["wasm"];
    try { return { s: await ort.InferenceSession.create(model, { executionProviders: eps, graphOptimizationLevel: "all" }), ep: eps[0] }; }
    catch { return { s: await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }), ep: "wasm" }; }
  })().catch((e) => { sessP = null; throw e; });
  return sessP;
}

export function aiReady() { return !!sessP; }

// img: ImageData (RGBA), mask: Uint8Array w*h (1 = rebuild). Works on a padded crop around the mask
// so big photos stay fast; returns a new ImageData.
export async function aiInpaint(img, mask, onProgress) {
  const { s } = await getSession(onProgress);
  const ort = window.ort, W = img.width, H = img.height;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = new ImageData(new Uint8ClampedArray(img.data), W, H);
  if (x1 < 0) return out;
  // context around the hole: at least 256 px, roughly the hole size again on each side
  const pw = Math.max(128, (x1 - x0) >> 1), ph = Math.max(128, (y1 - y0) >> 1);
  const cx0 = Math.max(0, x0 - pw), cy0 = Math.max(0, y0 - ph), cx1 = Math.min(W, x1 + pw + 1), cy1 = Math.min(H, y1 + ph + 1);
  const cw = cx1 - cx0, ch = cy1 - cy0, n = cw * ch;
  const im = new Uint8Array(3 * n), mk = new Uint8Array(n);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const j = y * cw + x, i = (y + cy0) * W + x + cx0, p = i * 4;
    im[j] = img.data[p]; im[n + j] = img.data[p + 1]; im[2 * n + j] = img.data[p + 2];
    mk[j] = mask[i] ? 0 : 255;
  }
  const res = await s.run({ image: new ort.Tensor("uint8", im, [1, 3, ch, cw]), mask: new ort.Tensor("uint8", mk, [1, 1, ch, cw]) });
  const r = (res.result || Object.values(res)[0]).data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const j = y * cw + x, i = (y + cy0) * W + x + cx0; if (!mask[i]) continue;
    const p = i * 4; out.data[p] = r[j]; out.data[p + 1] = r[n + j]; out.data[p + 2] = r[2 * n + j];
  }
  return out;
}
