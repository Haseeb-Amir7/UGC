// Procedural studio backgrounds from the product palette. Rendered larger than the frame
// (OVERSCAN) so the virtual camera can move. Backgrounds only: the product is never generated.
import { OVERSCAN, layout } from "./layout";
import { canvasOf } from "./image";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function seeded(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export function procedural(purpose, pal, W, H, aspect, seed = 0) {
  const w = Math.round(W * OVERSCAN), h = Math.round(H * OVERSCAN);
  const c = canvasOf(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const [cx, cy] = layout(aspect, purpose);
  const px = cx * w, py = cy * h, mn = Math.min(w, h);
  const dark = rgb(pal.dark), light = rgb(pal.light), accent = rgb(pal.accent), primary = rgb(pal.primary);
  const rnd = seeded(seed + 1);

  if (purpose === "hook") {
    const g = ctx.createRadialGradient(px, py, 0, px, py, Math.hypot(w, h) * 0.55);
    g.addColorStop(0, css(mix(dark, accent, 0.45)));
    g.addColorStop(1, css(dark.map((v) => v * 0.55)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.filter = `blur(${Math.round(mn * 0.02)}px)`;
    ctx.strokeStyle = css(accent, 0.45); ctx.lineWidth = mn * 0.05;
    ctx.beginPath(); ctx.arc(px, py, mn * 0.36, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  } else if (purpose === "intro") {
    const horizon = (aspect === "9:16" ? 0.72 : 0.76) * h;
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, css(light)); g.addColorStop(1, css(mix(light, primary, 0.18)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, horizon);
    const f = ctx.createLinearGradient(0, horizon, 0, h);
    f.addColorStop(0, css(mix(light, primary, 0.12))); f.addColorStop(1, css(mix(light, dark, 0.22)));
    ctx.fillStyle = f; ctx.fillRect(0, horizon, w, h - horizon);
    const glow = ctx.createRadialGradient(px, py, 0, px, py, mn * 0.5);
    glow.addColorStop(0, "rgba(255,255,255,0.28)"); glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  } else if (purpose === "benefit") {
    ctx.fillStyle = css(mix(light, accent, 0.12)); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(mix(accent, light, 0.15));
    ctx.beginPath(); ctx.arc(px, py, mn * (aspect === "16:9" ? 0.42 : 0.4), 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = "#fff"; ctx.translate(w * 0.1, 0); ctx.rotate(-0.5);
    ctx.fillRect(-w, h * 0.2, w * 3, h * 0.08); ctx.restore();
  } else {
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, css(mix(accent, light, 0.08))); g.addColorStop(1, css(mix(accent, dark, 0.55)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const bx = rnd() * w, by = rnd() * h, br = (0.03 + rnd() * 0.06) * mn * 2.2;
      const b = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      b.addColorStop(0, `rgba(255,255,255,${0.06 + rnd() * 0.08})`); b.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = b; ctx.fillRect(bx - br, by - br, br * 2, br * 2);
    }
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, mn * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.26)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  // film grain
  const id = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < id.data.length; i += 4) { const n = (rnd() - 0.5) * 9; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; }
  ctx.putImageData(id, 0, 0);
  return c;
}

export function backgroundPrompt(purpose, pal) {
  const mood = { hook: "dramatic low-key spotlight", intro: "bright seamless studio sweep", benefit: "clean lifestyle tabletop", cta: "bold colorful backdrop" }[purpose];
  return `Empty product photography set, ${mood}, no product, no people, no text, soft shadows, color palette ${pal.accent} and ${pal.light}, shallow depth of field, photorealistic`;
}

// Scale and center-crop a fetched AI image to the overscanned background size.
export function coverImage(bmp, W, H) {
  const w = Math.round(W * OVERSCAN), h = Math.round(H * OVERSCAN);
  const c = canvasOf(w, h);
  const s = Math.max(w / bmp.width, h / bmp.height);
  c.getContext("2d").drawImage(bmp, (w - bmp.width * s) / 2, (h - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
  return c;
}
