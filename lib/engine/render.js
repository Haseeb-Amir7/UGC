// Frame compositor: background camera move, contact shadow, real product cutout with motion,
// text overlays. Each frame goes straight to the WebCodecs encoder (one encode, no re-encoding).
import { ASPECTS, OVERSCAN, layout, fitHeight, positions, sceneMotion } from "./layout";
import { drawCaption, drawHeadline, drawTag, drawCta, drawBrand, drawSerifHeadline, drawLightCaption, drawOutlineCta } from "./text";
import { canvasOf } from "./image";

const easeInOut = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function drawFrame(ctx, t, { scenes, backgrounds, cut, aspect, W, H, lang, pal, events, base }) {
  const si = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end) === -1 ? scenes.length - 1 : scenes.findIndex((s) => t >= s.start && t < s.end));
  const s = scenes[si];
  const dur = s.end - s.start, tl = t - s.start, u = Math.min(1, Math.max(0, tl / dur));
  const m = sceneMotion(s.purpose, u, tl);
  if (s.images?.length) {
    const light = drawGallery(ctx, s, tl, dur, W, H);
    drawText(ctx, t, { events, base, lang, pal, W, topInk: light ? "#161616" : "#ffffff" });
    return { si };
  }
  const bg = backgrounds[si];
  // camera: zoom around centre of the overscanned background, plus pan
  const z = m.zoom, bw = bg.width * z, bh = bg.height * z;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, (W - bw) / 2 + m.panX * W, (H - bh) / 2 + m.panY * H, bw, bh);

  const [cx, cy] = layout(aspect, s.purpose);
  const pcx = (cx + m.dx) * W, pcy = (cy + m.dy) * H;
  const size = (img) => { const ph = fitHeight(aspect, s.purpose, W, H, img.width, img.height) * m.scale; return [(ph * img.width) / img.height, ph]; };

  // which product view(s) are on screen: a scene can turn the product through several angles
  const seq = s.seq && s.seq.length > 1 ? s.seq : [{ cut }];
  const segDur = dur / seq.length;
  const k = Math.min(seq.length - 1, Math.floor(tl / segDur));
  const p = (tl - k * segDur) / segDur;
  const e = k < seq.length - 1 ? easeInOut(Math.min(1, Math.max(0, (p - 0.55) / 0.45))) : 0;
  const cur = seq[k], nxt = seq[k + 1];
  const [pw, ph] = size(cur.cut);

  // contact shadow
  const sy = pcy + ph / 2 - ph * 0.02, sr = pw * 0.48;
  const g = ctx.createRadialGradient(pcx, sy, 0, pcx, sy, sr);
  g.addColorStop(0, "rgba(0,0,0,0.42)"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save(); ctx.translate(pcx, sy); ctx.scale(1, 0.16); ctx.translate(-pcx, -sy);
  ctx.fillStyle = g; ctx.fillRect(pcx - sr, sy - sr, sr * 2, sr * 2); ctx.restore();

  // product (real pixels; AI views only when the user approved them)
  const draw = (img, sx, sy2, ox, oy, alpha) => {
    if (alpha <= 0.001) return;
    const [w, h] = size(img);
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(pcx + ox, pcy + oy); ctx.rotate((m.rot * Math.PI) / 180); ctx.scale(sx, sy2);
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  };
  // turntable turn: the current view narrows edge-on, then the next view opens up (no double image)
  if (!nxt || e === 0) draw(cur.cut, 1, 1, 0, 0, 1);
  else {
    const first = e < 0.5;
    const f = Math.max(0.06, Math.abs(Math.cos(e * Math.PI)));
    const img = first ? cur.cut : nxt.cut;
    const shift = (first ? -e : 1 - e) * 0.12;
    if (nxt.axis === "v") draw(img, 1, f, 0, (nxt.dir || 1) * shift * ph, 1);
    else draw(img, f, 1, shift * pw, 0, 1);
  }

  drawText(ctx, t, { events, base, lang, pal, W });
  return { si };
}

// Photo-led scenes. Each image is split into subject and background (2.5D): the subject pushes in
// faster than the background, so a still photo moves like a camera shot. Images change on hard
// cuts with a short punch-in, like a fast edit.
const easeOut = (u) => 1 - (1 - u) ** 3;
function drawGallery(ctx, s, tl, dur, W, H) {
  const imgs = s.images, n = imgs.length;
  const seg = dur / n;
  const k = Math.min(n - 1, Math.floor(tl / seg));
  const p = Math.min(1, (tl - k * seg) / seg);
  const idx = (s.imageOffset || 0) + k;
  const { img, layer, light } = imgs[k].img ? imgs[k] : { img: imgs[k], layer: null, light: false };
  const punch = idx === 0 ? 0 : 0.05 * (1 - easeOut(Math.min(1, (tl - k * seg) / 0.22)));
  const zIn = idx % 2 === 0;
  const base = Math.max(W / img.width, H / img.height) * 1.02;
  const ax = layer ? layer.cx : 0.5, ay = layer ? Math.min(0.62, Math.max(0.38, layer.cy)) : 0.5;
  const drift = layer ? 0 : (idx % 3 === 0 ? 1 : idx % 3 === 1 ? -1 : 0) * 0.02 * W * (p - 0.5);
  // the anchor (subject centre) stays put on screen while everything scales around it
  const Sx = W / 2 + (ax - 0.5) * img.width * base, Sy = H / 2 + (ay - 0.5) * img.height * base;
  const place = (src, z) => {
    const w = img.width * base * z, h = img.height * base * z;
    let x = Sx - ax * w + drift, y = Sy - ay * h;
    x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y));   // never show an edge
    ctx.drawImage(src, x, y, w, h);
  };
  const u = zIn ? p : 1 - p;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingQuality = "high";
  place(img, 1.03 + (layer ? 0.035 : 0.08) * u + punch);
  if (layer) place(layer.fg, 1.03 + 0.11 * u + punch);
  // legibility: soft dark gradients behind the text areas
  const g = ctx.createLinearGradient(0, H * 0.58, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.58, W, H * 0.42);
  if (!light) {
    const g2 = ctx.createLinearGradient(0, 0, 0, H * 0.28);
    g2.addColorStop(0, "rgba(0,0,0,0.34)"); g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H * 0.28);
  }
  return light;
}

function drawText(ctx, t, { events, base, lang, pal, W, topInk = "#ffffff" }) {
  const ink = lum(pal.accent) > 0.55 ? "#141414" : "#ffffff";
  for (const e of events) {
    if (t < e.start || t >= e.end) continue;
    const age = t - e.start;
    if (e.kind === "brand") drawBrand(ctx, { text: e.text, x: e.x, y: e.y, px: base.brand, lang, ink: topInk, alpha: 0.92 });
    else if (e.kind === "serif") drawSerifHeadline(ctx, { text: e.text, x: e.x, y: e.y, px: base.serif, lang, maxW: e.maxW, ink: e.y < base.serif * 6 ? topInk : "#ffffff", age });
    else if (e.kind === "lcap") drawLightCaption(ctx, { text: e.text, x: e.x, y: e.y, px: base.lcap, lang, maxW: e.maxW, age });
    else if (e.kind === "octa") drawOutlineCta(ctx, { text: e.text, x: e.x, y: e.y, px: base.octa, lang, age, W });
    if (e.kind === "caption") drawCaption(ctx, { text: e.text, x: e.x, y: e.y, px: base.caption, lang, maxW: e.maxW, age });
    else if (e.kind === "headline") drawHeadline(ctx, { text: e.text, x: e.x, y: e.y, px: base.headline, lang, maxW: e.maxW, age });
    else if (e.kind === "tag") drawTag(ctx, { text: e.text, x: e.x, y: e.y, px: base.tag, lang, bg: pal.dark, age });
    else if (e.kind === "cta") drawCta(ctx, { text: e.text, x: e.x, y: e.y, px: base.cta, lang, accent: pal.accent, ink, age, W });
  }
}

export function buildEvents(scenes, { aspect, W, H, lang, productName, defaultCta, gallery = false, style = "bold" }) {
  const events = [];
  const norm = (x) => (x || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (style === "editorial") {
    // one quiet brand line, one serif headline per scene, light captions, thin CTA
    const land = W > H, end = scenes[scenes.length - 1].end + 1;
    if (gallery && productName) events.push({ kind: "brand", start: 0, end, text: productName, x: W / 2, y: H * (land ? 0.06 : lang === "ur" ? 0.04 : 0.05) });
    for (const s of scenes) {
      const pos = positions(aspect, s.purpose, W, H);
      const top = gallery ? [W / 2, H * (land ? 0.19 : lang === "ur" ? 0.145 : 0.13)] : s.purpose === "intro" ? pos.headline : pos.tag;
      const capY = gallery ? H * (land ? 0.78 : 0.8) : pos.caption[1];
      const label = (s.on_screen || "").trim();
      const chunks = s.captions || [];
      const skipCaptions = s.purpose === "cta" && norm(s.on_screen) === norm(s.voice);
      if (!skipCaptions) chunks.forEach(([a, b, txt], j) => {
        const e2 = j + 1 < chunks.length ? chunks[j + 1][0] : Math.min(s.end, b + 0.35);
        events.push({ kind: "lcap", start: a, end: e2, text: txt, x: W / 2, y: capY, maxW: W * 0.82 });
      });
      if (s.purpose !== "cta" && label) events.push({ kind: "serif", start: s.start + 0.05, end: s.end, text: label, x: top[0], y: top[1], maxW: W * 0.84 });
      else if (s.purpose === "cta") events.push({ kind: "octa", start: s.start + 0.12, end: s.end + 1, text: label || defaultCta, x: W / 2, y: gallery ? H * (land ? 0.9 : 0.89) : pos.pillY });
    }
    return events;
  }
  for (const s of scenes) {
    const pos = positions(aspect, s.purpose, W, H);
    const chunks = s.captions || [];
    const skipCaptions = s.purpose === "cta" && norm(s.on_screen) === norm(s.voice);
    if (!skipCaptions) chunks.forEach(([a, b, txt], j) => {
      const end = j + 1 < chunks.length ? chunks[j + 1][0] : Math.min(s.end, b + 0.35);
      events.push({ kind: "caption", start: a, end, text: txt, x: pos.caption[0], y: pos.caption[1], maxW: pos.textWidth });
    });
    const label = (s.on_screen || "").trim();
    if (s.purpose === "intro" && label) events.push({ kind: "headline", start: s.start, end: s.end, text: label, x: pos.headline[0], y: pos.headline[1], maxW: pos.textWidth });
    else if ((s.purpose === "hook" || s.purpose === "benefit") && label) events.push({ kind: "tag", start: s.start + 0.1, end: s.end, text: label, x: pos.tag[0], y: pos.tag[1] });
    // photo ads: the product can be anywhere in the picture, so the CTA sits low, under the captions
    else if (s.purpose === "cta") events.push({ kind: "cta", start: s.start + 0.12, end: s.end + 1, text: label || defaultCta, x: W / 2, y: gallery ? H * (W > H ? 0.9 : 0.885) : pos.pillY });
  }
  return events;
}

export function textSizes(W, H, lang) {
  const b = Math.min(W, H) / 1080;
  const landscape = W > H ? 0.86 : 1;
  return { caption: Math.round(78 * b * landscape), headline: Math.round(96 * b), tag: Math.round(44 * b), cta: Math.round(58 * b),
    brand: Math.round(26 * b), serif: Math.round((lang === "ur" ? 74 : 86) * b * landscape), lcap: Math.round((lang === "ur" ? 50 : 52) * b * landscape), octa: Math.round(34 * b) };
}

export async function renderVideo({ scenes, backgrounds, cut, aspect, duration, fps, lang, pal, events, encoder, onProgress, sampleTimes }) {
  const [W, H] = ASPECTS[aspect];
  const c = canvasOf(W, H);
  const ctx = c.getContext("2d", { alpha: false, willReadFrequently: false });
  const base = textSizes(W, H, lang);
  const n = Math.round(duration * fps);
  const samples = {};
  const sampleFrames = new Set(sampleTimes.map((t) => Math.round(t * fps)));
  for (let f = 0; f < n; f++) {
    drawFrame(ctx, f / fps, { scenes, backgrounds, cut, aspect, W, H, lang, pal, events, base });
    if (sampleFrames.has(f)) {
      const thumb = canvasOf(180, Math.round((180 * H) / W));
      thumb.getContext("2d").drawImage(c, 0, 0, thumb.width, thumb.height);
      samples[f] = thumb.getContext("2d").getImageData(0, 0, thumb.width, thumb.height).data;
    }
    await encoder.addFrame(c, f);
    if (f % fps === 0) onProgress?.(f, n);
  }
  const poster = canvasOf(W, H);
  drawFrame(poster.getContext("2d"), Math.min(duration - 0.4, scenes[scenes.length - 1].start + 0.8), { scenes, backgrounds, cut, aspect, W, H, lang, pal, events, base });
  return { frames: n, samples, poster };
}

export { OVERSCAN };
