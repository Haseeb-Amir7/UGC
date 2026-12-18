// Still ad images from creative frames. In "exact" mode the real product cutout is composited
// onto the AI scene, so the label and shape stay exactly as photographed.
import { getFrame, FRAME_SIZES } from "../shared/frames";
import { makeCutout, canvasOf } from "./image";
import { viewInput } from "./views";

let cutCache = { file: null, cut: null };
async function cutoutFor(file) {
  if (cutCache.file !== file) cutCache = { file, cut: (await makeCutout(file)).canvas };
  return cutCache.cut;
}

function lightOf(bg) {
  // average color of the scene, used to tint the product's shadow and match warmth
  const c = canvasOf(16, 16); const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(bg, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data;
  let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4; return [r / n, g / n, b / n];
}

export async function composite(sceneBmp, cut, frame, format) {
  const [W, H] = FRAME_SIZES[format];
  const c = canvasOf(W, H); const ctx = c.getContext("2d");
  const s = Math.max(W / sceneBmp.width, H / sceneBmp.height);
  ctx.drawImage(sceneBmp, (W - sceneBmp.width * s) / 2, (H - sceneBmp.height * s) / 2, sceneBmp.width * s, sceneBmp.height * s);
  const [cx, cy, hf, rot] = frame.layout[format];
  let ph = hf * H, pw = (ph * cut.width) / cut.height;
  if (pw > W * 0.8) { pw = W * 0.8; ph = (pw * cut.height) / cut.width; }
  const x = cx * W, y = cy * H;
  const [r, g, b] = lightOf(sceneBmp);
  // soft contact shadow tinted by the scene
  const sy = y + ph / 2 - ph * 0.02, sr = pw * 0.55;
  const grd = ctx.createRadialGradient(x, sy, 0, x, sy, sr);
  grd.addColorStop(0, `rgba(${r * 0.25},${g * 0.25},${b * 0.25},0.5)`); grd.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save(); ctx.translate(x, sy); ctx.scale(1, 0.14); ctx.translate(-x, -sy); ctx.fillStyle = grd; ctx.fillRect(x - sr, sy - sr, sr * 2, sr * 2); ctx.restore();
  // product with a gentle drop shadow
  ctx.save(); ctx.translate(x, y); ctx.rotate((rot * Math.PI) / 180);
  ctx.shadowColor = `rgba(${r * 0.2},${g * 0.2},${b * 0.2},0.35)`; ctx.shadowBlur = pw * 0.08; ctx.shadowOffsetY = ph * 0.02;
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(cut, -pw / 2, -ph / 2, pw, ph); ctx.restore();
  return c;
}

const toBlob = (c) => (c.convertToBlob ? c.convertToBlob({ type: "image/png" }) : new Promise((r) => c.toBlob(r, "image/png")));

// Returns { image: Blob (final ad image), scene: Blob|null (scene without product, usable as video background), mode, model }
export async function generateFrameImage({ file, frameId, mode, format, product, seed, accessCode }) {
  const frame = getFrame(frameId);
  const fd = new FormData();
  fd.set("frame", frameId); fd.set("mode", mode); fd.set("format", format); fd.set("product", product); fd.set("seed", String(seed));
  if (mode === "blend") fd.set("image", await viewInput(file), "product.png");
  const r = await fetch("/api/scene", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code; throw e; }
  const sceneBlob = await r.blob();
  const model = r.headers.get("X-Scene-Model") || "cloudflare";
  if (mode === "blend") return { image: sceneBlob, scene: null, mode, model };
  const bmp = await createImageBitmap(sceneBlob);
  const out = await composite(bmp, await cutoutFor(file), frame, format);
  return { image: await toBlob(out), scene: sceneBlob, mode, model };
}
