// Ad variants: turns each AI photo into several ready-to-post ad assets in the browser (no AI call, unlimited).
// Only reframes, colour grades and copy overlays, so the product in the photo is never redrawn or altered.
import { canvasOf } from "./image";

const toBlob = (c, type = "image/jpeg", q = 0.93) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const RATIO = { "1:1": 1, "4:5": 0.8, "9:16": 0.5625, "16:9": 16 / 9, "3:2": 1.5 };

// colour matrices applied per pixel (works in every browser, unlike ctx.filter on OffscreenCanvas)
const GRADES = {
  warm: (r, g, b) => [r * 1.06 + 8, g * 1.01 + 3, b * 0.9],
  cool: (r, g, b) => [r * 0.93, g * 1.0 + 2, b * 1.08 + 8],
  film: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [(r * 0.85 + l * 0.15) * 0.88 + 22, (g * 0.85 + l * 0.15) * 0.88 + 20, (b * 0.85 + l * 0.15) * 0.86 + 24]; },
  mono: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; const c = (l - 128) * 1.12 + 128; return [c, c, c]; },
  punch: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [l + (r - l) * 1.25, l + (g - l) * 1.25, l + (b - l) * 1.25].map((v) => (v - 128) * 1.08 + 128); },
};

// crop box of ratio `to` inside a WxH image, `zoom` >1 tightens around the centre (biased slightly up, where faces sit)
function box(W, H, to, zoom = 1) {
  let w = W, h = W / to;
  if (h > H) { h = H; w = H * to; }
  w /= zoom; h /= zoom;
  return { x: (W - w) / 2, y: Math.max(0, Math.min(H - h, (H - h) * 0.42)), w, h };
}

const RECIPES = [
  { id: "sq", label: "Feed square 1:1", ratio: "1:1" },
  { id: "story", label: "Story 9:16", ratio: "9:16" },
  { id: "warm", label: "Warm grade", grade: "warm" },
  { id: "film", label: "Film matte", grade: "film" },
  { id: "tight", label: "Tight crop", zoom: 1.28 },
  { id: "cool", label: "Cool grade", grade: "cool" },
  { id: "copy", label: "With headline", copy: true },
  { id: "punch", label: "Punchy colour", grade: "punch" },
  { id: "sqcopy", label: "Square with headline", ratio: "1:1", copy: true },
  { id: "mono", label: "Black and white", grade: "mono" },
  { id: "storywarm", label: "Story warm", ratio: "9:16", grade: "warm" },
  { id: "tightfilm", label: "Tight film", zoom: 1.28, grade: "film" },
];
export const MAX_VARIANTS = RECIPES.length;

async function one(bmp, srcAspect, rec, copy) {
  const W = bmp.width, H = bmp.height;
  const to = RATIO[rec.ratio || srcAspect] || W / H;
  const b = box(W, H, to, rec.zoom || 1);
  // output keeps the source resolution on its long side, capped so a 9:16 from a 4:5 is not upscaled
  const scale = Math.min(1, 1600 / Math.max(b.w, b.h)) * (rec.zoom ? Math.min(rec.zoom, 1.25) : 1);
  const c = canvasOf(Math.round(b.w * scale), Math.round(b.h * scale)), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
  if (rec.grade) {
    const f = GRADES[rec.grade], img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const [r, g, bl] = f(d[i], d[i + 1], d[i + 2]); d[i] = r; d[i + 1] = g; d[i + 2] = bl; }
    ctx.putImageData(img, 0, 0);
  }
  let blob = await toBlob(c);
  if (rec.copy && copy?.headline) {
    const { withHeadline } = await import("./studio");
    blob = await withHeadline(blob, { brand: copy.brand, headline: copy.headline, lang: "en" });
  }
  return { blob, label: rec.label, aspect: rec.ratio || srcAspect };
}

// -> [{ blob, label, aspect }] up to n variants of one photo
export async function adVariants(blob, { n = 4, aspect = "4:5", copy } = {}) {
  const bmp = await createImageBitmap(blob);
  const list = RECIPES.filter((r) => (!r.copy || copy?.headline) && !(r.ratio && r.ratio === aspect && !r.grade && !r.copy)).slice(0, n);
  const out = [];
  for (const rec of list) out.push(await one(bmp, aspect, rec, copy));
  return out;
}

// stretch-free cover fit to the exact output size (engines do not all honour the requested size)
export async function coverFit(blob, W, H) {
  const bmp = await createImageBitmap(blob);
  if (Math.abs(bmp.width / bmp.height - W / H) < 0.01) return blob;
  const b = box(bmp.width, bmp.height, W / H);
  const c = canvasOf(W, H), ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, b.x, b.y, b.w, b.h, 0, 0, W, H);
  return toBlob(c, "image/png");
}
