// On-screen text drawn with the browser's own shaping engine (HarfBuzz in Chrome), so Urdu
// Nastaliq and Hindi Devanagari join correctly. Latin font comes first in the stack, so product
// names in Latin keep proper spacing inside Urdu sentences.

const FONT_FILES = {
  "UGC Latin": ["/fonts/NotoSans-Black.ttf", {}],
  "UGC Urdu": ["/fonts/NotoNastaliqUrdu-Bold.ttf", { sizeAdjust: "135%" }],
  "UGC Hindi": ["/fonts/NotoSansDevanagari-Bold.ttf", { sizeAdjust: "108%" }],
  "UGC Serif": ["/fonts/PlayfairDisplay-SemiBold.woff2", {}],
  "UGC Serif Italic": ["/fonts/PlayfairDisplay-SemiBoldItalic.woff2", {}],
  "UGC Serif Black": ["/fonts/PlayfairDisplay-Black.woff2", {}],
  "UGC Serif Black Italic": ["/fonts/PlayfairDisplay-BlackItalic.woff2", {}],
  "UGC Serif Hindi": ["/fonts/NotoSerifDevanagari-SemiBold.woff2", { sizeAdjust: "104%" }],
  "UGC Sans": ["/fonts/Inter-SemiBold.woff2", {}],
  "UGC Condensed": ["/fonts/Anton.woff2", {}],
  "UGC Script": ["/fonts/Allura.woff2", {}],
};
let fontsReady = null;
export function loadFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all(Object.entries(FONT_FILES).map(async ([family, [url, desc]]) => {
      const f = new FontFace(family, `url(${url})`, desc);
      await f.load();
      (typeof document !== "undefined" ? document.fonts : self.fonts).add(f);
    }));
  }
  return fontsReady;
}

export const fontStack = (lang) => (lang === "ur" ? `"UGC Latin", "UGC Urdu"` : lang === "hi" ? `"UGC Latin", "UGC Hindi"` : `"UGC Latin"`);

const serifStack = (lang) => (lang === "ur" ? `"UGC Serif", "UGC Urdu"` : lang === "hi" ? `"UGC Serif", "UGC Serif Hindi"` : `"UGC Serif"`);
const sansStack = (lang) => (lang === "ur" ? `"UGC Sans", "UGC Urdu"` : lang === "hi" ? `"UGC Sans", "UGC Hindi"` : `"UGC Sans"`);

export function chunkCaptions(text, keep = []) {
  const NB = " ";
  let t = text;
  for (const k of keep) if (k && k.includes(" ")) t = t.split(k).join(k.replace(/ /g, NB));
  const words = t.trim().split(/[ \t\n]+/).filter(Boolean);
  const chunks = [];
  let cur = [];
  for (const w of words) {
    if (cur.length && (cur.length >= 3 || [...cur, w].join(" ").length > 22)) { chunks.push(cur.join(" ")); cur = []; }
    cur.push(w);
  }
  if (cur.length) chunks.push(cur.join(" "));
  return chunks; // product names keep their non-breaking spaces, so line wrapping never splits them
}

export function timedChunks(text, start, dur, keep) {
  const chunks = chunkCaptions(text, keep);
  const weights = chunks.map((c) => Math.max(2, c.length));
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  return chunks.map((c, i) => { const d = (dur * weights[i]) / total; const o = [t, t + d, c]; t += d; return o; });
}

function wrap(ctx, text, maxW) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const tryL = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(tryL).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

function setup(ctx, lang, px) {
  ctx.font = `900 ${px}px ${fontStack(lang)}`;
  ctx.direction = lang === "ur" ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
}

export function drawCaption(ctx, { text, x, y, px, lang, maxW, age }) {
  const pop = Math.min(1, age / 0.11);
  const s = 0.82 + 0.18 * (1 - (1 - pop) ** 3);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  setup(ctx, lang, px);
  const lines = wrap(ctx, text, maxW);
  const lh = px * (lang === "ur" ? 1.55 : 1.18);
  ctx.lineJoin = "round"; ctx.miterLimit = 2;
  lines.forEach((l, i) => {
    const ly = (i - (lines.length - 1) / 2) * lh;
    ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = px * 0.12; ctx.shadowOffsetY = px * 0.05;
    ctx.strokeStyle = "#111"; ctx.lineWidth = px * 0.16; ctx.strokeText(l, 0, ly);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#fff"; ctx.fillText(l, 0, ly);
  });
  ctx.restore();
}

export function drawHeadline(ctx, { text, x, y, px, lang, maxW, age }) {
  const a = Math.min(1, age / 0.12);
  const s = 0.9 + 0.1 * Math.min(1, age / 0.18);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  setup(ctx, lang, px);
  const lines = wrap(ctx, text, maxW);
  lines.forEach((l, i) => {
    const ly = (i - (lines.length - 1) / 2) * px * 1.15;
    ctx.lineJoin = "round"; ctx.strokeStyle = "#111"; ctx.lineWidth = px * 0.12; ctx.strokeText(l, 0, ly);
    ctx.fillStyle = "#fff"; ctx.fillText(l, 0, ly);
  });
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

export function drawTag(ctx, { text, x, y, px, lang, bg, age }) {
  ctx.save(); ctx.globalAlpha = Math.min(1, age / 0.1);
  setup(ctx, lang, px);
  const tw = ctx.measureText(text).width;
  const h = px * (lang === "ur" ? 2.0 : 1.7);
  ctx.fillStyle = bg; roundRect(ctx, x - tw / 2 - px * 0.7, y - h / 2, tw + px * 1.4, h, px * 0.35);
  ctx.fillStyle = "#fff"; ctx.fillText(text, x, y + (lang === "ur" ? px * 0.1 : 0));
  ctx.restore();
}

export function drawCta(ctx, { text, x, y, px, lang, accent, ink, age, W }) {
  const e = age < 0.45 ? (() => { const u = age / 0.45 - 1; return u * u * (2.4 * u + 1.4) + 1; })() : 1;
  ctx.save();
  setup(ctx, lang, px);
  const tw = ctx.measureText(text).width;
  const w = Math.min(W * 0.86, tw + px * 1.8) * Math.max(0.01, e);
  const h = px * (lang === "ur" ? 2.2 : 1.9);
  ctx.globalAlpha = Math.min(1, age / 0.15);
  ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = px * 0.4; ctx.shadowOffsetY = px * 0.12;
  ctx.fillStyle = accent; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.shadowColor = "transparent";
  if (age > 0.12) { ctx.globalAlpha = Math.min(1, (age - 0.12) / 0.15); ctx.fillStyle = ink; ctx.fillText(text, x, y + (lang === "ur" ? px * 0.12 : 0)); }
  ctx.restore();
}

// ---- editorial style: small tracked brand line, one serif headline, light captions, thin CTA ----
function spaced(ctx, text, x, y, em) {
  if (!em || !("letterSpacing" in ctx)) { ctx.fillText(text, x, y); return; }
  ctx.letterSpacing = `${em}px`; ctx.fillText(text, x + em / 2, y); ctx.letterSpacing = "0px";
}

export function drawBrand(ctx, { text, x, y, px, lang, ink, alpha = 1 }) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `600 ${px}px ${sansStack(lang)}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.direction = lang === "ur" ? "rtl" : "ltr"; ctx.fillStyle = ink;
  const latin = /[a-z]/i.test(text);
  spaced(ctx, latin ? text.toUpperCase() : text, x, y, latin ? px * 0.18 : 0);
  ctx.restore();
}

export function drawSerifHeadline(ctx, { text, x, y, px, lang, maxW, ink, age = 9 }) {
  const a = Math.min(1, age / 0.35), rise = (1 - Math.min(1, age / 0.45)) ** 3 * px * 0.35;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `600 ${px}px ${serifStack(lang)}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.direction = lang === "ur" ? "rtl" : "ltr";
  const lines = wrap(ctx, text, maxW);
  const lh = px * (lang === "ur" ? 1.6 : 1.12);
  ctx.shadowColor = ink === "#ffffff" ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.0)"; ctx.shadowBlur = px * 0.25;
  ctx.fillStyle = ink;
  lines.forEach((l, i) => ctx.fillText(l, x, y + rise + (i - (lines.length - 1) / 2) * lh));
  ctx.restore();
  return lines.length * lh;
}

export function drawLightCaption(ctx, { text, x, y, px, lang, maxW, age }) {
  const a = Math.min(1, age / 0.12);
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `600 ${px}px ${sansStack(lang)}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.direction = lang === "ur" ? "rtl" : "ltr";
  const lines = wrap(ctx, text, maxW);
  const lh = px * (lang === "ur" ? 1.6 : 1.22);
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = px * 0.35; ctx.shadowOffsetY = px * 0.04;
  ctx.fillStyle = "#ffffff";
  lines.forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh));
  ctx.restore();
}

export function drawOutlineCta(ctx, { text, x, y, px, lang, age, W }) {
  const a = Math.min(1, age / 0.3);
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `600 ${px}px ${sansStack(lang)}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.direction = lang === "ur" ? "rtl" : "ltr";
  const label = lang === "en" ? text.toUpperCase() : text;
  const em = lang === "en" ? px * 0.12 : 0;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${em}px`;
  const tw = ctx.measureText(label).width;
  const w = Math.min(W * 0.8, tw + px * 2.6), h = px * (lang === "ur" ? 2.5 : 2.3);
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = px * 0.5;
  ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.5, px * 0.07); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.fillText(label, x + em / 2, y + (lang === "ur" ? px * 0.12 : 0));
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.restore();
}
