// "Hand lock": the AI draws a person holding the product, then the real product photo replaces the
// AI's copy of it. A free vision model (Gemini, or Kimi / Qwen via OpenRouter) finds where the product
// sits, MediaPipe's hand landmarker (runs in the browser, same model as the Python package) finds the
// fingers, and the fingers are put back on top of the real product so the grip still looks real.
import { canvasOf } from "./image";
import { trim, stats } from "./composite";

const toBlob = (c, type = "image/jpeg", q = 0.93) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const MP_VER = "1.3.0";
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

let handModel = null;
function loadHands() {
  if (!handModel) handModel = Promise.race([
    (async () => {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}/wasm`);
      return HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: HAND_MODEL, delegate: "CPU" }, runningMode: "IMAGE", numHands: 2, minHandDetectionConfidence: 0.35 });
    })(),
    new Promise((_, rej) => setTimeout(() => rej(new Error("hand model timeout")), 15000)),
  ]).catch((e) => { console.warn("hand landmarker unavailable:", e.message); return null; });
  return handModel;
}

async function detectHands(canvas) {
  const m = await loadHands();
  if (!m) return null;
  try { return (m.detect(canvas).landmarks || []).map((pts) => pts.map((p) => ({ x: p.x * canvas.width, y: p.y * canvas.height }))); }
  catch { return null; }
}

export async function locateProduct(file, blob, profile, accessCode, shrink) {
  const fd = new FormData();
  fd.set("reference", await shrink(file, 640), "ref.jpg");
  fd.set("generated", await shrink(blob, 768), "gen.jpg");
  fd.set("profile", JSON.stringify(profile || {}));
  const r = await fetch("/api/shoot/locate", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} }).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json().catch(() => ({}));
  return j.loc || null;
}

// ---- pixel helpers (the numpy part, done on typed arrays) ----
const skinish = (r, g, b) => {
  const y = 0.299 * r + 0.587 * g + 0.114 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b, cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
  return y > 35 && cr > 132 && cr < 180 && cb > 72 && cb < 132;
};
function boxBlur(m, w, h, rad) {
  if (rad < 1) return m;
  const t = new Float32Array(m.length), o = new Float32Array(m.length), k = 2 * rad + 1;
  for (let y = 0; y < h; y++) { let s = 0; for (let i = -rad; i <= rad; i++) s += m[y * w + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) { t[y * w + x] = s / k; s += m[y * w + Math.min(w - 1, x + rad + 1)] - m[y * w + Math.max(0, x - rad)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += t[Math.min(h - 1, Math.max(0, i)) * w + x];
    for (let y = 0; y < h; y++) { o[y * w + x] = s / k; s += t[Math.min(h - 1, y + rad + 1) * w + x] - t[Math.max(0, y - rad) * w + x]; } }
  return o;
}
function dominant(cutC) {
  const x = cutC.getContext("2d"), d = x.getImageData(0, 0, cutC.width, cutC.height).data, bins = new Map();
  for (let i = 0; i < d.length; i += 4 * 7) if (d[i + 3] > 200) { const k = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5); bins.set(k, (bins.get(k) || 0) + 1); }
  return [...bins.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => [((k >> 6) & 7) * 32 + 16, ((k >> 3) & 7) * 32 + 16, (k & 7) * 32 + 16]);
}
// morphological opening: drops 1-4 px lines (anti-aliased edges of the AI copy) and keeps real fingers
function opening(m, w, h, r) {
  const er = boxBlur(m, w, h, r); for (let i = 0; i < er.length; i++) er[i] = er[i] > 0.98 ? 1 : 0;
  const di = boxBlur(er, w, h, r); for (let i = 0; i < di.length; i++) di[i] = di[i] > 0.02 ? m[i] : 0;
  return di;
}
// run a mask op only inside the product's neighbourhood (rect), not the whole 1-2 MP frame
function inRect(m, W, rect, fn) {
  const [x0, y0, x1, y1] = rect, w = x1 - x0, h = y1 - y0, sub = new Float32Array(w * h);
  for (let y = 0; y < h; y++) sub.set(m.subarray((y0 + y) * W + x0, (y0 + y) * W + x1), y * w);
  const r = fn(sub, w, h), out = new Float32Array(m.length);
  for (let y = 0; y < h; y++) out.set(r.subarray(y * w, (y + 1) * w), (y0 + y) * W + x0);
  return out;
}
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

// returns { blob, how } or null when it could not do a safe job (then the AI photo is kept as is)
export async function handLock({ file, blob, cut, loc, W, H }) {
  if (!loc || loc.occluded > 60) return null;
  const bmp = await createImageBitmap(blob);
  const c = canvasOf(W, H), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(bmp, 0, 0, W, H);
  const scene = x.getImageData(0, 0, W, H);

  // where the AI product is, in pixels, and how big the real product must be to fill it at that tilt
  const [bx0, by0, bx1, by1] = [loc.box[0] * W, loc.box[1] * H, loc.box[2] * W, loc.box[3] * H];
  const bw = bx1 - bx0, bh = by1 - by0, cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const t = trim(cut), pa = t.w / t.h, th = (loc.angle * Math.PI) / 180, cs = Math.abs(Math.cos(th)), sn = Math.abs(Math.sin(th));
  const ph = Math.min(bw / (pa * cs + sn), bh / (pa * sn + cs)) * 1.04, pw = ph * pa;
  if (pw < 24 || ph < 24) return null;
  // sanity: a tiny box, or a box whose shape is nothing like the product, means the vision model
  // pointed at something else (a button, an earring, a logo on a shirt): keep the AI photo
  if ((bw * bh) / (W * H) < 0.02) return null;
  const expect = (pa * cs + sn) / (pa * sn + cs), got = bw / bh;
  if (Math.max(expect / got, got / expect) > 1.9) return null;

  // light the real product like the AI lit its copy: overall level plus the left/right falloff
  const ai = stats(x, bx0, by0, bw, bh), aiL = stats(x, bx0, by0, bw / 2, bh), aiR = stats(x, cx, by0, bw / 2, bh);
  const pc = canvasOf(Math.ceil(t.w), Math.ceil(t.h)), px = pc.getContext("2d", { willReadFrequently: true });
  px.drawImage(cut, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h);
  const pr = stats(px, 0, 0, t.w, t.h);
  const gain = Math.max(0.78, Math.min(1.1, (ai.lum + 0.04) / (pr.lum + 0.04)));
  const lc = canvasOf(pc.width, pc.height), lx = lc.getContext("2d");
  lx.filter = `brightness(${gain.toFixed(3)})`; lx.drawImage(pc, 0, 0); lx.filter = "none";
  lx.globalCompositeOperation = "source-atop";
  const tilt = Math.max(-0.22, Math.min(0.22, aiR.lum - aiL.lum));
  const g = lx.createLinearGradient(0, 0, pc.width, 0);
  g.addColorStop(0, tilt > 0 ? `rgba(0,0,0,${tilt})` : "rgba(255,255,255,0)"); g.addColorStop(1, tilt < 0 ? `rgba(0,0,0,${-tilt})` : "rgba(255,255,255,0)");
  lx.fillStyle = g; lx.fillRect(0, 0, pc.width, pc.height);
  lx.fillStyle = `rgba(${ai.r | 0},${ai.g | 0},${ai.b | 0},0.06)`; lx.fillRect(0, 0, pc.width, pc.height);   // ambient bounce from the scene

  // product layer in scene space
  const P = canvasOf(W, H), Px = P.getContext("2d", { willReadFrequently: true });
  Px.translate(cx, cy); Px.rotate(th); Px.drawImage(lc, -pw / 2, -ph / 2, pw, ph); Px.setTransform(1, 0, 0, 1, 0, 0);
  const pd = Px.getImageData(0, 0, W, H).data;

  // finger mask: hand pixels that sit over the product
  const hands = await detectHands(c);
  const fingerCanvas = canvasOf(W, H), fx = fingerCanvas.getContext("2d", { willReadFrequently: true });
  let how = "skin";
  if (hands?.length) {
    how = "landmarks";
    fx.strokeStyle = "#fff"; fx.fillStyle = "#fff"; fx.lineCap = "round"; fx.lineJoin = "round";
    for (const h of hands) {
      const palm = Math.hypot(h[9].x - h[0].x, h[9].y - h[0].y);
      fx.lineWidth = Math.max(8, palm * 0.24);
      for (const f of FINGERS) { fx.beginPath(); f.forEach((i, k) => (k ? fx.lineTo(h[i].x, h[i].y) : fx.moveTo(h[i].x, h[i].y))); fx.stroke(); }
    }
  }
  const fm = hands?.length ? fx.getImageData(0, 0, W, H).data : null;
  const dom = dominant(pc);
  const near = (r, g2, b) => dom.some(([a, b2, c2]) => (r - a) ** 2 + (g2 - b2) ** 2 + (b - c2) ** 2 < 42 * 42);
  const pad = Math.max(bw, bh) * 0.12, rx0 = Math.max(0, bx0 - pad) | 0, ry0 = Math.max(0, by0 - pad) | 0, rx1 = Math.min(W, bx1 + pad) | 0, ry1 = Math.min(H, by1 + pad) | 0;
  const mask = new Float32Array(W * H), sd = scene.data;
  let covered = 0, prodPx = 0;
  const inProd = (i) => pd[i * 4 + 3] >= 8;
  for (let y = ry0; y < ry1; y++) for (let xx = rx0; xx < rx1; xx++) {
    const i = y * W + xx;
    const r = sd[i * 4], g2 = sd[i * 4 + 1], b = sd[i * 4 + 2];
    const s = skinish(r, g2, b) && !near(r, g2, b);
    if (fm ? fm[i * 4 + 3] > 0 && skinish(r, g2, b) : s) mask[i] = 1;
  }
  // without landmarks, keep only skin blobs that reach outside the product (fingers come from outside it)
  if (!fm) {
    const seen = new Uint8Array(W * H), stack = [];
    for (let y = ry0; y < ry1; y++) for (let xx = rx0; xx < rx1; xx++) {
      const i0 = y * W + xx; if (!mask[i0] || seen[i0]) continue;
      const comp = []; let out = 0, inn = 0; stack.push(i0); seen[i0] = 1;
      while (stack.length) { const i = stack.pop(); comp.push(i); inProd(i) ? inn++ : out++; const yy = (i / W) | 0, xq = i - yy * W;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = xq + dx, ny = yy + dy; if (nx < rx0 || ny < ry0 || nx >= rx1 || ny >= ry1) continue; const j = ny * W + nx;
          if (mask[j] && !seen[j]) { seen[j] = 1; stack.push(j); } } }
      if (out < 20 || inn === 0 || comp.length < 30) for (const i of comp) mask[i] = 0;
    }
  }
  const openR = Math.max(2, Math.round(Math.min(W, H) / 300));
  const rect = [Math.max(0, rx0 - 24), Math.max(0, ry0 - 24), Math.min(W, rx1 + 24), Math.min(H, ry1 + 24)];
  { const op = inRect(mask, W, rect, (m, w, h) => opening(m, w, h, openR)); covered = 0; prodPx = 0; for (let i = 0; i < op.length; i++) { mask[i] = op[i]; if (inProd(i)) { prodPx++; covered += op[i]; } } }
  if (prodPx && covered / prodPx > 0.55) return null;   // the hand would swallow the product, keep the AI photo
  const soft = inRect(mask, W, rect, (m, w, h) => boxBlur(m, w, h, Math.max(1, Math.round(Math.min(W, H) / 500))));

  // erase the AI's own copy where the real product does not cover it: Coons-patch fill from the
  // background just outside the box, so a taller AI cap or a wider AI bottle does not ghost through
  {
    const e = Math.max(6, Math.round(Math.max(bw, bh) * 0.05));
    const fx0 = Math.max(1, (bx0 - e) | 0), fy0 = Math.max(1, (by0 - e) | 0), fx1 = Math.min(W - 2, (bx1 + e) | 0), fy1 = Math.min(H - 2, (by1 + e) | 0);
    const fw = fx1 - fx0, fh = fy1 - fy0, band = 4;
    const at = (xx, yy, ch) => { let v = 0, n = 0; for (let k = 1; k <= band; k++) for (const [ox, oy] of [[0, 0]]) { const X = Math.min(W - 1, Math.max(0, xx + ox)), Y = Math.min(H - 1, Math.max(0, yy + oy)); v += sd[(Y * W + X) * 4 + ch]; n++; } return v / n; };
    const edge = (xx, yy) => [0, 1, 2].map((ch) => at(xx, yy, ch));
    const T = [], B = [], L = [], R = [];
    for (let u = 0; u <= fw; u++) { T.push(edge(fx0 + u, fy0 - 1)); B.push(edge(fx0 + u, fy1 + 1)); }
    for (let v = 0; v <= fh; v++) { L.push(edge(fx0 - 1, fy0 + v)); R.push(edge(fx1 + 1, fy0 + v)); }
    const sm = (arr) => arr.map((_, i) => [0, 1, 2].map((ch) => { let a = 0, n = 0; for (let k = -6; k <= 6; k++) { const q = arr[Math.min(arr.length - 1, Math.max(0, i + k))]; a += q[ch]; n++; } return a / n; }));
    const [Ts, Bs, Ls, Rs] = [T, B, L, R].map(sm);
    const c00 = Ts[0], c10 = Ts[fw], c01 = Bs[0], c11 = Bs[fw];
    const fill = x.getImageData(fx0, fy0, fw, fh), fd = fill.data;
    let filled = 0;
    let keep = new Float32Array(fw * fh);
    for (let v = 0; v < fh; v++) for (let u = 0; u < fw; u++) { const gi = (fy0 + v) * W + fx0 + u; const r = sd[gi * 4], g2 = sd[gi * 4 + 1], b = sd[gi * 4 + 2]; keep[v * fw + u] = skinish(r, g2, b) && !near(r, g2, b) ? 1 : 0; }
    keep = opening(keep, fw, fh, openR);
    for (let v = 0; v < fh; v++) for (let u = 0; u < fw; u++) {
      const gx = fx0 + u, gy = fy0 + v, gi = gy * W + gx;
      if (pd[gi * 4 + 3] > 200) continue;                                   // real product will cover it
      const r = sd[gi * 4], g2 = sd[gi * 4 + 1], b = sd[gi * 4 + 2];
      if (keep[v * fw + u] > 0) continue;                                    // keep the hand
      const U = u / fw, V = v / fh, k = (fy0 + v - fy0) * 0, o = (u + v * fw) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const val = (1 - V) * Ts[u][ch] + V * Bs[u][ch] + (1 - U) * Ls[v][ch] + U * Rs[v][ch]
          - ((1 - U) * (1 - V) * c00[ch] + U * (1 - V) * c10[ch] + (1 - U) * V * c01[ch] + U * V * c11[ch]);
        fd[o + ch] = val + (Math.random() - 0.5) * 6;
      }
      filled++;
    }
    if (filled) x.putImageData(fill, fx0, fy0);
  }

  // finger shadow on the product, product, then fingers back on top
  const shadow = canvasOf(W, H), sx = shadow.getContext("2d"), sdat = sx.createImageData(W, H);
  const sh = inRect(mask, W, rect, (m, w, h) => boxBlur(m, w, h, Math.max(3, Math.round(Math.min(W, H) / 120))));
  for (let y = rect[1]; y < rect[3]; y++) for (let xx = rect[0]; xx < rect[2]; xx++) { const i = y * W + xx; sdat.data[i * 4 + 3] = Math.min(255, sh[i] * 150); }
  sx.putImageData(sdat, 0, 0);
  Px.globalCompositeOperation = "source-atop"; Px.drawImage(shadow, Math.round(W / 300), Math.round(H / 220)); Px.globalCompositeOperation = "source-over";
  x.drawImage(P, 0, 0);
  const out = x.getImageData(0, 0, W, H), od = out.data;
  for (let y = rect[1]; y < rect[3]; y++) for (let xx = rect[0]; xx < rect[2]; xx++) { const i = y * W + xx; const a = soft[i]; if (a <= 0.01) continue; const k = i * 4;
    od[k] = od[k] * (1 - a) + sd[k] * a; od[k + 1] = od[k + 1] * (1 - a) + sd[k + 1] * a; od[k + 2] = od[k + 2] * (1 - a) + sd[k + 2] * a; }
  x.putImageData(out, 0, 0);
  // shared fine grain so the pasted pixels have the same noise as the photo
  const gr = x.getImageData(rx0, ry0, rx1 - rx0, ry1 - ry0), gd = gr.data;
  for (let i = 0; i < gd.length; i += 4) { const n = (Math.random() - 0.5) * 7; gd[i] += n; gd[i + 1] += n; gd[i + 2] += n; }
  x.putImageData(gr, rx0, ry0);
  return { blob: await toBlob(c), how };
}
