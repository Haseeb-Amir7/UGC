// Drawing kit shared by every video template. Everything is plain canvas 2D, so the same code
// runs the gallery previews, the editor preview and the final MP4 export.

const FILES = {
  "LT Black": "/fonts/ArchivoBlack.woff2", "LT Cond": "/fonts/Anton.woff2", "LT Sans": "/fonts/Inter-SemiBold.woff2",
  "LT Serif": "/fonts/InstrumentSerif.woff2", "LT SerifI": "/fonts/InstrumentSerif-Italic.woff2",
  "LT Hand": "/fonts/Caveat.woff2", "LT Mono": "/fonts/JetBrainsMono.woff2",
};
const EXTRA = { "LT Urdu": ["/fonts/NotoNastaliqUrdu-Bold.ttf", /[\u0600-\u06ff]/, { sizeAdjust: "82%" }], "LT Hindi": ["/fonts/NotoSansDevanagari-Bold.ttf", /[\u0900-\u097f]/, {}] };
const loads = {};
const load = (fam, url, d = {}) => (loads[fam] ||= new FontFace(fam, `url(${url})`, d).load().then((f) => document.fonts.add(f)).catch(() => { delete loads[fam]; }));
export const loadFonts = (sample = "") => Promise.all([
  ...Object.entries(FILES).map(([f, u]) => load(f, u)),
  ...Object.entries(EXTRA).filter(([, [, re]]) => re.test(sample)).map(([f, [u, , d]]) => load(f, u, d)),
]);
export const isRtl = (s) => /[\u0600-\u06ff]/.test(s || "");
export const font = (fam, px) => `${px.toFixed(1)}px "LT ${fam}", "LT Urdu", "LT Hindi", sans-serif`;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, d) => clamp((t - a) / d);                    // 0..1 progress of a move that starts at a
export const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
export const outCubic = (x) => 1 - (1 - x) ** 3;
export const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const inOutExpo = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2);
export const outBack = (x, s = 1.5) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
export const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export function inkOn(hex) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#0b0b0a" : "#ffffff"; }

// cover-fit a photo or video frame into a box. z = zoom, fx/fy = which part to keep (0..1)
export function pic(g, m, x, y, w, h, { z = 1, fx = 0.5, fy = 0.5 } = {}) {
  if (!m) { g.fillStyle = "#26261f"; g.fillRect(x, y, w, h); return; }
  const s = Math.max(w / m.w, h / m.h) * Math.max(1, z), sw = w / s, sh = h / s;
  try { g.drawImage(m.el, (m.w - sw) * clamp(fx), (m.h - sh) * clamp(fy), sw, sh, x, y, w, h); } catch { /* frame not ready */ }
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
export function clip(g, fn, draw) { g.save(); fn(); g.clip(); draw(); g.restore(); }
export const track = (g, em, px) => { if ("letterSpacing" in g) g.letterSpacing = `${(em * px).toFixed(2)}px`; };

// biggest size at which the text fits the width
export function fit(g, text, fam, maxW, maxPx, em = 0) {
  g.font = font(fam, 100); track(g, em, 100);
  const w = g.measureText(text || " ").width || 1;
  return Math.min(maxPx, (100 * maxW) / w);
}
export function wrap(g, text, maxW) {
  const out = []; let cur = "";
  for (const w of String(text || "").split(/\s+/).filter(Boolean)) { const n = cur ? `${cur} ${w}` : w; if (cur && g.measureText(n).width > maxW) { out.push(cur); cur = w; } else cur = n; }
  if (cur) out.push(cur); return out;
}
// shrink until the wrapped text fits both the width and a number of lines
export function block(g, text, fam, maxW, maxPx, maxLines, em = 0) {
  let px = maxPx, lines = [];
  for (let k = 0; k < 14; k++) { g.font = font(fam, px); track(g, em, px); lines = wrap(g, text, maxW); if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW * 1.001)) break; px *= 0.9; }
  return { px, lines };
}
// one line of text rising out of its own baseline
export function rise(g, text, x, y, px, k) {
  if (k <= 0) return;
  if (isRtl(text)) { const e = outExpo(k); g.save(); g.globalAlpha *= Math.min(1, k * 2.5); g.fillText(text, x, y + (1 - e) * px * 0.4); g.restore(); return; } // Nastaliq hangs far below the line: never clip it
  const w = g.measureText(text).width, a = g.textAlign, x0 = a === "center" ? x - w / 2 : a === "right" ? x - w : x;
  g.save(); g.beginPath(); g.rect(x0 - px * 0.2, y - px * 1.05, w + px * 0.4, px * 1.42); g.clip(); g.fillText(text, x, y + (1 - outExpo(k)) * px * 1.3); g.restore();
}
// letters rising one after another
export function letters(g, text, x, y, px, t, { each = 0.035, dur = 0.7, align = "left" } = {}) {
  if (isRtl(text)) { g.textAlign = align; rise(g, text, x, y, px, clamp(t / dur)); return; }
  const w = g.measureText(text).width; let cx = align === "center" ? x - w / 2 : x; g.textAlign = "left";
  g.save(); g.beginPath(); g.rect(cx - px * 0.2, y - px * 1.05, w + px * 0.4, px * 1.35); g.clip();
  const chars = [...text]; let pre = "";
  chars.forEach((c, i) => { const k = outExpo(clamp((t - i * each) / dur)); g.fillText(c, cx + g.measureText(pre).width, y + (1 - k) * px * 1.3); pre += c; });
  g.restore();
}

let NOISE = null;
export function grain(S, a = 0.07) {
  if (!NOISE) NOISE = [0, 1, 2].map(() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; });
  const { g, W, H, t } = S, f = Math.floor(t * 18), n = NOISE[f % 3], s = 256 * Math.max(1, S.u * 1.4);
  g.save(); g.globalAlpha = a; g.globalCompositeOperation = "overlay";
  for (let y = -rnd(f) * s; y < H; y += s) for (let x = -rnd(f, 1) * s; x < W; x += s) g.drawImage(n, x, y, s, s);
  g.restore();
}
export function shade(S, y0, y1, a = 0.7, color = "0,0,0") { const { g, W } = S, d = g.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, `rgba(${color},0)`); d.addColorStop(1, `rgba(${color},${a})`); g.fillStyle = d; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
export function vignette(S, a = 0.5) { const { g, W, H } = S, d = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); d.addColorStop(0, "rgba(0,0,0,0)"); d.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = d; g.fillRect(0, 0, W, H); }
export function pill(S, text, cx, y, px, bg, fg, k = 1) {
  const { g } = S; if (k <= 0) return; g.save(); g.font = font("Sans", px); track(g, -0.01, px); const w = g.measureText(text).width + px * 1.9, h = px * 2.3;
  g.translate(cx, y + h / 2); g.scale(outBack(k), outBack(k)); rr(g, -w / 2, -h / 2, w, h, h); g.fillStyle = bg; g.fill(); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 0, px * 0.04); g.restore();
}

// words [{w,s,e}] -> caption chunks, broken at pauses, sentence ends and a word limit
export function chunk(words, max = 3, maxChars = 18) {
  const out = []; let cur = [];
  const push = () => { if (cur.length) { out.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; } };
  for (const w of words) {
    const p = cur[cur.length - 1];
    if (p && (cur.length >= max || w.s - p.e > 0.5 || /[.!?۔؟।]$/.test(p.w) || (cur.length > 1 && /[,،;:]$/.test(p.w)) || [...cur, w].map((x) => x.w).join(" ").length > maxChars)) push();
    cur.push(w);
  }
  push();
  out.forEach((c, i) => { c.end = out[i + 1] ? Math.min(out[i + 1].s, c.e + 0.7) : c.e + 0.6; });
  return out;
}
const CH = new WeakMap();
export function chunkAt(S, max, chars) {
  let m = CH.get(S.words); if (!m) CH.set(S.words, (m = {})); const key = `${max}-${chars}`, list = (m[key] ||= chunk(S.words, max, chars));
  let i = -1; for (let k = 0; k < list.length; k++) if (S.t >= list[k].s - 0.04) i = k;
  return { list, i, c: i >= 0 && S.t < list[i].end ? list[i] : null };
}
