// "Product lock": the AI makes only an empty scene, the browser places the real product cut-out into it.
// The product pixels are the customer's own photo, so shape, label and colour are always exact.
import { canvasOf } from "./image";

const toBlob = (c, type = "image/png", q) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export function stats(ctx, x, y, w, h) {
  const d = ctx.getImageData(Math.max(0, x | 0), Math.max(0, y | 0), Math.max(1, w | 0), Math.max(1, h | 0)).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  r /= n; g /= n; b /= n;
  return { r, g, b, lum: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 };
}

// tight bounding box of the non-transparent pixels, so empty margins in the cut-out do not shrink the product
export function trim(cut) {
  const x = cut.getContext("2d"), { width: w, height: h } = cut, d = x.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let i = 0; i < w; i += 2) if (d[(y * w + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return { x: 0, y: 0, w, h };
  return { x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 };
}

// place (from a template): { x: centre 0..1, base: bottom of the product 0..1, size: scale, tilt: degrees, float: gap above the floor 0..1 }
export async function compositeProduct(sceneBlob, cut, W, H, { seed = 1, variation = 0, place = null } = {}) {
  const rand = rng(seed || 7);
  const bmp = await createImageBitmap(sceneBlob);
  const c = canvasOf(W, H), x = c.getContext("2d", { willReadFrequently: true });
  const s = Math.max(W / bmp.width, H / bmp.height);
  x.imageSmoothingQuality = "high";
  x.drawImage(bmp, (W - bmp.width * s) / 2, (H - bmp.height * s) / 2, bmp.width * s, bmp.height * s);

  const box = trim(cut);
  const ar = box.w / box.h, portrait = H >= W;
  const P = place || {};
  let ph = H * (portrait ? 0.44 : 0.56) * (0.94 + rand() * 0.1) * (P.size || 1);
  let pw = ph * ar;
  const maxW = W * (portrait ? 0.62 : 0.42) * (P.size || 1);
  if (pw > maxW) { pw = maxW; ph = pw / ar; }
  const offs = [0, -0.14, 0.14, 0][variation % 4];
  const cx = (P.x != null ? W * P.x : W / 2 + W * offs) + (rand() - 0.5) * W * 0.03;
  const floorY = H * (P.base || (portrait ? 0.83 : 0.86));
  const gap = H * (P.float || 0), baseY = floorY - gap;            // floating products hover above their shadow
  const tilt = ((P.tilt || 0) * Math.PI) / 180;
  const px = cx - pw / 2, py = baseY - ph;

  const floor = stats(x, cx - pw * 0.7, baseY - ph * 0.15, pw * 1.4, H - baseY + ph * 0.1);
  const around = stats(x, cx - pw, py, pw * 2, ph);
  const dark = floor.lum < 0.35;
  const can = "filter" in x;

  // 1. soft cast shadow: the silhouette, squashed onto the floor and blurred
  const sil = canvasOf(Math.ceil(pw), Math.ceil(ph)), sx = sil.getContext("2d");
  sx.drawImage(cut, box.x, box.y, box.w, box.h, 0, 0, pw, ph);
  sx.globalCompositeOperation = "source-in"; sx.fillStyle = "#000"; sx.fillRect(0, 0, pw, ph);
  x.save();
  x.globalAlpha = (dark ? 0.35 : 0.22) * (gap ? 0.6 : 1);
  if (can) x.filter = `blur(${Math.max(4, ph * (gap ? 0.08 : 0.035))}px)`;
  // pivot at the base: flatten to a quarter height and lean it away from the key light (upper left)
  x.translate(cx, floorY); x.transform(1, 0, gap ? -0.2 : -0.9, gap ? 0.12 : 0.24, 0, 0);
  x.drawImage(sil, -pw / 2, -ph, pw, ph);
  x.restore();

  // 2. contact shadow right under the base
  x.save();
  const g = x.createRadialGradient(cx, floorY, 0, cx, floorY, pw * 0.6);
  const a = (dark ? 0.55 : 0.42) * (gap ? 0.45 : 1);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.45, `rgba(0,0,0,${a * 0.4})`); g.addColorStop(1, "rgba(0,0,0,0)");
  x.translate(cx, floorY); x.scale(1, Math.max(0.06, 0.12 * (pw / ph > 1 ? 0.6 : 1))); x.translate(-cx, -floorY);
  x.fillStyle = g; x.beginPath(); x.arc(cx, floorY, pw * 0.6, 0, Math.PI * 2); x.fill();
  x.restore();

  // 3. the product, gently matched to the scene light
  const prod = canvasOf(Math.ceil(pw), Math.ceil(ph)), pxc = prod.getContext("2d");
  const bright = Math.max(0.86, Math.min(1.08, 0.9 + around.lum * 0.22));
  if ("filter" in pxc) pxc.filter = `brightness(${bright.toFixed(3)}) saturate(${dark ? 0.96 : 1})`;
  pxc.drawImage(cut, box.x, box.y, box.w, box.h, 0, 0, pw, ph);
  pxc.filter = "none";
  // light wrap: a whisper of the surrounding colour on the product
  pxc.globalCompositeOperation = "source-atop";
  pxc.fillStyle = `rgba(${around.r | 0},${around.g | 0},${around.b | 0},0.07)`; pxc.fillRect(0, 0, pw, ph);
  // top-left key light, bottom shade, for depth
  const sh = pxc.createLinearGradient(0, 0, pw, ph);
  sh.addColorStop(0, "rgba(255,255,255,0.06)"); sh.addColorStop(0.6, "rgba(0,0,0,0)"); sh.addColorStop(1, `rgba(0,0,0,${dark ? 0.16 : 0.1})`);
  pxc.fillStyle = sh; pxc.fillRect(0, 0, pw, ph);
  if (tilt) { x.save(); x.translate(px + pw / 2, py + ph / 2); x.rotate(tilt); x.drawImage(prod, -pw / 2, -ph / 2); x.restore(); }
  else x.drawImage(prod, px, py);

  // 4. faint reflection on glossy or dark floors (only for a product standing upright on it)
  if (dark && !tilt && !gap) {
    x.save(); x.globalAlpha = 0.16; x.translate(0, baseY * 2); x.scale(1, -1);
    x.drawImage(prod, px, py, pw, ph);
    x.restore();
    const fade = x.createLinearGradient(0, baseY, 0, baseY + ph * 0.5);
    fade.addColorStop(0, `rgba(${floor.r | 0},${floor.g | 0},${floor.b | 0},0.2)`); fade.addColorStop(1, `rgba(${floor.r | 0},${floor.g | 0},${floor.b | 0},1)`);
    x.fillStyle = fade; x.fillRect(px - 4, baseY, pw + 8, ph * 0.5);
  }

  // 5. one shared film grain so the product and the scene read as one photo
  const n = canvasOf(160, 160), nx = n.getContext("2d"), id = nx.createImageData(160, 160);
  for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (rand() - 0.5) * 60; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 14; }
  nx.putImageData(id, 0, 0);
  x.save(); x.globalCompositeOperation = "overlay"; x.fillStyle = x.createPattern(n, "repeat"); x.fillRect(0, 0, W, H); x.restore();
  const blob = await toBlob(c, "image/jpeg", 0.93);
  // where the product went (rotated bounds), for cover layouts
  const hw = (Math.abs(Math.cos(tilt)) * pw + Math.abs(Math.sin(tilt)) * ph) / 2, hh = (Math.abs(Math.sin(tilt)) * pw + Math.abs(Math.cos(tilt)) * ph) / 2, my = py + ph / 2;
  blob.productBox = [Math.max(0, (cx - hw) / W), Math.max(0, (my - hh) / H), Math.min(1, (cx + hw) / W), Math.min(1, (my + hh) / H)];
  return blob;
}
