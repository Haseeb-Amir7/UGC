// Product ingest in the browser: real product pixels are preserved, never regenerated.
// Cutout: source alpha > silueta (U2Net family, Apache-2.0) via onnxruntime-web > border matte fallback.

export async function loadBitmap(file) {
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

function canvasOf(w, h) {
  const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  return c;
}

function toImageData(bmp, maxSide = 1600) {
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const c = canvasOf(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

function hasRealAlpha(img) {
  const d = img.data;
  let transparent = 0, opaque = 0;
  for (let i = 3; i < d.length; i += 16) { if (d[i] < 250) transparent++; if (d[i] > 5) opaque++; }
  const n = d.length / 16;
  return transparent / n > 0.05 && opaque / n > 0.05;
}

let session = null;
async function getSession() {
  if (session) return session;
  const ort = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "/ort/ort.wasm.min.mjs");
  ort.env.wasm.wasmPaths = "/ort/";
  ort.env.wasm.numThreads = 1;
  session = { ort, s: await ort.InferenceSession.create("/models/silueta.onnx", { executionProviders: ["wasm"] }) };
  return session;
}

async function siluetaMask(img) {
  const { ort, s } = await getSession();
  const S = 320;
  const c = canvasOf(S, S);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const src = canvasOf(img.width, img.height);
  src.getContext("2d").putImageData(img, 0, 0);
  ctx.drawImage(src, 0, 0, S, S);
  const px = ctx.getImageData(0, 0, S, S).data;
  let max = 1;
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) input[k * S * S + i] = (px[i * 4 + k] / max - mean[k]) / std[k];
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, S, S]) });
  const pred = out[s.outputNames[0]].data;
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < S * S; i++) { mn = Math.min(mn, pred[i]); mx = Math.max(mx, pred[i]); }
  const m = canvasOf(S, S);
  const mctx = m.getContext("2d");
  const md = mctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = Math.round(((pred[i] - mn) / (mx - mn || 1)) * 255); md.data[i * 4 + 3] = v; }
  mctx.putImageData(md, 0, 0);
  const up = canvasOf(img.width, img.height);
  const uctx = up.getContext("2d", { willReadFrequently: true });
  uctx.imageSmoothingQuality = "high";
  uctx.drawImage(m, 0, 0, img.width, img.height);
  const a = uctx.getImageData(0, 0, img.width, img.height).data;
  const alpha = new Uint8ClampedArray(img.width * img.height);
  for (let i = 0; i < alpha.length; i++) { const v = a[i * 4 + 3]; alpha[i] = v < 40 ? 0 : v > 215 ? 255 : Math.round(((v - 40) / 175) * 255); }
  return alpha;
}

function borderMatte(img) {
  const { width: w, height: h, data: d } = img;
  const border = [];
  for (let x = 0; x < w; x += 4) border.push((0 * w + x) * 4, ((h - 1) * w + x) * 4);
  for (let y = 0; y < h; y += 4) border.push((y * w) * 4, (y * w + w - 1) * 4);
  const med = [0, 1, 2].map((k) => border.map((i) => d[i + k]).sort((a, b) => a - b)[border.length >> 1]);
  const alpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    const dr = d[i * 4] - med[0], dg = d[i * 4 + 1] - med[1], db = d[i * 4 + 2] - med[2];
    alpha[i] = Math.sqrt(dr * dr + dg * dg + db * db) > 28 ? 255 : 0;
  }
  return alpha;
}

// Returns { canvas (RGBA cutout cropped + padded), method, coverage }
export async function makeCutout(file, onLog = () => {}) {
  const bmp = await loadBitmap(file);
  const img = toImageData(bmp);
  let alpha, method;
  if (hasRealAlpha(img)) {
    alpha = new Uint8ClampedArray(img.width * img.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = img.data[i * 4 + 3];
    method = "source_alpha";
  } else {
    try {
      onLog("Removing background in your browser (first time downloads a 44 MB model)");
      alpha = await siluetaMask(img);
      method = "silueta (onnxruntime-web)";
    } catch (e) {
      alpha = borderMatte(img);
      method = `border_matte (model failed: ${e.message || e})`;
    }
  }
  let cov = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i] > 128) cov++;
  const coverage = cov / alpha.length;
  if (coverage < 0.02 || coverage > 0.98) { alpha.fill(255); method += " -> full_frame (mask rejected)"; }
  // apply alpha, crop to bbox, pad 4%
  let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const a = alpha[y * img.width + x];
    img.data[(y * img.width + x) * 4 + 3] = Math.min(img.data[(y * img.width + x) * 4 + 3], a);
    if (a > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const src = canvasOf(img.width, img.height);
  src.getContext("2d").putImageData(img, 0, 0);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, pad = Math.round(Math.max(cw, ch) * 0.04);
  const out = canvasOf(cw + 2 * pad, ch + 2 * pad);
  out.getContext("2d").drawImage(src, x0, y0, cw, ch, pad, pad, cw, ch);
  return { canvas: out, method, coverage: Math.round(coverage * 1000) / 1000 };
}

// Subject layer for 2.5D motion: the image with its background made transparent, same size as the
// (downscaled) image so it lines up exactly over the original. Null when the mask is unusable.
export async function subjectLayer(bmp, maxSide = 1024) {
  const img = toImageData(bmp, maxSide);
  let alpha;
  try { alpha = await siluetaMask(img); } catch { return null; }
  let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const a = alpha[y * img.width + x];
    img.data[(y * img.width + x) * 4 + 3] = a;
    if (a > 128) { n++; sx += x; sy += y; }
  }
  const coverage = n / alpha.length;
  if (coverage < 0.03 || coverage > 0.85) return null;
  const c = canvasOf(img.width, img.height);
  c.getContext("2d").putImageData(img, 0, 0);
  return { fg: c, cx: sx / n / img.width, cy: sy / n / img.height, coverage };
}

// Brand palette from opaque product pixels (k-means, k=5).
export function palette(cutCanvas) {
  const ctx = cutCanvas.getContext("2d", { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, cutCanvas.width, cutCanvas.height).data;
  const px = [];
  const step = Math.max(1, Math.floor(d.length / 4 / 20000)) * 4;
  for (let i = 0; i < d.length; i += step) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
  if (px.length < 10) px.push([40, 40, 60]);
  const k = Math.min(5, px.length);
  let cent = Array.from({ length: k }, (_, i) => px[Math.floor((i * px.length) / k)].slice());
  let counts = new Array(k).fill(0);
  for (let it = 0; it < 12; it++) {
    const sums = cent.map(() => [0, 0, 0]); counts = new Array(k).fill(0);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      cent.forEach((c, i) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } });
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; counts[bi]++;
    }
    cent = cent.map((c, i) => (counts[i] ? sums[i].map((s) => s / counts[i]) : c));
  }
  const order = cent.map((c, i) => [c, counts[i]]).sort((a, b) => b[1] - a[1]).map((x) => x[0].map(Math.round));
  const hsv = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const dd = mx - mn;
    let h = 0; if (dd) h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; return [((h * 60 + 360) % 360) / 360, mx ? dd / mx : 0, mx]; };
  const fromHsv = (h, s, v) => { const f = (n) => { const k2 = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k2, 4 - k2, 1)); }; return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)); };
  let accent = order.reduce((best, c) => { const [, s, v] = hsv(c); const sc = s * (0.4 + v); return sc > best[1] ? [c, sc] : best; }, [order[0], -1])[0];
  if (hsv(accent)[1] < 0.25) accent = [255, 122, 69];
  const [h, s] = hsv(accent);
  const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  return { primary: hex(order[0]), accent: hex(accent), dark: hex(fromHsv(h, Math.min(0.55, s), 0.16)), light: hex(fromHsv(h, Math.min(0.12, s), 0.96)) };
}

export { canvasOf };
