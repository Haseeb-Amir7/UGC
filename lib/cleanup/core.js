// Watermark / overlay cleanup, pure JS (no WASM). Works on ImageData-like objects
// { data: Uint8ClampedArray RGBA, width, height } so it runs in the browser and in node tests.
//
// detectImage   -> ranked boxes that look like overlaid text or a logo
// detectVideo   -> mask of edges that stay put while the picture moves (static overlays)
// maskFromBoxes -> tight pixel mask inside chosen boxes (strokes, not whole rectangles)
// inpaint       -> fills masked pixels from the outside in (onion peel, distance weighted)

export function toGray(img) {
  const { data, width: w, height: h } = img, g = new Float32Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return g;
}

export function sobel(g, w, h) {
  const m = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1];
    const gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1];
    m[i] = Math.sqrt(gx * gx + gy * gy);
  }
  return m;
}

// separable box dilation of a 0/1 mask
export function dilate(mask, w, h, rx, ry = rx) {
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let run = 0; const row = y * w;
    // horizontal: running count over window
    for (let x = -rx; x < w; x++) {
      const add = x + rx < w ? mask[row + x + rx] : 0, rem = x - rx - 1 >= 0 ? mask[row + x - rx - 1] : 0;
      run += add - rem; if (x >= 0) t[row + x] = run > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    let run = 0;
    for (let y = -ry; y < h; y++) {
      const add = y + ry < h ? t[(y + ry) * w + x] : 0, rem = y - ry - 1 >= 0 ? t[(y - ry - 1) * w + x] : 0;
      run += add - rem; if (y >= 0) o[y * w + x] = run > 0 ? 1 : 0;
    }
  }
  return o;
}

export function components(mask, w, h) {
  const lab = new Int32Array(w * h), out = []; let id = 0; const st = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || lab[s]) continue;
    id++; let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; st.push(s); lab[s] = id;
    while (st.length) {
      const i = st.pop(), x = i % w, y = (i / w) | 0; n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nb) if (j >= 0 && mask[j] && !lab[j]) { lab[j] = id; st.push(j); }
    }
    out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  return out;
}

function stats(a) { let s = 0, q = 0; for (const v of a) { s += v; q += v * v; } const m = s / a.length; return { mean: m, std: Math.sqrt(Math.max(0, q / a.length - m * m)) }; }

// rank a box: watermarks sit near edges/corners, are mostly greyish, and are text-like (wide, dense in edges)
function scoreBox(b, W, H, sat) {
  const cx = (b.x + b.w / 2) / W, cy = (b.y + b.h / 2) / H;
  const edge = Math.max(Math.abs(cx - 0.5), Math.abs(cy - 0.5)) * 2; // 0 centre .. 1 border
  const aspect = b.w / Math.max(1, b.h);
  let grey = 0, cnt = 0;
  for (let y = b.y; y < b.y + b.h; y += 2) for (let x = b.x; x < b.x + b.w; x += 2) { grey += sat[y * W + x] < 40 ? 1 : 0; cnt++; }
  const fill = b.n / (b.w * b.h);
  return (0.6 + edge) * (0.5 + grey / Math.max(1, cnt)) * (aspect > 1.4 ? 1.3 : 1) * (fill > 0.08 ? 1 : 0.6);
}

function saturation(img) {
  const { data } = img, s = new Uint8Array(img.width * img.height);
  for (let i = 0, j = 0; j < s.length; i += 4, j++) s[j] = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
  return s;
}

export function detectImage(img, max = 6) {
  const { width: W, height: H } = img, g = toGray(img), m = sobel(g, W, H), { mean, std } = stats(m);
  const T = mean + 1.6 * std, e = new Uint8Array(W * H);
  for (let i = 0; i < e.length; i++) e[i] = m[i] > T ? 1 : 0;
  const k = Math.max(2, Math.round(Math.min(W, H) / 160));
  const blobs = components(dilate(e, W, H, k * 3, k), W, H);
  const sat = saturation(img), A = W * H;
  return blobs
    .filter((b) => b.w * b.h > A * 0.0008 && b.w * b.h < A * 0.14 && b.w < W * 0.9 && b.h < H * 0.5)
    .map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, score: scoreBox(b, W, H, sat) }))
    .sort((a, b) => b.score - a.score).slice(0, max);
}

// frames: array of ImageData-like, same size. Returns { mask, boxes, moving }
export function detectVideo(frames, max = 6) {
  const { width: W, height: H } = frames[0], n = frames.length;
  const hits = new Uint8Array(W * H), sum = new Float32Array(W * H), sq = new Float32Array(W * H);
  for (const f of frames) {
    const g = toGray(f), m = sobel(g, W, H), { mean, std } = stats(m), T = mean + 1.2 * std;
    for (let i = 0; i < g.length; i++) { if (m[i] > T) hits[i]++; sum[i] += g[i]; sq[i] += g[i] * g[i]; }
  }
  let movingPx = 0; const steady = new Uint8Array(W * H);
  for (let i = 0; i < hits.length; i++) {
    const mu = sum[i] / n, sd = Math.sqrt(Math.max(0, sq[i] / n - mu * mu));
    if (sd > 12) movingPx++;
    steady[i] = hits[i] >= Math.ceil(n * 0.8) && sd < 10 ? 1 : 0;
  }
  const moving = movingPx / (W * H);
  const k = Math.max(2, Math.round(Math.min(W, H) / 180));
  const blobs = components(dilate(steady, W, H, k * 3, k), W, H), A = W * H, sat = saturation(frames[0]);
  const boxes = blobs.filter((b) => b.w * b.h > A * 0.0005 && b.w * b.h < A * 0.15)
    .map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, score: scoreBox(b, W, H, sat) }))
    .sort((a, b) => b.score - a.score).slice(0, max);
  return { mask: dilate(steady, W, H, 2), boxes, moving };
}

// inside each box keep stroke pixels: strong edges and pixels that differ from the box border colour
export function maskFromBoxes(img, boxes, base = null) {
  const { width: W, height: H } = img, g = toGray(img), m = sobel(g, W, H), { mean, std } = stats(m);
  const T = mean + 1.0 * std, out = new Uint8Array(W * H);
  for (const b of boxes) {
    const x0 = Math.max(0, b.x - 4), y0 = Math.max(0, b.y - 4), x1 = Math.min(W - 1, b.x + b.w + 4), y1 = Math.min(H - 1, b.y + b.h + 4);
    const border = [];
    for (let x = x0; x <= x1; x++) { border.push(g[y0 * W + x], g[y1 * W + x]); }
    for (let y = y0; y <= y1; y++) { border.push(g[y * W + x0], g[y * W + x1]); }
    border.sort((a, c) => a - c); const med = border[border.length >> 1];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x;
      if (m[i] > T || Math.abs(g[i] - med) > 22 || (base && base[i])) out[i] = 1;
    }
  }
  return dilate(out, W, H, 2);
}

// Fill masked pixels layer by layer from known neighbours (distance-weighted), then smooth inside.
// Works in place on img.data. roi limits work to a rectangle (for video frames).
export function inpaint(img, mask, radius = 5, roi = null) {
  const { data, width: W, height: H } = img;
  const rx0 = roi ? Math.max(0, roi.x) : 0, ry0 = roi ? Math.max(0, roi.y) : 0;
  const rx1 = roi ? Math.min(W, roi.x + roi.w) : W, ry1 = roi ? Math.min(H, roi.y + roi.h) : H;
  const known = new Uint8Array(W * H).fill(1);
  let todo = [];
  for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) { const i = y * W + x; if (mask[i]) { known[i] = 0; todo.push(i); } }
  const filled = todo.slice();
  const offs = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) { const d2 = dx * dx + dy * dy; if (d2 && d2 <= radius * radius) offs.push([dx, dy, 1 / d2]); }
  let guard = 0;
  while (todo.length && guard++ < 4000) {
    const front = [], rest = [];
    for (const i of todo) {
      const x = i % W, y = (i / W) | 0;
      const nb = (x > 0 && known[i - 1]) || (x < W - 1 && known[i + 1]) || (y > 0 && known[i - W]) || (y < H - 1 && known[i + W]);
      (nb ? front : rest).push(i);
    }
    if (!front.length) break;
    const vals = new Float32Array(front.length * 3);
    front.forEach((i, k) => {
      const x = i % W, y = (i / W) | 0; let r = 0, gg = 0, b = 0, ws = 0;
      for (const [dx, dy, wt] of offs) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx; if (!known[j]) continue;
        const p = j * 4; r += data[p] * wt; gg += data[p + 1] * wt; b += data[p + 2] * wt; ws += wt;
      }
      if (ws) { vals[k * 3] = r / ws; vals[k * 3 + 1] = gg / ws; vals[k * 3 + 2] = b / ws; }
    });
    front.forEach((i, k) => { const p = i * 4; data[p] = vals[k * 3]; data[p + 1] = vals[k * 3 + 1]; data[p + 2] = vals[k * 3 + 2]; known[i] = 1; });
    todo = rest;
  }
  // two light smoothing passes inside the filled area to hide the layering
  for (let pass = 0; pass < 2; pass++) {
    const copy = new Uint8ClampedArray(filled.length * 3);
    filled.forEach((i, k) => {
      const x = i % W, y = (i / W) | 0; let r = 0, gg = 0, b = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const p = (yy * W + xx) * 4; r += data[p]; gg += data[p + 1]; b += data[p + 2]; c++;
      }
      copy[k * 3] = r / c; copy[k * 3 + 1] = gg / c; copy[k * 3 + 2] = b / c;
    });
    filled.forEach((i, k) => { const p = i * 4; data[p] = copy[k * 3]; data[p + 1] = copy[k * 3 + 1]; data[p + 2] = copy[k * 3 + 2]; });
  }
  return filled.length;
}

export function maskBBox(mask, W, H, pad = 8) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  return { x: Math.max(0, x0 - pad), y: Math.max(0, y0 - pad), w: Math.min(W, x1 + pad + 1) - Math.max(0, x0 - pad), h: Math.min(H, y1 + pad + 1) - Math.max(0, y0 - pad) };
}

// scale a mask from (sw, sh) to (dw, dh), nearest neighbour
export function scaleMask(mask, sw, sh, dw, dh) {
  const o = new Uint8Array(dw * dh);
  for (let y = 0; y < dh; y++) { const sy = Math.min(sh - 1, Math.floor((y * sh) / dh)); for (let x = 0; x < dw; x++) o[y * dw + x] = mask[sy * sw + Math.min(sw - 1, Math.floor((x * sw) / dw))]; }
  return o;
}
