// node tests/cleanup-core.mjs : stamps known watermarks on images, checks detection + removal error
import sharp from "sharp";
import { detectImage, detectVideo, maskFromBoxes, inpaint, maskBBox } from "../lib/cleanup/core.js";
const OUT = process.env.OUT || "/tmp/cleanup"; await import("fs").then((f) => f.mkdirSync(OUT, { recursive: true }));
const wm = (W, H, x, y, text, size) => Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><text x="${x}" y="${y}" font-family="DejaVu Sans" font-weight="700" font-size="${size}" fill="white" fill-opacity=".75" stroke="black" stroke-opacity=".35" stroke-width="1.2">${text}</text></svg>`);
const raw = async (s) => { const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8ClampedArray(data), width: info.width, height: info.height }; };
const save = (img, f) => sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: 4 } }).png().toFile(`${OUT}/${f}`);
const iou = (a, b) => { const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h); const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0); return i / (b.w * b.h); };
const err = (a, b, r) => { let s = 0, n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const p = (y * a.width + x) * 4; s += Math.abs(a.data[p] - b.data[p]) + Math.abs(a.data[p + 1] - b.data[p + 1]) + Math.abs(a.data[p + 2] - b.data[p + 2]); n += 3; } return s / n; };
const results = [];
// textured background: smooth gradient + noise + a "product" circle
const W = 900, H = 1100;
const bg = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9b79c"/><stop offset="1" stop-color="#6f5d48"/></linearGradient><filter id="n"><feTurbulence baseFrequency=".9" numOctaves="2"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .12 0"/></filter></defs><rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" filter="url(#n)"/><circle cx="450" cy="520" r="210" fill="#2b2b2e"/><rect x="390" y="300" width="120" height="80" rx="12" fill="#e8e2d6"/></svg>`);
const cases = [
  { name: "fixture-serum", base: sharp("fixtures/serum.jpg").resize(900, 1100, { fit: "cover" }) },
  { name: "textured", base: sharp(bg) },
];
for (const c of cases) {
  const clean = await raw(c.base.clone());
  const stamp = { x: 560, y: 1020, text: "© SAMPLE STUDIO", size: 34 };
  const marked = await raw(sharp(await c.base.clone().png().toBuffer()).composite([{ input: wm(W, H, stamp.x, stamp.y, stamp.text, stamp.size) }]));
  const truth = { x: 556, y: 985, w: 320, h: 45 };
  const boxes = detectImage(marked);
  const hit = boxes.findIndex((b) => iou(b, truth) > 0.5);
  const work = { ...marked, data: new Uint8ClampedArray(marked.data) };
  const mask = maskFromBoxes(work, hit >= 0 ? [boxes[hit]] : [truth]);
  inpaint(work, mask, 6);
  await save(marked, `${c.name}-before.png`); await save(work, `${c.name}-after.png`);
  results.push({ case: c.name, detectedRank: hit, boxes: boxes.length, errBefore: +err(marked, clean, truth).toFixed(1), errAfter: +err(work, clean, truth).toFixed(1) });
}
// video: background pans, watermark stays
const base = await raw(sharp(bg).resize(480, 600));
const frames = [];
for (let k = 0; k < 10; k++) {
  const shifted = await raw(sharp(bg).extract({ left: k * 30, top: k * 20, width: 540, height: 675 }).resize(480, 600).composite([{ input: wm(480, 600, 20, 40, "@brand.tv", 26) }]));
  frames.push(shifted);
}
const v = detectVideo(frames);
const vtruth = { x: 18, y: 18, w: 130, h: 30 };
const vb = maskBBox(v.mask, 480, 600);
results.push({ case: "video-static-overlay", moving: +v.moving.toFixed(2), boxes: v.boxes.length, topBoxHit: v.boxes.findIndex((b) => iou(b, vtruth) > 0.4), maskBBox: vb });
console.log(JSON.stringify(results, null, 1));
const fail = results.some((r) => (r.detectedRank !== undefined && (r.detectedRank < 0 || r.errAfter > r.errBefore * 0.45)) || (r.topBoxHit !== undefined && r.topBoxHit < 0));
process.exit(fail ? 1 : 0);
