// Studio pack images. AI poses (hands, cropped models) come from /api/scene with the product
// photo as reference. Product-only poses are drawn here with the real product cutout on a
// seamless color backdrop with hard flash shadows: exact label, no AI quota used.
import { FRAME_SIZES } from "../shared/frames";
import { getBackdrop, luminance } from "../shared/studio";
import { makeCutout, canvasOf, palette } from "./image";
import { viewInput } from "./views";
import { loadFonts, drawBrand, drawSerifHeadline } from "./text";

let cutCache = { file: null, cut: null };
async function cutoutFor(file) {
  if (cutCache.file !== file) cutCache = { file, cut: (await makeCutout(file)).canvas };
  return cutCache.cut;
}

// main product colors, used to pick backdrops with contrast
export async function productColors(file) {
  const p = palette(await cutoutFor(file));
  return [p.primary, p.accent];
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const shade = (hex, f) => { const c = rgb(hex).map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))); return `rgb(${c.join(",")})`; };
const rand = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// seamless paper sweep: key light upper left, floor slightly darker, gentle vignette
export function drawBackdrop(ctx, W, H, hex, horizon = 0.7) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(hex, 0.06)); g.addColorStop(horizon - 0.08, hex); g.addColorStop(horizon + 0.06, shade(hex, -0.1)); g.addColorStop(1, shade(hex, -0.2));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const key = ctx.createRadialGradient(W * 0.3, H * 0.28, 0, W * 0.3, H * 0.28, Math.max(W, H) * 0.75);
  key.addColorStop(0, "rgba(255,255,255,0.16)"); key.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = key; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.32)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // paper grain so flat colors do not band in video encodes
  const r = rand(W * 7 + H), n = Math.round((W * H) / 900);
  for (let i = 0; i < n; i++) { ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.035)"; ctx.fillRect(r() * W, r() * H, 2, 2); }
}

function silhouette(cut, alpha) {
  const c = canvasOf(cut.width, cut.height); const x = c.getContext("2d");
  x.drawImage(cut, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = `rgba(0,0,0,${alpha})`; x.fillRect(0, 0, c.width, c.height);
  return c;
}

function fit(cut, maxW, maxH) { const s = Math.min(maxW / cut.width, maxH / cut.height); return [cut.width * s, cut.height * s]; }

export function drawStudioPose(ctx, pose, cut, hex, W, H, seed = 1) {
  const r = rand(seed);
  const tilt = (r() - 0.5) * 10;
  ctx.save();
  if (pose === "hero") {
    drawBackdrop(ctx, W, H, hex, 0.78);
    const spot = ctx.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, Math.min(W, H) * 0.6);
    spot.addColorStop(0, "rgba(255,255,255,0.18)"); spot.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);
    const [pw, ph] = fit(cut, W * 0.72, H * 0.46);
    const cx = W / 2, cy = H * 0.54;
    // soft floor shadow well below: the product floats
    const sy = H * 0.86, sr = pw * 0.42;
    const g = ctx.createRadialGradient(cx, sy, 0, cx, sy, sr);
    g.addColorStop(0, "rgba(0,0,0,0.38)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.translate(cx, sy); ctx.scale(1, 0.12); ctx.translate(-cx, -sy); ctx.fillStyle = g; ctx.fillRect(cx - sr, sy - sr, sr * 2, sr * 2); ctx.restore();
    ctx.translate(cx, cy); ctx.rotate(((-8 + tilt) * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = pw * 0.06; ctx.shadowOffsetY = ph * 0.03;
    ctx.drawImage(cut, -pw / 2, -ph / 2, pw, ph);
  } else if (pose === "block") {
    drawBackdrop(ctx, W, H, hex, 0.62);
    const bw = W * 0.64, top = H * 0.66, depth = H * 0.035, bx = (W - bw) / 2;
    ctx.fillStyle = shade(hex, -0.16); ctx.fillRect(bx, top + depth, bw, H - top);
    ctx.fillStyle = shade(hex, 0.1);
    ctx.beginPath(); ctx.moveTo(bx, top + depth); ctx.lineTo(bx + bw, top + depth); ctx.lineTo(bx + bw - depth * 1.2, top); ctx.lineTo(bx + depth * 1.2, top); ctx.closePath(); ctx.fill();
    const lg = ctx.createLinearGradient(bx, 0, bx + bw, 0); lg.addColorStop(0, "rgba(255,255,255,0.08)"); lg.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = lg; ctx.fillRect(bx, top + depth, bw, H - top);
    const [pw, ph] = fit(cut, bw * 0.92, H * 0.48);
    const cx = W / 2, base = top + depth * 0.7;
    // hard flash shadow thrown back and to the right on the wall
    const sh = silhouette(cut, 0.26);
    ctx.save(); ctx.filter = `blur(${Math.max(2, W / 220)}px)`; ctx.drawImage(sh, cx - pw / 2 + pw * 0.2, base - ph * 1.04, pw * 1.04, ph * 1.04); ctx.restore();
    ctx.drawImage(cut, cx - pw / 2, base - ph, pw, ph);
  } else {
    // lean: tilted product with a long hard shadow across the floor
    drawBackdrop(ctx, W, H, hex, 0.66);
    const [pw, ph] = fit(cut, W * 0.66, H * 0.46);
    const cx = W * 0.44, base = H * 0.8, ang = (-12 + tilt * 0.5) * Math.PI / 180;
    const sh = silhouette(cut, 0.58);
    ctx.save(); ctx.translate(cx, base); ctx.transform(1, 0, -2.1, 0.42, 0, 0); ctx.scale(1, -1); ctx.filter = `blur(${Math.max(1.5, W / 360)}px)`;
    ctx.drawImage(sh, -pw / 2, 0, pw, ph); ctx.restore();
    ctx.translate(cx, base); ctx.rotate(ang);
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = pw * 0.03;
    ctx.drawImage(cut, -pw / 2, -ph, pw, ph);
  }
  ctx.restore();
}

const toBlob = (c, type = "image/png", q) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));

// Returns { image: Blob, model, mode } for one studio pose.
export async function generateStudioImage({ file, pose, poseAi, category, backdrop, format, product, seed, accessCode }) {
  const [W, H] = FRAME_SIZES[format];
  const bd = getBackdrop(backdrop);
  if (!poseAi) {
    const c = canvasOf(W, H);
    drawStudioPose(c.getContext("2d"), pose, await cutoutFor(file), bd.hex, W, H, seed);
    return { image: await toBlob(c), model: "browser", mode: "exact" };
  }
  const fd = new FormData();
  fd.set("pack", "studio"); fd.set("pose", pose); fd.set("category", category); fd.set("backdrop", backdrop);
  fd.set("format", format); fd.set("product", product); fd.set("seed", String(seed));
  fd.set("image", await viewInput(file), "product.png");
  const r = await fetch("/api/scene", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code; throw e; }
  return { image: await r.blob(), model: r.headers.get("X-Scene-Model") || "cloudflare", mode: "blend" };
}

// Ink for text on an image: dark text on light tops, white on dark ones.
function topInk(ctx, W, H) {
  const d = ctx.getImageData(0, 0, W, Math.round(H * 0.25)).data;
  let s = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 37) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
  return s / n / 255 > 0.62 ? "#161616" : "#ffffff";
}

// Adds the editorial text (brand line + serif headline) to a still. Returns a PNG blob.
export async function withHeadline(blob, { brand, headline, lang }) {
  await loadFonts();
  const bmp = await createImageBitmap(blob);
  const W = bmp.width, H = bmp.height, c = canvasOf(W, H), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  if (!brand && !headline) return toBlob(c);
  const ink = topInk(ctx, W, H), u = Math.min(W, H) / 1080;
  if (brand) drawBrand(ctx, { text: brand, x: W / 2, y: H * (lang === "ur" ? 0.045 : 0.055), px: Math.round(26 * u), lang, ink });
  if (headline) drawSerifHeadline(ctx, { text: headline, x: W / 2, y: H * (W > H ? 0.17 : lang === "ur" ? 0.135 : 0.12), px: Math.round((lang === "ur" ? 72 : 84) * u), lang, maxW: W * 0.82, ink });
  return toBlob(c);
}

export { luminance };
