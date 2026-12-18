// Editorial "magazine cover" ads, the look of top beauty and fashion pins: a huge masthead the model's
// head sits in front of, product name block, benefit stack, script tagline, big issue numeral, badge
// and corner micro-copy. Built in the browser on top of the AI photo, colours taken from the product.
import { canvasOf, subjectLayer } from "./image";
import { loadFonts } from "./text";

const toBlob = (c, type = "image/jpeg", q = 0.94) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const F = { cond: `"UGC Condensed"`, serif: `"UGC Serif"`, serifI: `"UGC Serif Italic"`, serifB: `"UGC Serif Black"`, serifBI: `"UGC Serif Black Italic"`, sans: `"UGC Sans"`, script: `"UGC Script"` };
export const COVER_LAYOUTS = [
  { id: "masthead", label: "Cover · Masthead" },
  { id: "ghost", label: "Cover · Ghost word" },
  { id: "bold", label: "Cover · Bold promo" },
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
// pick roles from any palette list: darkest, lightest and the most saturated for the accent
export function paletteRoles(list = []) {
  const hs = list.filter((h) => /^#[0-9a-f]{6}$/i.test(h)).map((h) => { const [r, g, b] = hexRgb(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return { h, l: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, s: mx ? (mx - mn) / mx : 0 }; });
  if (!hs.length) return {};
  const byL = [...hs].sort((a, b) => a.l - b.l);
  const acc = [...hs].sort((a, b) => b.s * (1 - Math.abs(b.l - 0.55)) - a.s * (1 - Math.abs(a.l - 0.55)))[0];
  return { dark: byL[0].l < 0.3 ? byL[0].h : undefined, light: byL[byL.length - 1].l > 0.75 ? byL[byL.length - 1].h : undefined, accent: acc.h };
}

export function coverCopy(profile = {}, name = "", pal = {}, headline = "") {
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
    tagline: (ac.tagline || headline || TAG[cat] || "Made for you").toString(),
    kicker: Array.isArray(ac.kicker) ? ac.kicker : ac.kicker ? [String(ac.kicker)] : KICK[cat] || ["New in", "the collection"],
    corner: { skincare: ["Clean skin", "Happier you"], perfume: ["Made to", "be remembered"], food: ["Real taste", "zero fuss"] }[cat] || ["Made for", "everyday you"],
    badge: (ac.badge || (profile.price_tier === "luxury" ? "Luxe" : "New")).toString(),
    accent: pal.accent || "#ff7a45", dark: pal.dark || "#1a1a1a", light: pal.light || "#f6f2ec",
  };
}

// -> JPEG blob of one cover design
// avoid: [x0, y0, x1, y1] in 0..1, where the product is. No text, band, numeral or badge is drawn over it.
export async function makeCover(blob, copy, { layout = "masthead", number = 1, depth = true, avoid = null } = {}) {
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
    x.save(); x.shadowColor = "transparent"; x.drawImage(fg.fg, 0, 0, W, H); x.restore();
  };
  // which side of the frame the subject leaves free (numerals and badges go there)
  let freeRight = true;
  if (fg) { const fx = fg.fg.getContext("2d"), fw = fg.fg.width, fh = fg.fg.height;
    const occ = (x0) => { const d = fx.getImageData(x0 * fw, fh * 0.5, fw * 0.3, fh * 0.35).data; let s2 = 0; for (let i = 3; i < d.length; i += 16) s2 += d[i]; return s2; };
    freeRight = occ(0.7) <= occ(0); }
  const top = lum(x, 0, 0, W, H * 0.22);
  const inkTop = top > 0.62 ? copy.dark : "#ffffff";
  const M = 56 * u;
  // how much of a region the subject (person or product) covers, 0..1
  const occ = (x0, y0, x1, y1) => {
    if (!fg) return 0; const fx = fg.fg.getContext("2d"), sx = fg.fg.width / W, sy = fg.fg.height / H;
    const d = fx.getImageData(Math.max(0, x0 * sx), Math.max(0, y0 * sy), Math.max(1, (x1 - x0) * sx), Math.max(1, (y1 - y0) * sy)).data;
    let a = 0, n = 0; for (let i = 3; i < d.length; i += 16) { a += d[i] > 128 ? 1 : 0; n++; } return n ? a / n : 0;
  };
  // legibility: a soft dark scrim behind a text block when what is behind it is light, plus a soft text shadow
  const scrim = (x0, y0, x1, y1, strength = 0.55) => {
    const L = lum(x, Math.max(0, x0), Math.max(0, y0), Math.max(1, Math.min(W, x1) - Math.max(0, x0)), Math.max(1, Math.min(H, y1) - Math.max(0, y0)));
    if (L < 0.3) return;
    x.save(); x.shadowColor = "transparent";
    if ("filter" in x) x.filter = `blur(${Math.round(42 * u)}px)`;
    x.fillStyle = rgba(copy.dark, Math.min(0.7, strength * (0.45 + L)));
    x.fillRect(x0 - 24 * u, y0 - 24 * u, x1 - x0 + 48 * u, y1 - y0 + 48 * u);
    x.restore();
  };
  const shadowOn = () => { x.shadowColor = "rgba(0,0,0,0.42)"; x.shadowBlur = 18 * u; x.shadowOffsetY = 2 * u; };
  const av = avoid ? [avoid[0] - 0.03, avoid[1] - 0.03, avoid[2] + 0.03, avoid[3] + 0.03] : null;
  const hit = (x0, y0, x1, y1) => !!av && !(x1 / W < av[0] || x0 / W > av[2] || y1 / H < av[1] || y0 / H > av[3]);

  if (layout === "masthead") {
    // tint the backdrop toward the product accent so every design matches the product
    x.globalCompositeOperation = "soft-light"; x.fillStyle = rgba(copy.accent, 0.35); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
    { const sc = x.createRadialGradient(0, H * 0.5, 0, 0, H * 0.5, W * 0.75); sc.addColorStop(0, rgba(copy.dark, 0.5)); sc.addColorStop(0.6, rgba(copy.dark, 0.22)); sc.addColorStop(1, rgba(copy.dark, 0));
      x.fillStyle = sc; x.fillRect(0, 0, W, H); }
    // masthead behind the subject
    const mast = copy.masthead.toUpperCase();
    const mpx = fit(x, mast, F.cond, W - 2 * M, H * 0.2);
    x.fillStyle = inkTop; x.textAlign = "center"; x.font = `${mpx}px ${F.cond}`;
    const mBase = H * 0.06 + mpx * 0.95;
    x.fillText(mast, W / 2, mBase);
    { const mw = x.measureText(mast).width; putSubject(W / 2 - mw / 2, mBase - mpx * 0.8, mw, mpx * 0.8); }
    // corner micro-copy
    x.fillStyle = inkTop; x.font = `${15 * u}px ${F.sans}`;
    copy.kicker.forEach((l, i) => tracked(x, l.toUpperCase(), M, H * 0.035 + i * 19 * u, 15 * u, 0.12));
    copy.corner.forEach((l, i) => tracked(x, l.toUpperCase(), W - M, H * 0.035 + i * 19 * u, 15 * u, 0.12, "right"));
    sparkle(x, W - M - 8 * u, mBase + 34 * u, 14 * u, inkTop);
    // product block (left, or mirrored to the right when the product sits on the left)
    const R = hit(0, mBase, W * 0.45, H * 0.72);
    const X = R ? W - M : M, al = R ? "right" : "left";
    let y = mBase + 70 * u;
    scrim(R ? W * 0.55 : 0, y - 60 * u, R ? W : W * 0.45, Math.min(H * 0.72, y + 420 * u));
    shadowOn();
    x.fillStyle = "#fff"; x.textAlign = al;
    const tpx = 64 * u; x.font = `${tpx}px ${F.cond}`;
    for (const l of wrap(x, copy.title.toUpperCase(), W * 0.36).slice(0, 2)) { x.textAlign = al; x.fillText(l, X, y); y += tpx * 1.02; }
    x.font = `${22 * u}px ${F.sans}`;
    for (const l of wrap(x, copy.subtitle.toUpperCase(), W * 0.32).slice(0, 2)) { tracked(x, l, X, y, 22 * u, 0.06, al); y += 28 * u; }
    y += 18 * u; x.fillRect(R ? X - 46 * u : X, y - 10 * u, 46 * u, 3 * u); y += 22 * u;
    x.font = `${17 * u}px ${F.sans}`;
    copy.benefits.forEach((b) => { tracked(x, b.toUpperCase(), X, y, 17 * u, 0.16, al); y += 24 * u; });
    // script tagline
    x.save(); x.translate(X, y + 74 * u); x.rotate(-0.12); x.font = `${92 * u}px ${F.script}`; x.fillStyle = "#fff"; x.textAlign = al;
    const tl = copy.tagline.split(/\s+/); const half = Math.ceil(tl.length / 2);
    x.fillText(tl.slice(0, half).join(" "), 0, 0); x.fillText(tl.slice(half).join(" "), R ? -30 * u : 30 * u, 66 * u); x.restore();
    // issue numeral, outlined, only where it does not cover the product
    x.save(); x.font = `${H * 0.26}px ${F.cond}`; x.lineWidth = 3 * u; x.strokeStyle = rgba(copy.light, 0.9); x.fillStyle = rgba(copy.accent, 0.35);
    const nw = x.measureText(num).width;
    const spots = [R ? W - M - nw : M - 10 * u, R ? M - 10 * u : W - M - nw - 40 * u];
    const nx = spots.find((sx) => !hit(sx, H * 0.72, sx + nw, H));
    if (nx !== undefined) { x.textAlign = "left"; x.fillText(num, nx, H - 40 * u); x.strokeText(num, nx, H - 40 * u); }
    x.restore();
    // badge on the side away from the text block
    const bx = R ? M + 44 * u : W - M - 44 * u, by = H * 0.4;
    if (!hit(bx - 44 * u, by - 44 * u, bx + 44 * u, by + 44 * u)) {
      x.beginPath(); x.arc(bx, by, 44 * u, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.22)"; x.fill(); x.lineWidth = 2 * u; x.strokeStyle = "rgba(255,255,255,.85)"; x.stroke();
      x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `${30 * u}px ${F.cond}`; x.fillText(num, bx, by + 2 * u);
      x.font = `${12 * u}px ${F.sans}`; x.fillText(copy.badge.toUpperCase().slice(0, 10), bx, by + 22 * u);
    }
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
    lines.forEach((l, i) => x.fillText(l, M, H * 0.055 + mpx * (0.95 + i * 0.9)));
    putSubject(M, H * 0.055, Math.max(...lines.map((l) => x.measureText(l).width)), mpx * lines.length * 0.9);
    // monogram + kicker
    const mono = lines.map((l) => l[0]).join("");
    x.fillStyle = inkTop; x.font = `${46 * u}px ${F.serif}`; x.textAlign = "right"; x.fillText(mono, W - M, H * 0.26);
    x.font = `${14 * u}px ${F.sans}`; copy.kicker.forEach((l, i) => tracked(x, l.toUpperCase(), W - M, H * 0.04 + i * 18 * u, 14 * u, 0.14, "right"));
    sparkle(x, W - M - 4 * u, H * 0.04 + 46 * u, 10 * u, inkTop);
    // title block: bottom-left, else bottom-right, else under the monogram on the right
    const tpx = fit(x, copy.title.toUpperCase().split(" ").slice(0, 2).join(" "), F.serifB, W * 0.6, 84 * u);
    const blockH = tpx * 2 + 80 * u;
    // upper spots are narrow columns on whichever side the subject leaves emptier
    const upRight = occ(W * 0.64, H * 0.28, W, H * 0.6) <= occ(0, H * 0.28, W * 0.36, H * 0.6);
    const spots = [[M, H * 0.77, "left", [0, H * 0.7, W * 0.64, H * 0.95]], [W - M, H * 0.77, "right", [W * 0.36, H * 0.7, W, H * 0.95]],
      upRight ? [W - M, H * 0.34, "right", [W * 0.64, H * 0.28, W, H * 0.28 + blockH]] : [M, H * 0.34, "left", [0, H * 0.28, W * 0.36, H * 0.28 + blockH]]];
    const pick = spots.find((sp) => !hit(...sp[3])) || spots[0];
    const [TX, TY, al] = pick, colW = pick[1] < H * 0.5 ? W * 0.32 : W * 0.6;
    const tpx2 = TY < H * 0.5 ? Math.min(tpx, 54 * u) : tpx;
    if (TY < H * 0.5) { const g2 = al === "right" ? x.createLinearGradient(W, 0, W * 0.55, 0) : x.createLinearGradient(0, 0, W * 0.45, 0); g2.addColorStop(0, rgba(copy.dark, 0.55)); g2.addColorStop(1, rgba(copy.dark, 0)); x.fillStyle = g2; x.fillRect(al === "right" ? W * 0.55 : 0, TY - tpx2, W * 0.45, blockH + tpx2); }
    let y = TY;
    scrim(al === "right" ? W * 0.5 : 0, TY - tpx2 * 1.1, al === "right" ? W : W * 0.66, TY + blockH, 0.6);
    shadowOn();
    x.textAlign = al; x.fillStyle = "#fff"; x.font = `${tpx2}px ${F.serifB}`;
    for (const l of wrap(x, copy.title.toUpperCase(), colW).slice(0, 3)) { x.textAlign = al; x.fillText(l, TX, y); y += tpx2 * 0.98; }
    x.font = `${(TY < H * 0.5 ? 24 : 30) * u}px ${F.serifI}`;
    const sub = copy.subtitle || copy.benefits.join(", ");
    for (const l of wrap(x, sub, colW).slice(0, 3)) { x.textAlign = al; x.fillText(l, TX, y + 6 * u); y += (TY < H * 0.5 ? 30 : 36) * u; }
    // numeral low on the side the title is not on, never over the product
    x.font = `${H * 0.11}px ${F.serif}`; x.fillStyle = rgba(copy.accent, 0.8);
    const nw = x.measureText(num).width, nx = al === "left" && TY > H * 0.5 ? W - M * 0.7 - nw : M * 0.7;
    if (!hit(nx, H * 0.8, nx + nw, H * 0.92)) { x.textAlign = "left"; x.fillText(num, nx, H * 0.9); }
    x.fillStyle = "#fff"; x.font = `${13 * u}px ${F.sans}`;
    if (!hit(0, H - 50 * u, W * 0.5, H)) tracked(x, copy.tagline.toUpperCase(), M, H - 34 * u, 13 * u, 0.18);
    if (!hit(W * 0.5, H - 50 * u, W, H)) tracked(x, copy.benefits.slice(0, 2).join(" · ").toUpperCase(), W - M, H - 34 * u, 13 * u, 0.18, "right");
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
    const hpx = fit(x, hl, F.serifBI, W * 0.82, 112 * u);
    const hls = wrap(x, hl, W * 0.8).slice(0, 2);
    // headline at the bottom, or under the brand at the top when the product is down there
    const blockH = hls.length * hpx * 1.02 + 40 * u;
    const low = !hit(W * 0.1, H - M - 150 * u - hls.length * hpx, W * 0.9, H - M * 0.6);
    if (!low) { const tg = x.createLinearGradient(0, 0, 0, H * 0.4); tg.addColorStop(0, rgba(copy.dark, 0.55)); tg.addColorStop(1, rgba(copy.dark, 0)); x.fillStyle = tg; x.fillRect(0, 0, W, H * 0.4); x.fillStyle = "#fff"; }
    let y = low ? H - M - 150 * u - (hls.length - 1) * hpx : M * 0.6 + 120 * u + hpx * 0.85;
    scrim(W * 0.08, y - hpx, W * 0.92, y + hls.length * hpx + 40 * u, 0.6);
    shadowOn(); x.fillStyle = "#fff"; x.font = `${hpx}px ${F.serifBI}`;
    x.textAlign = "center";
    for (const l of hls) { x.textAlign = "center"; x.fillText(l, W / 2, y); y += hpx * 1.02; }
    x.font = `${15 * u}px ${F.sans}`; tracked(x, copy.benefits.map((b) => b.toUpperCase()).join("   ·   "), W / 2, y + 22 * u - (low ? 0 : 6 * u), 15 * u, 0.16, "center");
    if (!hit(W * 0.25, H - M * 0.6 - 40 * u, W * 0.75, H)) { x.font = `${12 * u}px ${F.sans}`; tracked(x, copy.title.toUpperCase(), W / 2, H - M * 0.6 - 22 * u, 12 * u, 0.3, "center"); }
    void blockH;
  }
  if (layout === "ghost") {
    // giant translucent brand word across the middle, subject in front of it
    const word = copy.masthead.toUpperCase();
    const gpx = fit(x, word, F.cond, W * 1.02, H * 0.42);
    x.textAlign = "center"; x.font = `${gpx}px ${F.cond}`;
    x.fillStyle = top > 0.6 ? rgba(copy.dark, 0.14) : "rgba(255,255,255,0.16)";
    x.fillText(word, W / 2, H * 0.47 + gpx * 0.36);
    if (fg) { x.save(); x.shadowColor = "transparent"; x.drawImage(fg.fg, 0, 0, W, H); x.restore(); }
    const ink = "#ffffff";
    // headline block top-left, on a scrim when the top of the photo is light
    const tg = x.createLinearGradient(0, 0, 0, H * 0.32); tg.addColorStop(0, rgba(copy.dark, 0.45)); tg.addColorStop(1, rgba(copy.dark, 0));
    x.fillStyle = tg; x.fillRect(0, 0, W, H * 0.32);
    scrim(0, M - 10 * u, W * 0.66, M + 24 * u + 80 * u * 3.2, 0.6);
    x.fillStyle = ink; x.textAlign = "left"; x.font = `${14 * u}px ${F.sans}`; tracked(x, copy.kicker.join(" ").toUpperCase(), M, M + 6 * u, 14 * u, 0.2);
    const hpx = 80 * u;
    shadowOn(); x.fillStyle = ink; x.font = `${hpx}px ${F.cond}`;
    let y = M + 24 * u + hpx * 0.9;
    for (const l of wrap(x, copy.tagline.toUpperCase(), W * 0.6).slice(0, 3)) { x.fillText(l, M, y); y += hpx * 0.98; }
    x.font = `${19 * u}px ${F.sans}`; x.fillStyle = top > 0.62 ? rgba(copy.dark, 0.8) : "rgba(255,255,255,.85)";
    for (const l of wrap(x, copy.subtitle || copy.title, W * 0.42).slice(0, 2)) { x.fillText(l, M, y + 8 * u); y += 26 * u; }
    sparkle(x, W - M - 10 * u, M + 10 * u, 12 * u, ink);
    // feature row on a soft strip at the bottom, or a column on the free side when the product is low
    const sh = 104 * u, sy = H - sh - 26 * u;
    if (hit(M * 0.6, sy, W - M * 0.6, sy + sh)) {
      const colRight = !hit(W * 0.72, H * 0.4, W, H * 0.9), cx0 = colRight ? W - M - 70 * u : M + 70 * u;
      copy.benefits.slice(0, 4).forEach((b, i) => {
        const cy = H * 0.44 + i * 92 * u;
        x.fillStyle = rgba(copy.dark, 0.5); x.beginPath(); x.arc(cx0, cy, 34 * u, 0, Math.PI * 2); x.fill();
        x.strokeStyle = rgba(copy.accent, 0.95); x.lineWidth = 2 * u; x.stroke();
        x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `${18 * u}px ${F.cond}`; x.fillText(b[0].toUpperCase(), cx0, cy + 6 * u);
        x.font = `${12 * u}px ${F.sans}`; tracked(x, b.toUpperCase(), cx0, cy + 52 * u, 12 * u, 0.1, "center");
      });
    } else {
    x.fillStyle = rgba(copy.dark, 0.55); x.beginPath(); if (x.roundRect) x.roundRect(M * 0.6, sy, W - M * 1.2, sh, 18 * u); else x.rect(M * 0.6, sy, W - M * 1.2, sh); x.fill();
    const items = copy.benefits.slice(0, 4), cw = (W - M * 1.2) / items.length;
    items.forEach((b, i) => {
      const cx = M * 0.6 + cw * (i + 0.5);
      x.strokeStyle = rgba(copy.accent, 0.95); x.lineWidth = 2 * u; x.beginPath(); x.arc(cx, sy + 36 * u, 15 * u, 0, Math.PI * 2); x.stroke();
      x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `${15 * u}px ${F.cond}`; x.fillText(b[0].toUpperCase(), cx, sy + 41 * u);
      x.font = `${13 * u}px ${F.sans}`; tracked(x, b.toUpperCase(), cx, sy + 78 * u, 13 * u, 0.12, "center");
      if (i) { x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(M * 0.6 + cw * i, sy + 22 * u, 1 * u, sh - 44 * u); }
    });
    }
  }

  if (layout === "bold") {
    // promo energy: diagonal accent band, huge condensed headline, starburst badge
    const bandLow = !hit(0, H * 0.64, W, H * 0.94);
    if (bandLow) { x.save(); x.globalAlpha = 0.92; x.fillStyle = copy.accent;
      x.beginPath(); x.moveTo(0, H * 0.78); x.lineTo(W, H * 0.66); x.lineTo(W, H * 0.8); x.lineTo(0, H * 0.92); x.closePath(); x.fill(); x.restore(); }
    if (fg) { x.save(); x.shadowColor = "transparent"; x.drawImage(fg.fg, 0, 0, W, H); x.restore(); }
    const tg = x.createLinearGradient(0, 0, 0, H * 0.38); tg.addColorStop(0, rgba(copy.dark, 0.55)); tg.addColorStop(1, rgba(copy.dark, 0));
    x.fillStyle = tg; x.fillRect(0, 0, W, H * 0.38);
    const lines = wrap((x.font = `${100 * u}px ${F.cond}`, x), copy.tagline.toUpperCase(), W - 2 * M).slice(0, 3);
    const hpx = Math.min(...lines.map((l) => fit(x, l, F.cond, W - 2 * M, 118 * u)));
    scrim(0, M * 0.5, W, M + hpx * (lines.length + 0.3), 0.55);
    shadowOn();
    x.font = `${hpx}px ${F.cond}`; x.textAlign = "left";
    let y = M + hpx * 0.88;
    lines.forEach((l, i) => { x.fillStyle = i === lines.length - 1 ? copy.accent : "#ffffff"; x.fillText(l, M, y); y += hpx * 0.94; });
    // starburst badge
    const bx = W - M - 62 * u, by = y + 40 * u, R = 62 * u;
    if (!hit(bx - R, by - R, bx + R, by + R)) {
    x.beginPath(); for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16, rr = i % 2 ? R * 0.86 : R; x.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr); } x.closePath();
    x.fillStyle = copy.accent; x.fill();
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `${fit(x, copy.badge.toUpperCase(), F.cond, R * 1.4, 34 * u)}px ${F.cond}`; x.fillText(copy.badge.toUpperCase(), bx, by + 11 * u);
    }
    // brand + benefits on the band, or under the headline when the band would cover the product
    if (bandLow) {
      x.save(); x.translate(M, H * 0.86); x.rotate(-Math.atan2(H * 0.12, W));
      x.fillStyle = "#fff"; x.textAlign = "left"; x.font = `${40 * u}px ${F.cond}`; x.fillText(copy.masthead.toUpperCase(), 0, 0);
      x.font = `${15 * u}px ${F.sans}`; tracked(x, copy.benefits.join("  ·  ").toUpperCase(), 0, 28 * u, 15 * u, 0.12);
      x.restore();
    } else {
      x.fillStyle = copy.accent; x.fillRect(M, y - hpx * 0.55, 6 * u, 64 * u);
      x.fillStyle = "#fff"; x.textAlign = "left"; x.font = `${40 * u}px ${F.cond}`; x.fillText(copy.masthead.toUpperCase(), M + 20 * u, y - hpx * 0.55 + 34 * u);
      x.font = `${14 * u}px ${F.sans}`; tracked(x, copy.benefits.join("  ·  ").toUpperCase(), M + 20 * u, y - hpx * 0.55 + 58 * u, 14 * u, 0.12);
    }
  }
  return toBlob(c);
}
