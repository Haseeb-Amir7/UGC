// Editorial "magazine cover" ads, the look of top beauty and fashion pins: a huge masthead the model's
// head sits in front of, product name block, benefit stack, script tagline, big issue numeral, badge
// and corner micro-copy. Built in the browser on top of the AI photo, colours taken from the product.
import { canvasOf, subjectLayer } from "./image";
import { loadFonts } from "./text";

const toBlob = (c, type = "image/jpeg", q = 0.94) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const F = { cond: `"UGC Condensed"`, serif: `"UGC Serif"`, serifI: `"UGC Serif Italic"`, sans: `"UGC Sans"`, script: `"UGC Script"` };
export const COVER_LAYOUTS = [
  { id: "masthead", label: "Cover · Masthead" },
  { id: "serif", label: "Cover · Editorial serif" },
  { id: "frame", label: "Cover · Minimal frame" },
];

const hexRgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return [20, 20, 20]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
function lum(ctx, x, y, w, h) {
  const d = ctx.getImageData(Math.max(0, x | 0), Math.max(0, y | 0), Math.max(1, w | 0), Math.max(1, h | 0)).data;
  let s = 0, n = 0; for (let i = 0; i < d.length; i += 32) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
  return s / n / 255;
}
// largest size (<= maxPx) at which the text fits maxW
function fit(ctx, text, fam, maxW, maxPx, track = 0) {
  let px = maxPx;
  for (let i = 0; i < 30; i++) { ctx.font = `${px}px ${fam}`; const w = ctx.measureText(text).width + track * px * Math.max(0, text.length - 1); if (w <= maxW) break; px *= 0.94; }
  ctx.font = `${px}px ${fam}`;
  return px;
}
function tracked(ctx, text, x, y, px, track, align = "left") {
  const ls = track * px;
  try { ctx.letterSpacing = `${ls}px`; } catch { /* old browsers */ }
  const w = ctx.measureText(text).width;
  const sx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  ctx.textAlign = "left"; ctx.fillText(text, sx, y);
  try { ctx.letterSpacing = "0px"; } catch { /* */ }
  return w;
}
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
function sparkle(ctx, x, y, r, color) {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.22 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

// fill in copy the vision model did not give us
export function coverCopy(profile = {}, name = "", pal = {}) {
  const ac = profile.ad_copy || {};
  const cat = profile.category || "other";
  const BEN = { skincare: ["Hydrate", "Plump", "Soften", "Glow"], perfume: ["Bold", "Warm", "Lasting", "Signature"], haircare: ["Repair", "Shine", "Smooth", "Strength"], makeup: ["Blend", "Build", "Last", "Glow"],
    footwear: ["Light", "Cushioned", "Grip", "Everyday"], apparel: ["Soft", "Breathable", "Easy", "Everyday"], watch: ["Precise", "Timeless", "Crafted", "Bold"], food: ["Fresh", "Crunchy", "Real", "Tasty"],
    electronics: ["Clear", "Wireless", "All-day", "Smart"], home_decor: ["Calm", "Crafted", "Warm", "Yours"], bag: ["Carry", "Crafted", "Roomy", "Everyday"], jewelry: ["Shine", "Delicate", "Crafted", "Yours"] };
  const TAG = { skincare: "Small steps, big glow", perfume: "Wear your story", haircare: "Hair, but better", makeup: "Your face, your rules", footwear: "Made to move", apparel: "Wear it your way",
    watch: "Every second counts", food: "Snack happy", electronics: "Hear every detail", home_decor: "Make it home", bag: "Carry the day", jewelry: "Little things, big shine" };
  const KICK = { skincare: ["Skincare that", "works harder"], perfume: ["A scent", "worth noticing"], food: ["Snacks that", "hit different"], footwear: ["Built for", "every step"] };
  const brand = (ac.masthead || profile.visible_text?.[0] || name || profile.product_type || "Brand").toString().trim();
  const words = brand.split(/\s+/);
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  let title = ac.title || (profile.visible_text?.[1] && !same(profile.visible_text[1], brand) ? profile.visible_text[1] : "") || profile.product_type || name || "";
  if (same(title, brand)) title = profile.product_type && !same(profile.product_type, brand) ? profile.product_type : (ac.subtitle || profile.features?.[0] || "");
  return {
    masthead: words.length > 2 ? words.slice(0, 2).join(" ") : brand,
    title: String(title),
    subtitle: [ac.subtitle, profile.features?.[0], profile.features?.[1], profile.product_type].map((v) => String(v || "")).find((v) => v && !same(v, title) && !same(v, brand)) || "",
    benefits: (Array.isArray(ac.benefits) && ac.benefits.length ? ac.benefits : BEN[cat] || ["Clean", "Simple", "Crafted", "Yours"]).slice(0, 4).map(String),
    tagline: (ac.tagline || TAG[cat] || "Made for you").toString(),
    kicker: Array.isArray(ac.kicker) ? ac.kicker : ac.kicker ? [String(ac.kicker)] : KICK[cat] || ["New in", "the collection"],
    corner: { skincare: ["Clean skin", "Happier you"], perfume: ["Made to", "be remembered"], food: ["Real taste", "zero fuss"] }[cat] || ["Made for", "everyday you"],
    badge: (ac.badge || (profile.price_tier === "luxury" ? "Luxe" : "New")).toString(),
    accent: pal.accent || "#ff7a45", dark: pal.dark || "#1a1a1a", light: pal.light || "#f6f2ec",
  };
}

// -> JPEG blob of one cover design
export async function makeCover(blob, copy, { layout = "masthead", number = 1, depth = true } = {}) {
  await loadFonts();
  const bmp = await createImageBitmap(blob);
  const W = bmp.width, H = bmp.height, u = Math.min(W, H * 0.8) / 1080, wide = W > H * 1.05;
  const c = canvasOf(W, H), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high"; x.drawImage(bmp, 0, 0);
  x.textBaseline = "alphabetic";
  const num = String(number).padStart(2, "0");
  const fg = depth ? await subjectLayer(bmp, 1024).catch(() => null) : null;
  // subject in front of the masthead, unless it would hide most of it
  const putSubject = (rx, ry, rw, rh) => {
    if (!fg) return;
    if (rw) { const fx = fg.fg.getContext("2d"), sx = fg.fg.width / W, sy = fg.fg.height / H;
      const d = fx.getImageData(rx * sx, ry * sy, Math.max(1, rw * sx), Math.max(1, rh * sy)).data; let a = 0, n = 0; for (let i = 3; i < d.length; i += 16) { a += d[i] > 128 ? 1 : 0; n++; }
      if (a / n > 0.5) return; }
    x.drawImage(fg.fg, 0, 0, W, H);
  };
  // which side of the frame the subject leaves free (numerals and badges go there)
  let freeRight = true;
  if (fg) { const fx = fg.fg.getContext("2d"), fw = fg.fg.width, fh = fg.fg.height;
    const occ = (x0) => { const d = fx.getImageData(x0 * fw, fh * 0.5, fw * 0.3, fh * 0.35).data; let s2 = 0; for (let i = 3; i < d.length; i += 16) s2 += d[i]; return s2; };
    freeRight = occ(0.7) <= occ(0); }
  const top = lum(x, 0, 0, W, H * 0.22);
  const inkTop = top > 0.62 ? copy.dark : "#ffffff";
  const M = 56 * u;

  if (layout === "masthead") {
    // tint the backdrop toward the product accent so every design matches the product
    x.globalCompositeOperation = "soft-light"; x.fillStyle = rgba(copy.accent, 0.35); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
    { const sc = x.createRadialGradient(0, H * 0.5, 0, 0, H * 0.5, W * 0.75); sc.addColorStop(0, rgba(copy.dark, 0.5)); sc.addColorStop(0.6, rgba(copy.dark, 0.22)); sc.addColorStop(1, rgba(copy.dark, 0));
      x.fillStyle = sc; x.fillRect(0, 0, W, H); }
    // masthead behind the subject
    const mast = copy.masthead.toUpperCase();
    const mpx = fit(x, mast, F.cond, W - 2 * M, H * 0.2);
    x.fillStyle = inkTop; x.textAlign = "center"; x.font = `${mpx}px ${F.cond}`;
    const mBase = H * 0.052 + mpx * 0.92;
    x.fillText(mast, W / 2, mBase);
    { const mw = x.measureText(mast).width; putSubject(W / 2 - mw / 2, mBase - mpx * 0.8, mw, mpx * 0.8); }
    // corner micro-copy
    x.fillStyle = inkTop; x.font = `${15 * u}px ${F.sans}`;
    copy.kicker.forEach((l, i) => tracked(x, l.toUpperCase(), M, H * 0.035 + i * 19 * u, 15 * u, 0.12));
    copy.corner.forEach((l, i) => tracked(x, l.toUpperCase(), W - M, H * 0.035 + i * 19 * u, 15 * u, 0.12, "right"));
    sparkle(x, W - M - 8 * u, mBase + 34 * u, 14 * u, inkTop);
    // product block
    let y = mBase + 70 * u;
    x.fillStyle = "#fff"; x.textAlign = "left";
    const tpx = 64 * u; x.font = `${tpx}px ${F.cond}`;
    for (const l of wrap(x, copy.title.toUpperCase(), W * 0.36).slice(0, 2)) { x.fillText(l, M, y); y += tpx * 1.02; }
    x.font = `${22 * u}px ${F.sans}`;
    for (const l of wrap(x, copy.subtitle.toUpperCase(), W * 0.32).slice(0, 2)) { tracked(x, l, M, y, 22 * u, 0.06); y += 28 * u; }
    y += 18 * u; x.fillRect(M, y - 10 * u, 46 * u, 3 * u); y += 22 * u;
    x.font = `${17 * u}px ${F.sans}`;
    copy.benefits.forEach((b) => { tracked(x, b.toUpperCase(), M, y, 17 * u, 0.16); y += 24 * u; });
    // script tagline
    x.save(); x.translate(M, y + 70 * u); x.rotate(-0.12); x.font = `${78 * u}px ${F.script}`; x.fillStyle = "#fff";
    const tl = copy.tagline.split(/\s+/); const half = Math.ceil(tl.length / 2);
    x.fillText(tl.slice(0, half).join(" "), 0, 0); x.fillText(tl.slice(half).join(" "), 30 * u, 66 * u); x.restore();
    // issue numeral, outlined
    x.save(); x.font = `${H * 0.26}px ${F.cond}`; x.lineWidth = 3 * u; x.strokeStyle = rgba(copy.light, 0.9); x.fillStyle = rgba(copy.accent, 0.35);
    const nx = wide && freeRight ? W - M - x.measureText(num).width - 70 * u : M - 10 * u;
    x.fillText(num, nx, H - 40 * u); x.strokeText(num, nx, H - 40 * u); x.restore();
    // badge
    const bx = W - M - 44 * u, by = H * 0.4;
    x.beginPath(); x.arc(bx, by, 44 * u, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.22)"; x.fill(); x.lineWidth = 2 * u; x.strokeStyle = "rgba(255,255,255,.85)"; x.stroke();
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `${30 * u}px ${F.cond}`; x.fillText(num, bx, by + 2 * u);
    x.font = `${12 * u}px ${F.sans}`; x.fillText(copy.badge.toUpperCase().slice(0, 10), bx, by + 22 * u);
    // vertical brand line and footer
    x.save(); x.translate(W - 26 * u, H - 60 * u); x.rotate(-Math.PI / 2); x.font = `${13 * u}px ${F.sans}`; x.fillStyle = "rgba(255,255,255,.85)"; tracked(x, `${copy.masthead} · ${copy.title}`.toUpperCase(), 0, 0, 13 * u, 0.2); x.restore();
  }

  if (layout === "serif") {
    const bg = x.createLinearGradient(0, H * 0.55, 0, H); bg.addColorStop(0, rgba(copy.dark, 0)); bg.addColorStop(1, rgba(copy.dark, 0.62));
    x.fillStyle = bg; x.fillRect(0, H * 0.55, W, H * 0.45);
    const words = copy.masthead.toUpperCase().split(/\s+/);
    const lines = words.length > 1 ? [words[0], words.slice(1).join(" ")] : [words[0]];
    const mpx = Math.min(...lines.map((l) => fit(x, l, F.cond, W * 0.72, H * 0.13)));
    x.fillStyle = inkTop; x.textAlign = "left"; x.font = `${mpx}px ${F.cond}`;
    lines.forEach((l, i) => x.fillText(l, M, H * 0.04 + mpx * (0.92 + i * 0.9)));
    putSubject(M, H * 0.04, Math.max(...lines.map((l) => x.measureText(l).width)), mpx * lines.length * 0.9);
    // monogram + kicker
    const mono = lines.map((l) => l[0]).join("");
    x.fillStyle = inkTop; x.font = `${46 * u}px ${F.serif}`; x.textAlign = "right"; x.fillText(mono, W - M, H * 0.26);
    x.font = `${14 * u}px ${F.sans}`; copy.kicker.forEach((l, i) => tracked(x, l.toUpperCase(), W - M, H * 0.04 + i * 18 * u, 14 * u, 0.14, "right"));
    sparkle(x, W - M - 4 * u, H * 0.04 + 46 * u, 10 * u, inkTop);
    // big serif numeral
    x.font = `${H * 0.2}px ${F.serif}`; x.fillStyle = rgba(copy.accent, 0.75);
    if (freeRight) { x.textAlign = "right"; x.fillText(num, W - M * 0.6, H * 0.6); } else { x.textAlign = "left"; x.fillText(num, M * 0.6, H * 0.6); }
    // bottom title block
    let y = H * 0.77;
    x.textAlign = "left"; x.fillStyle = "#fff";
    const tpx = fit(x, copy.title.toUpperCase().split(" ").slice(0, 2).join(" "), F.serif, W * 0.6, 78 * u);
    for (const l of wrap(x, copy.title.toUpperCase(), W * 0.6).slice(0, 2)) { x.fillText(l, M, y); y += tpx * 0.98; }
    x.font = `${30 * u}px ${F.serifI}`;
    const sub = copy.subtitle || copy.benefits.join(", ");
    for (const l of wrap(x, sub, W * 0.55).slice(0, 2)) { x.fillText(l, M, y + 6 * u); y += 36 * u; }
    x.font = `${13 * u}px ${F.sans}`; tracked(x, copy.tagline.toUpperCase(), M, H - 34 * u, 13 * u, 0.18);
    x.textAlign = "right"; tracked(x, copy.benefits.slice(0, 2).join(" · ").toUpperCase(), W - M, H - 34 * u, 13 * u, 0.18, "right");
  }

  if (layout === "frame") {
    x.globalCompositeOperation = "multiply"; const vg = x.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
    vg.addColorStop(0, "rgba(255,255,255,1)"); vg.addColorStop(1, rgba(copy.dark, 0.55)); x.fillStyle = vg; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
    const bot = x.createLinearGradient(0, H * 0.62, 0, H); bot.addColorStop(0, rgba(copy.dark, 0)); bot.addColorStop(1, rgba(copy.dark, 0.6)); x.fillStyle = bot; x.fillRect(0, H * 0.62, W, H * 0.38);
    x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 1.5 * u; x.strokeRect(M * 0.6, M * 0.6, W - M * 1.2, H - M * 1.2);
    x.fillStyle = inkTop; x.font = `${26 * u}px ${F.sans}`; tracked(x, copy.masthead.toUpperCase(), W / 2, M * 0.6 + 52 * u, 26 * u, 0.42, "center");
    x.font = `${13 * u}px ${F.sans}`; tracked(x, `NO. ${num}  ·  ${copy.badge.toUpperCase()}`, W / 2, M * 0.6 + 82 * u, 13 * u, 0.3, "center");
    x.fillStyle = "#fff"; x.textAlign = "center";
    const hl = copy.tagline;
    const hpx = fit(x, hl, F.serifI, W * 0.8, 104 * u);
    const hls = wrap(x, hl, W * 0.8).slice(0, 2);
    let y = H - M - 150 * u - (hls.length - 1) * hpx;
    for (const l of hls) { x.fillText(l, W / 2, y); y += hpx * 1.02; }
    x.font = `${15 * u}px ${F.sans}`; tracked(x, copy.benefits.map((b) => b.toUpperCase()).join("   ·   "), W / 2, y + 22 * u, 15 * u, 0.16, "center");
    x.font = `${12 * u}px ${F.sans}`; tracked(x, copy.title.toUpperCase(), W / 2, H - M * 0.6 - 22 * u, 12 * u, 0.3, "center");
  }
  return toBlob(c);
}
