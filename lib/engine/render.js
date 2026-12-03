// Frame compositor: background camera move, contact shadow, real product cutout with motion,
// text overlays. Each frame goes straight to the WebCodecs encoder (one encode, no re-encoding).
import { ASPECTS, OVERSCAN, layout, fitHeight, positions, sceneMotion } from "./layout";
import { drawCaption, drawHeadline, drawTag, drawCta } from "./text";
import { canvasOf } from "./image";

const easeInOut = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function drawFrame(ctx, t, { scenes, backgrounds, cut, aspect, W, H, lang, pal, events, base }) {
  const si = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end) === -1 ? scenes.length - 1 : scenes.findIndex((s) => t >= s.start && t < s.end));
  const s = scenes[si];
  const dur = s.end - s.start, tl = t - s.start, u = Math.min(1, Math.max(0, tl / dur));
  const m = sceneMotion(s.purpose, u, tl);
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

  // text
  const ink = lum(pal.accent) > 0.55 ? "#141414" : "#ffffff";
  for (const e of events) {
    if (t < e.start || t >= e.end) continue;
    const age = t - e.start;
    if (e.kind === "caption") drawCaption(ctx, { text: e.text, x: e.x, y: e.y, px: base.caption, lang, maxW: e.maxW, age });
    else if (e.kind === "headline") drawHeadline(ctx, { text: e.text, x: e.x, y: e.y, px: base.headline, lang, maxW: e.maxW, age });
    else if (e.kind === "tag") drawTag(ctx, { text: e.text, x: e.x, y: e.y, px: base.tag, lang, bg: pal.dark, age });
    else if (e.kind === "cta") drawCta(ctx, { text: e.text, x: e.x, y: e.y, px: base.cta, lang, accent: pal.accent, ink, age, W });
  }
  return { si };
}

export function buildEvents(scenes, { aspect, W, H, lang, productName, defaultCta }) {
  const events = [];
  const norm = (x) => (x || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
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
    else if (s.purpose === "cta") events.push({ kind: "cta", start: s.start + 0.12, end: s.end + 1, text: label || defaultCta, x: W / 2, y: pos.pillY });
  }
  return events;
}

export function textSizes(W, H, lang) {
  const b = Math.min(W, H) / 1080;
  const landscape = W > H ? 0.86 : 1;
  return { caption: Math.round(78 * b * landscape), headline: Math.round(96 * b), tag: Math.round(44 * b), cta: Math.round(58 * b) };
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
