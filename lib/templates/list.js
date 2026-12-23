// The twelve Editside templates. Each one is an original edit: timing, type and transitions in code.
// draw(S): S = { g, W, H, u, t, D, B (seconds per beat), n, m(i, localTime), T (texts), A (accent), words, env, mask }
import { px, U, OIL, TUB } from "@/components/home/media";
import { FEED } from "@/components/home/Phone";
import { clamp, lerp, seg, outExpo, outCubic, inOut, inOutExpo, outBack, rnd, inkOn, pic, rr, clip, track, fit, block, rise, letters, grain, shade, vignette, pill, font, isRtl, chunkAt } from "./kit";

const BLACK = "#0b0b0a", BONE = "#f4f2ea";
const V = (id) => { const f = FEED.find((x) => x.id === id); return { video: f.s, hd: f.m, id }; };
const I = (id) => ({ photo: px(id, 640), hd: px(id, 1400), id });
const list = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
const say = (s, d = 0.34) => { let t = 0.3; return s.split(" ").map((w) => { const l = d * (0.7 + w.length * 0.055), o = { w, s: t, e: t + l }; t += l + (/[.,!?]$/.test(w) ? 0.28 : 0.03); return o; }); };

/* ---------- product ads ---------- */
function firstDrop(S) {
  const { g, W, H, u, t, B, n, T, A } = S, intro = 4 * B, each = 4 * B, outro = intro + n * each;
  g.fillStyle = BLACK; g.fillRect(0, 0, W, H);
  if (t < outro + 0.7) {
    const i = clamp(Math.floor((t - intro) / each), 0, n - 1), lt = t - (i ? intro + i * each : 0), z = 1.04 + 0.1 * outCubic(clamp(lt / (each * 1.6))) + 0.035 * Math.exp(-((t / B) % 1) * 5);
    if (t < intro) {
      // the picture opens in four steps, one per beat
      const st = Math.floor(t / B), k = outExpo(clamp(((t / B) % 1) * 1.6)), W0 = [0, 0.05, 0.17, 0.42, 1], sw = W * lerp(W0[st], W0[st + 1], k);
      pic(g, S.m(0, t), W / 2 - sw / 2, 0, sw, H, { z: 1 });
      clip(g, () => { g.beginPath(); g.rect(W / 2 - sw / 2, 0, sw, H); }, () => { g.fillStyle = BLACK; g.fillRect(0, 0, W, H); pic(g, S.m(0, t), 0, 0, W, H, { z }); });
      g.fillStyle = A; if (sw < W * 0.98) { g.fillRect(W / 2 - sw / 2 - 3 * u, 0, 3 * u, H); g.fillRect(W / 2 + sw / 2, 0, 3 * u, H); }
    } else {
      pic(g, S.m(i, lt), 0, 0, W, H, { z });
      const k = seg(t, intro + (i + 1) * each - 0.12, 0.55);
      if (i < n - 1 && k > 0) { const o = inOutExpo(k), nm = S.m(i + 1, 0); clip(g, () => { g.beginPath(); if (i % 2) g.rect(0, H / 2 - (H / 2) * o, W, H * o); else for (let c = 0; c < 5; c++) { const q = inOutExpo(clamp(k * 1.7 - c * 0.14)); g.rect((c * W) / 5, H * (1 - q), W / 5 + 1, H); } }, () => pic(g, nm, 0, 0, W, H, { z: 1.12 })); }
    }
    shade(S, H * 0.55, H, 0.78); shade(S, H * 0.2, 0, 0.4);
    g.fillStyle = BONE; g.textBaseline = "alphabetic"; g.textAlign = "left";
    const kp = 34 * u; g.font = font("Mono", kp); track(g, 0, kp); const ty = Math.floor(seg(t, 0.15, 0.7) * T.kicker.length); g.fillText(T.kicker.slice(0, ty), 64 * u, 112 * u + H * 0.02);
    g.textAlign = "right"; if (t > intro) g.fillText(`${i + 1}/${n}`, W - 64 * u, 112 * u + H * 0.02);
    const p = fit(g, T.name.toUpperCase(), "Black", W - 120 * u, H * 0.17, -0.045); g.font = font("Black", p); track(g, -0.045, p); g.fillStyle = BONE;
    letters(g, T.name.toUpperCase(), 60 * u, H - 150 * u, p, t - intro + 0.08);
  }
  const o = seg(t, outro, 0.7);
  if (o > 0) {
    const k = inOutExpo(o), cw = lerp(W, W * 0.62, k), ch = lerp(H, H * 0.5, k), cx = (W - cw) / 2, cy = lerp(0, H * 0.1, k);
    g.fillStyle = A; g.fillRect(0, 0, W, H); clip(g, () => rr(g, cx, cy, cw, ch, 44 * u * k), () => pic(g, S.m(n - 1, each + t - outro), cx, cy, cw, ch, { z: lerp(1.14, 1, k) }));
    const ink = inkOn(A), p = fit(g, T.name.toUpperCase(), "Black", W * 0.86, H * 0.1, -0.045), y = H * 0.635 + p; g.fillStyle = ink; g.font = font("Black", p); track(g, -0.045, p); g.textBaseline = "alphabetic"; letters(g, T.name.toUpperCase(), W / 2, y, p, t - outro - 0.35, { align: "center" });
    const b = block(g, T.line, "Sans", W * 0.76, 46 * u, 2, -0.02); g.textAlign = "center"; b.lines.forEach((l, j) => rise(g, l, W / 2, y + b.px * (1.75 + j * 1.25), b.px, seg(t, outro + 0.65 + j * 0.08, 0.7)));
    pill(S, T.cta, W / 2, y + b.px * (b.lines.length * 1.25 + 1.5), 38 * u, ink, A, seg(t, outro + 0.95, 0.45));
  }
  grain(S);
}

function roll(a, b, k) {
  const re = /[\d][\d.,]*/, ma = re.exec(a), mb = re.exec(b); if (!ma || !mb) return k < 0.5 ? a : b;
  const num = (s) => parseFloat(s.replace(/,/g, "")), dec = (mb[0].split(".")[1] || "").length, v = lerp(num(ma[0]), num(mb[0]), k);
  return k >= 1 ? b : b.replace(re, v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }));
}
function priceDrop(S) {
  const { g, W, H, u, t, B, n, T, A, D } = S, ink = inkOn(A), bt = t / B, i = Math.min(n - 1, Math.floor(bt / 4) % n);
  g.fillStyle = A; g.fillRect(0, 0, W, H);
  // giant drifting offer behind everything
  const bp = H * 0.2; g.fillStyle = ink; g.globalAlpha = 0.09; g.font = font("Black", bp); track(g, -0.05, bp); g.textAlign = "left"; g.textBaseline = "alphabetic";
  for (let r = 0; r < 6; r++) g.fillText(`${T.note.toUpperCase()}  ${T.note.toUpperCase()}`, -((t * 60 * u + r * 190 * u) % (W * 1.2)), bp * (0.85 + r * 0.92)); g.globalAlpha = 1;
  const drop = seg(t, 6 * B, 0.5), sz = Math.min(W * 0.76, H * 0.5), ph = sz * 1.1, k = outBack(seg(t, 0.05, 0.6)), hit = Math.exp(-(bt % 1) * 6) * 0.018, x = W / 2, y = H * 0.09 + ph / 2;
  g.save(); g.translate(x, y + (1 - k) * -H * 0.7); g.rotate(((i % 2 ? 1 : -1) * 3 + Math.sin(t) * 1) * Math.PI / 180); g.scale(1 + hit, 1 + hit);
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 70 * u; g.shadowOffsetY = 36 * u; rr(g, -sz / 2, -ph / 2, sz, ph, 40 * u); g.fillStyle = BLACK; g.fill(); g.shadowColor = "transparent";
  clip(g, () => rr(g, -sz / 2, -ph / 2, sz, ph, 40 * u), () => { const sw = seg((bt % 4) * B, 0, 0.35); if (i !== 0 || bt >= 4 * n) pic(g, S.m((i + n - 1) % n, 4 * B), -sz / 2, -ph / 2, sz, ph, { z: 1.12 }); const o = bt < 4 ? 1 : outExpo(sw); clip(g, () => { g.beginPath(); g.rect(-sz / 2, ph / 2 - ph * o, sz, ph * o); }, () => pic(g, S.m(i, (bt % 4) * B), -sz / 2, -ph / 2, sz, ph, { z: 1.02 + (bt % 4) * 0.025 })); });
  g.restore();
  // price: struck through, then rolls down to the new one
  const y0 = H * 0.09 + ph + 0.045 * H, room = H - y0, big = Math.min(room * 0.46, fit(g, T.now.length > T.was.length ? T.now : T.was, "Black", W * 0.84, H * 0.24, -0.06)), py = y0 + big * 0.98;
  g.textAlign = "center"; g.fillStyle = ink;
  const np = Math.min(44 * u, room * 0.1); g.font = font("Sans", np); track(g, -0.02, np); rise(g, T.name, W / 2, y0 + np * 0.2, np, Math.min(seg(t, B, 0.6), 1 - seg(t, 5.6 * B, 0.2)));
  g.font = font("Black", big); track(g, -0.06, big); const jolt = drop > 0 && drop < 1 ? Math.sin(t * 90) * 8 * u * (1 - drop) : 0, s2 = 1 + 0.16 * Math.exp(-Math.max(0, t - 6 * B - 1.1) * 7) * (t > 6 * B + 1.1 ? 1 : 0);
  const txt = roll(T.was, T.now, outExpo(seg(t, 6 * B, 1.1))); g.save(); g.translate(W / 2 + jolt, py - big * 0.35); g.scale(s2, s2); g.globalAlpha = seg(t, 2 * B - 0.1, 0.12); g.textBaseline = "alphabetic"; g.fillText(txt, 0, big * 0.35); g.restore(); g.globalAlpha = 1;
  const st = outExpo(seg(t, 4 * B, 0.4)) * (1 - seg(t, 6 * B, 0.15)); if (st > 0) { g.font = font("Black", big); track(g, -0.06, big); const w = g.measureText(T.was).width; g.strokeStyle = ink === BLACK ? "#e5231b" : "#ffffff"; g.lineWidth = big * 0.1; g.lineCap = "round"; g.beginPath(); g.moveTo(W / 2 - w * 0.54, py - big * 0.2); g.lineTo(W / 2 - w * 0.54 + w * 1.08 * st, py - big * 0.2 - big * 0.28 * st); g.stroke(); }
  if (drop >= 1) { const q = seg(t, 6 * B + 1.2, 0.5), sp = 40 * u; g.font = font("Sans", sp); track(g, -0.01, sp); g.globalAlpha = 0.62 * q; const w = g.measureText(T.was).width; g.fillText(T.was, W / 2, py + sp * 1.55); g.fillRect(W / 2 - w * 0.56, py + sp * 1.2, w * 1.12 * q, 4 * u); g.globalAlpha = 1; if (room > H * 0.3) { g.font = font("Sans", np); track(g, -0.02, np); rise(g, T.name, W / 2, py + sp * 1.55 + np * 1.55, np, seg(t, 6 * B + 1.35, 0.6)); } }
  // two tapes slam in
  const tp = 46 * u, lbl = `${T.note.toUpperCase()}   •   `;
  [[-7, 0.61, 1, BLACK, BONE], [5, 0.93, -1, BONE, BLACK]].forEach(([deg, fy, dir, bg, fg], j) => {
    const q = outExpo(seg(t, (6 + j * 0.5) * B, 0.6)); if (q <= 0) return; g.save(); g.translate(W / 2 + dir * (1 - q) * W * 1.6, H * (fy + (j ? 0.03 : 0))); g.rotate((deg * Math.PI) / 180); g.fillStyle = bg; g.fillRect(-W, -tp * 0.95, W * 2, tp * 1.9);
    g.fillStyle = fg; g.font = font("Black", tp); track(g, -0.02, tp); g.textAlign = "left"; g.textBaseline = "middle"; const w = g.measureText(lbl).width; for (let xx = -W - ((t * 170 * u * dir) % w + w) % w; xx < W; xx += w) g.fillText(lbl, xx, tp * 0.05); g.restore();
  });
  const e = seg(t, D - 3.2 * B, 0.45); pill(S, T.cta, W / 2, H * 0.09 + ph - 60 * u, 42 * u, BLACK, BONE, e);
  grain(S, 0.05);
}

function threeReasons(S) {
  const { g, W, H, u, t, B, n, T, A } = S, a = 4 * B, each = 5 * B, r = [T.r1, T.r2, T.r3].filter(Boolean), end = a + r.length * each;
  const phase = t < a ? -1 : Math.min(r.length, Math.floor((t - a) / each)), pt = t < a ? t : t - (a + phase * each), split = H * 0.67;
  const C = [[1.05, 0.5, 0.5], [1.75, 0.35, 0.3], [2.1, 0.62, 0.55], [1.55, 0.5, 0.85], [1.04, 0.5, 0.5]], c0 = C[Math.max(0, phase)], c1 = C[phase + 1], k = inOut(clamp(pt / 0.9));
  g.fillStyle = "#121210"; g.fillRect(0, 0, W, H);
  const op = lerp(H, split, inOutExpo(seg(t, a - 0.5, 0.9))), h = lerp(op, H, inOutExpo(seg(t, end - 0.35, 0.8))), mi = n > 1 ? clamp(phase, 0, n - 1) : 0;
  const cam = n > 1 ? { z: 1.05 + pt * 0.03 } : { z: lerp(c0[0], c1[0], k) + pt * 0.012, fx: lerp(c0[1], c1[1], k), fy: lerp(c0[2], c1[2], k) };
  if (n > 1 && mi > 0 && phase >= 0) pic(g, S.m(mi - 1, each), 0, 0, W, h, { z: 1.2 });
  const w = n > 1 && mi > 0 && phase === mi ? inOutExpo(clamp(pt / 0.6)) : 1; clip(g, () => { g.beginPath(); g.rect(W * (1 - w), 0, W * w, h); }, () => pic(g, S.m(mi, t), 0, 0, W, h, cam));
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  if (t < a) { shade(S, H * 0.35, H, 0.8); g.fillStyle = BONE; const b = block(g, T.head, "Sans", W - 140 * u, 132 * u, 4, -0.045); b.lines.forEach((l, j) => rise(g, l, 66 * u, H - 130 * u - (b.lines.length - 1 - j) * b.px * 1.06, b.px, seg(t, 0.15 + j * 0.1, 0.8) * (1 - seg(t, a - 0.45, 0.3)))); }
  else if (phase < r.length) {
    // focus bracket on the detail
    const q = outExpo(seg(pt, 0.7, 0.5)) * (1 - seg(pt, each - 0.3, 0.25)), bx = W * 0.5, by = split * 0.5, bs = lerp(W * 0.4, W * 0.24, q); g.globalAlpha = q; g.strokeStyle = A; g.lineWidth = 5 * u; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { g.beginPath(); g.moveTo(bx + sx * bs, by + sy * (bs - 60 * u)); g.lineTo(bx + sx * bs, by + sy * bs); g.lineTo(bx + sx * (bs - 60 * u), by + sy * bs); g.stroke(); }); g.globalAlpha = 1;
    const room = H - split, np = room * 0.52, off = 1 - seg(pt, each - 0.28, 0.25);
    g.fillStyle = A; g.font = font("Black", np); track(g, -0.06, np); rise(g, String(phase + 1), 56 * u, split + np * 0.92, np, Math.min(seg(pt, 0.1, 0.7), off));
    g.fillStyle = BONE; const nx = 56 * u + np * 0.86, b = block(g, r[phase], "Sans", W - nx - 60 * u, 84 * u, 3, -0.035); b.lines.forEach((l, j) => rise(g, l, nx, split + room * 0.2 + b.px * 0.42 + j * b.px * 1.1, b.px, Math.min(seg(pt, 0.22 + j * 0.09, 0.7), off)));
    r.forEach((_, j) => { const w3 = (W - 120 * u - (r.length - 1) * 14 * u) / r.length, x = 60 * u + j * (w3 + 14 * u), y = H - room * 0.16; g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x, y, w3, 6 * u); g.fillStyle = A; g.fillRect(x, y, w3 * (j < phase ? 1 : j === phase ? clamp(pt / each) : 0), 6 * u); });
  } else { shade(S, H * 0.3, H, 0.86); const b = block(g, T.end, "Sans", W - 160 * u, 128 * u, 3, -0.045), y = H - 330 * u - (b.lines.length - 1) * b.px * 1.06; g.textAlign = "center"; g.fillStyle = BONE; b.lines.forEach((l, j) => rise(g, l, W / 2, y + j * b.px * 1.06, b.px, seg(pt, 0.35 + j * 0.1, 0.8))); pill(S, T.cta, W / 2, H - 240 * u, 42 * u, A, inkOn(A), seg(pt, 0.8, 0.45)); }
  grain(S, 0.05);
}

/* ---------- talking ---------- */
const longest = (c) => c.words.reduce((a, b) => (b.w.length > a.length ? b.w : a), "").replace(/[.,!?;:"“”۔،।]/g, "");
function behindYou(S) {
  const { g, W, H, u, t, T, A, mask } = S, m = S.m(0, t), z = 1.03 + 0.02 * Math.sin(t * 0.5), o = { z, fx: 0.5, fy: 0.35 };
  const src = mask?.frame || m; pic(g, src, 0, 0, W, H, o); g.fillStyle = "rgba(8,8,7,.42)"; g.fillRect(0, 0, W, H);
  const { c, i } = chunkAt(S, 4, 26), idle = !S.words.length, word = (idle ? T.word : c ? longest(c) : "").toUpperCase(), t0 = idle ? 0.2 : c?.s || 0;
  if (word) {
    const p = fit(g, word, "Cond", W * 0.95, H * 0.4, -0.02), k = seg(t, t0, 0.5), y = H * 0.17 + p * 0.86; g.font = font("Cond", p); track(g, -0.02, p); g.fillStyle = A; g.textBaseline = "alphabetic";
    g.save(); g.translate(W / 2, y); g.scale(1 + 0.03 * (t - t0), 1 + 0.03 * (t - t0)); g.translate(-W / 2, -y);
    if (i % 2) letters(g, word, W / 2, y, p, t - t0, { each: 0.025, dur: 0.5, align: "center" }); else { g.textAlign = "center"; g.globalAlpha = k; g.save(); g.translate(0, (1 - outExpo(k)) * H * 0.12); g.fillText(word, W / 2, y); g.restore(); g.globalAlpha = 1; }
    g.restore();
  }
  if (mask) { const L = S.layer("cut", W, H); L.g.clearRect(0, 0, W, H); pic(L.g, { el: mask.el, w: mask.w, h: mask.h }, 0, 0, W, H, o); L.g.globalCompositeOperation = "source-in"; pic(L.g, src, 0, 0, W, H, o); L.g.globalCompositeOperation = "source-over"; g.drawImage(L.c, 0, 0, W, H); }
  shade(S, H * 0.62, H, 0.72); caption(S, c, H * 0.86, 58 * u, "Sans", BONE);
  grain(S, 0.06);
}
// small running caption, each word fades up as it is said
function caption(S, c, y, p, fam, col) {
  if (!c) return; const { g, W, t } = S; const line = c.words.map((w) => w.w).join(" "); p = Math.min(p, fit(g, line, fam, W * 0.88, p, -0.03)); g.font = font(fam, p); track(g, -0.03, p); g.textBaseline = "alphabetic"; g.fillStyle = col;
  if (isRtl(line)) { g.textAlign = "center"; g.fillText(line, W / 2, y); return; }
  g.textAlign = "left"; const sp = g.measureText(" ").width; let x = W / 2 - g.measureText(line).width / 2;
  c.words.forEach((w) => { const k = seg(t, w.s - 0.05, 0.16); g.globalAlpha = k; g.fillText(w.w, x, y + (1 - outCubic(k)) * p * 0.3); x += g.measureText(w.w).width + sp; }); g.globalAlpha = 1;
}
function wordPop(S) {
  const { g, W, H, u, t, A } = S, { c, i } = chunkAt(S, 3, 16), m = S.m(0, t), wide = i % 2 !== 0;
  const since = c ? t - c.s : 1, z = (wide ? 1.02 : 1.16) + 0.02 * Math.exp(-since * 9) + Math.min(since, 3) * 0.008; pic(g, m, 0, 0, W, H, { z, fy: 0.3 }); shade(S, H * 0.45, H, 0.5);
  if (!c) { grain(S, 0.05); return; }
  const ws = c.words.map((w) => w.w.replace(/[.,]$/, "").toUpperCase()), rtl = isRtl(ws.join("")), base = Math.min(128 * u, H * 0.1); g.textBaseline = "alphabetic"; g.textAlign = "left";
  let p = base; const pad = 0.26, lay = () => { g.font = font("Black", p); track(g, -0.045, p); const sp = p * 0.3, lines = [[]]; let x = 0; ws.forEach((w, k) => { const w0 = g.measureText(w).width; if (x && x + w0 > W * 0.84) { lines.push([]); x = 0; } lines[lines.length - 1].push({ w, k, w0, x }); x += w0 + sp; }); return lines; };
  let L = lay(); for (let q = 0; q < 8 && (L.length > 2 || L.some((l) => l.some((a) => a.w0 > W * 0.84))); q++) { p *= 0.88; L = lay(); }
  const y0 = H * 0.7 - (L.length - 1) * p * 0.6;
  L.forEach((l, r) => { const last = l[l.length - 1], tw = last.x + last.w0, left = W / 2 - tw / 2; l.forEach((a) => {
    const w = c.words[a.k], on = t >= w.s - 0.02 && (t < (c.words[a.k + 1]?.s ?? c.end)), k = seg(t, c.s - 0.04 + a.k * 0.03, 0.22), pop = on ? 1 + 0.12 * Math.exp(-(t - w.s) * 11) : 1, xx = rtl ? left + tw - a.x - a.w0 : left + a.x;
    g.save(); g.translate(xx + a.w0 / 2, y0 + r * p * 1.26 - p * 0.34); g.scale(outBack(k) * pop, outBack(k) * pop);
    if (on) { g.rotate(-0.025); rr(g, -a.w0 / 2 - p * pad * 0.8, -p * 0.58, a.w0 + p * pad * 1.6, p * 1.14, p * 0.2); g.fillStyle = A; g.fill(); }
    if (!on) { g.lineJoin = "round"; g.lineWidth = p * 0.16; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText(a.w, -a.w0 / 2, p * 0.34); }
    g.fillStyle = on ? inkOn(A) : "#fff"; g.fillText(a.w, -a.w0 / 2, p * 0.34); g.restore();
  }); });
  grain(S, 0.05);
}
function paperQuote(S) {
  const { g, W, H, u, t, D, T, A } = S, P = "#ece7dc", K = "#16140f", k = outExpo(seg(t, 0, 0.9)), x = 60 * u, w = W - 120 * u, h = H * 0.5, y = H * 0.055 + (1 - k) * H * 0.12;
  g.fillStyle = P; g.fillRect(0, 0, W, H); g.globalAlpha = k; clip(g, () => rr(g, x, y, w, h, 44 * u), () => pic(g, S.m(0, t), x, y, w, h, { z: 1.02 + 0.05 * (t / D), fy: 0.25 })); g.globalAlpha = 1;
  const { c } = chunkAt(S, 9, 46), ty = y + h + H * 0.035, room = H - ty - H * 0.13; g.fillStyle = K; g.textBaseline = "alphabetic";
  if (c) {
    const line = c.words.map((q) => q.w).join(" "), rtl = isRtl(line), b = block(g, line, "Serif", w, Math.min(118 * u, room * 0.36), 3, -0.025); g.font = font("Serif", b.px); track(g, -0.025, b.px); let idx = 0; g.textAlign = "left";
    b.lines.forEach((l, r) => { const yy = ty + b.px * (0.86 + r * 1.04); const ws = l.split(" "); let xx = rtl ? x + w : x; const sp = g.measureText(" ").width; ws.forEach((q) => { const wd = c.words[idx++] || c.words[c.words.length - 1], a = seg(t, wd.s - 0.06, 0.25), ww = g.measureText(q).width; if (rtl) xx -= ww; g.globalAlpha = lerp(0.16, 1, a); g.fillText(q, xx, yy); if (rtl) xx -= sp; else xx += ww + sp; }); }); g.globalAlpha = 1;
  }
  // voice line + name
  const by = H - H * 0.07, np = 34 * u; g.font = font("Sans", np); track(g, -0.015, np); g.textAlign = "left"; g.fillStyle = K; g.fillText(T.name, x, by + np * 0.35); const nx = x + Math.min(g.measureText(T.name).width, w * 0.45) + 36 * u, N = 46, bw = (x + w - nx) / N;
  for (let j = 0; j < N; j++) { const at = (j + 0.5) / N, e = S.env ? S.env[Math.floor(at * (S.env.length - 1))] : 0.25 + 0.6 * rnd(j) * Math.abs(Math.sin(j * 0.6)), bh = Math.max(5 * u, e * 62 * u); g.fillStyle = at <= t / D ? K : "rgba(22,20,15,.2)"; rr(g, nx + j * bw, by - bh / 2, bw * 0.5, bh, bw); g.fill(); }
  g.fillStyle = A; g.beginPath(); g.arc(nx + clamp(t / D) * (x + w - nx), by, 11 * u, 0, 7); g.fill();
  grain(S, 0.09);
}

/* ---------- beat sync ---------- */
function hardCut(S) {
  const { g, W, H, u, t, B, T, A } = S, bt = t / B;
  // cuts: every beat, then every two, then a half-beat burst, then a hold
  const cuts = []; for (let b = 0; b < 8; b++) cuts.push(b); for (let b = 8; b < 16; b += 2) cuts.push(b); for (let b = 16; b < 24; b++) cuts.push(b); for (let b = 24; b < 28; b += 0.5) cuts.push(b); cuts.push(28);
  let k = 0; while (k + 1 < cuts.length && bt >= cuts[k + 1] - 1e-6) k++; const lt = (bt - cuts[k]) * B, mv = k % 4, p = outExpo(clamp(lt / 0.45)), z = mv === 0 ? lerp(1.4, 1.04, p) : mv === 1 ? lerp(1.02, 1.12, p) : mv === 2 ? lerp(1.7, 1.25, p) : lerp(1.0, 1.06, p);
  g.save(); if (mv === 3) { g.translate(W / 2, H / 2); g.rotate((1 - p) * 0.09); g.scale(1 + (1 - p) * 0.14, 1 + (1 - p) * 0.14); g.translate(-W / 2, -H / 2); } g.fillStyle = BLACK; g.fillRect(0, 0, W, H); pic(g, S.m(k, lt), 0, 0, W, H, { z: z + lt * 0.03, fx: mv === 2 ? 0.4 : 0.5, fy: mv === 2 ? 0.35 : 0.5 }); g.restore();
  if (k % 4 === 0 && lt < 0.07) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  if (k % 8 === 5) { g.globalCompositeOperation = "multiply"; g.fillStyle = A; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  const ws = list(T.words), end = bt >= 28, wi = Math.floor(bt / 2) % Math.max(1, ws.length), wt = (bt % 2) * B, word = (end ? T.end : ws[wi] || "").toUpperCase();
  if (word && (end || bt < 24)) { const q = end ? (bt - 28) * B : wt, b = block(g, word, "Black", W * 0.92, H * 0.17, end ? 3 : 1, -0.055), s = 1 + 0.25 * Math.exp(-q * 14); if (end) { g.fillStyle = "rgba(8,8,7,.45)"; g.fillRect(0, 0, W, H); } g.save(); g.globalCompositeOperation = end ? "source-over" : "difference"; g.fillStyle = end ? A : "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.translate(W / 2, H / 2); g.scale(s, s); b.lines.forEach((l, j) => g.fillText(l, 0, (j - (b.lines.length - 1) / 2) * b.px * 0.98 + b.px * 0.35)); g.restore(); }
  const mp = 30 * u; g.globalCompositeOperation = "difference"; g.font = font("Mono", mp); track(g, 0, mp); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillText(`${String(k + 1).padStart(2, "0")}/${cuts.length}`, 48 * u, H - 48 * u); g.textAlign = "right"; g.fillText(`${Math.round(60 / B)} BPM`, W - 48 * u, H - 48 * u); g.globalCompositeOperation = "source-over";
  grain(S, 0.09);
}
function triptych(S) {
  const { g, W, H, u, t, B, n, T, A } = S, bt = t / B, bar = Math.floor(bt / 4), q = bt % 4, vert = bar % 4 === 2, whole = bar % 2 === 1, ws = list(T.words), gap = 10 * u * (whole ? 1 - outExpo(clamp(q * 0.9)) : 1);
  g.fillStyle = BLACK; g.fillRect(0, 0, W, H); const bandN = 3;
  for (let b = 0; b < bandN; b++) {
    const step = whole ? 0 : Math.floor(clamp(q - b * 0.5, 0, 3.99) / 1.5), at = whole ? 0 : b * 0.5 + step * 1.5, k = outExpo(clamp(((q - at) * B) / 0.42)), mi = whole ? bar : bar * 3 + b + step, dir = b % 2 ? 1 : -1;
    const bx = vert ? (W / bandN) * b : 0, by = vert ? 0 : (H / bandN) * b, bw = vert ? W / bandN : W, bh = vert ? H : H / bandN;
    clip(g, () => { g.beginPath(); g.rect(bx + (vert && b ? gap / 2 : 0), by + (!vert && b ? gap / 2 : 0), bw - (vert ? gap : 0), bh - (vert ? 0 : gap)); }, () => {
      const off = (1 - k) * (vert ? bh : bw) * dir;
      if (whole) { const e = 1 - outExpo(clamp(q * 0.7)); pic(g, S.m(mi, q * B), 0, 0, W, H, { z: 1.03 + q * 0.012 + e * 0.5, fx: 0.5 + dir * e * 0.5 }); }
      else { if (step || bar) pic(g, S.m(mi + 2, 1), bx, by, bw, bh, { z: 1.1, fy: 0.4 }); pic(g, S.m(mi, q * B), bx + (vert ? 0 : off), by + (vert ? off : 0), bw, bh, { z: 1.04 + 0.03 * q, fy: 0.42 }); }
    });
    const w = (ws[b % Math.max(1, ws.length)] || "").toUpperCase(); if (w && !vert) { const a0 = whole ? clamp(1.6 - q * 0.5) : 1; g.globalAlpha = a0; shade(S, by + bh * 0.35, by + bh, 0.5); g.globalAlpha = 1; const p = fit(g, w, "Black", W * 0.86, bh * 0.5, -0.055), kk = seg(q, b * 0.5 + 0.1, 1.2), vis = whole ? 1 : kk; g.save(); g.globalAlpha = whole ? clamp(1.6 - q * 0.5) : 1; g.font = font("Black", p); track(g, -0.055, p); g.fillStyle = b === 1 ? A : "#fff"; g.textBaseline = "alphabetic"; g.textAlign = b === 1 ? "right" : "left"; if (whole ? clamp(1.6 - q * 0.5) > 0 : true) rise(g, w, b === 1 ? W - 44 * u : 44 * u, by + bh - 36 * u, p, vis); g.restore(); }
  }
  grain(S, 0.07);
}
function whip(S) {
  const { g, W, H, u, t, B, T, A } = S, each = 4 * B, k = Math.floor(t / each + 1e-6), lt = t - k * each, d = 0.17, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], last = Math.round(S.D / each) - 1;
  const move = (idx, off, dir) => { const m = S.m(idx, idx === k ? lt : idx < k ? each + lt : 0); pic(g, m, dir[0] * off * W, dir[1] * off * H, W, H, { z: 1.05 + 0.02 * (idx === k ? lt : 0) }); };
  const blur = (a, b, dir, v) => { const N = 8, sm = Math.min(0.42, v * 0.5); for (let j = 0; j < N; j++) { g.globalAlpha = 1 / (j + 1); const o = (j / (N - 1) - 0.5) * sm; a(o); b(o); } g.globalAlpha = 1; };
  g.fillStyle = BLACK; g.fillRect(0, 0, W, H);
  if (k < last && lt > each - d) { const x = (lt - (each - d)) / d, e = 0.5 * x ** 3, dir = DIR[k % 4]; blur((o) => move(k, -e + o, dir), (o) => move(k + 1, 1 - e + o, dir), dir, 3 * x * x * 0.5); }
  else if (k > 0 && lt < d) { const x = 1 - lt / d, e = 0.5 * x ** 3, dir = DIR[(k - 1) % 4]; blur((o) => move(k, e + o, dir), (o) => move(k - 1, e - 1 + o, dir), dir, 3 * x * x * 0.5); }
  else { const x = lt - d, wob = k ? Math.exp(-x * 8) * Math.sin(x * 26) * 0.012 : 0, dir = DIR[(k + 3) % 4]; g.save(); g.translate(-dir[0] * wob * W, -dir[1] * wob * H); g.scale(1, 1); move(k, 0, dir); g.restore(); if (Math.abs(wob) > 0.001) { g.globalAlpha = 0.999; } g.globalAlpha = 1; }
  const ls = list(T.lines), line = k === last ? T.end : ls[k % Math.max(1, ls.length)];
  if (line) { shade(S, H * 0.45, H, 0.55); const b = block(g, line, "SerifI", W * 0.84, Math.min(210 * u, H * 0.13), 3, -0.03); g.fillStyle = k === last ? A : "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic"; b.lines.forEach((l, j) => rise(g, l, W / 2, H * 0.8 + (j - (b.lines.length - 1) / 2) * b.px * 0.98, b.px, Math.min(seg(t, k * each + d * 0.8 + j * 0.08, 0.6), k === last ? 1 : 1 - seg(lt, each - d - 0.16, 0.14)))); }
  grain(S, 0.06);
}

/* ---------- photo stories ---------- */
function polaroids(S) {
  const { g, W, H, u, t, B, n, T } = S, each = 4 * B, end = n * each, back = inOut(seg(t, end - 0.4, 1.6)), d = g.createRadialGradient(W * 0.35, H * 0.25, 0, W * 0.5, H * 0.5, H * 0.85); d.addColorStop(0, "#5a4838"); d.addColorStop(0.55, "#33281f"); d.addColorStop(1, "#14100c"); g.fillStyle = d; g.fillRect(0, 0, W, H);
  const caps = list(T.caps), pw = Math.min(W * 0.76, H * 0.56), ph = pw * 1.2, cols = n > 4 ? 3 : 2, rows = Math.ceil(n / cols), gs = Math.min((W * 0.92) / (cols * pw * 1.05), (H * 0.72) / (rows * ph * 1.05));
  for (let i = 0; i < n; i++) {
    const s = i * each, k = seg(t, s, 0.62); if (k <= 0) break; const e = outCubic(k), rot = (rnd(i, 3) - 0.5) * 0.24, jx = (rnd(i, 1) - 0.5) * W * 0.1, jy = (rnd(i, 2) - 0.5) * H * 0.07;
    const c = i % cols, r = Math.floor(i / cols), inRow = r === rows - 1 && n % cols ? n % cols : cols, gx = W / 2 + (c - (inRow - 1) / 2) * pw * gs * 1.05, gy = H * 0.44 + (r - (rows - 1) / 2) * ph * gs * 1.05;
    const x = lerp(W / 2 + jx, gx, back), y = lerp(H * 0.47 + jy, gy, back) - (1 - e) * H * 0.5, sc = lerp(1.7, 1, e) * lerp(1, gs, back) * (1 + 0.012 * Math.exp(-Math.max(0, t - s - 0.62) * 10)), up = (1 - e) * 1;
    g.save(); g.translate(x, y); g.rotate(rot * lerp(1, 0.45, back) + (1 - e) * 0.5 * (i % 2 ? 1 : -1)); g.scale(sc, sc); g.globalAlpha = clamp(k * 4);
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = (26 + up * 90) * u; g.shadowOffsetY = (10 + up * 110) * u; g.fillStyle = "#f3efe6"; rr(g, -pw / 2, -ph / 2, pw, ph, 6 * u); g.fill(); g.shadowColor = "transparent";
    const m = pw * 0.065, iw = pw - m * 2; pic(g, S.m(i, t - s), -pw / 2 + m, -ph / 2 + m, iw, iw, { z: 1.02 + 0.05 * clamp((t - s) / 6) });
    // it develops while you watch
    const dv = 1 - outCubic(seg(t, s + 0.3, 1.7)); if (dv > 0) { g.globalAlpha = dv * 0.92; g.fillStyle = "#cfc7b4"; g.fillRect(-pw / 2 + m, -ph / 2 + m, iw, iw); g.globalAlpha = 1; }
    const cp = caps[i]; if (cp) { const p = Math.min(pw * 0.115, fit(g, cp, "Hand", iw * 0.94, pw * 0.115)); g.font = font("Hand", p); track(g, 0, p); g.fillStyle = "#23211c"; g.textAlign = "center"; g.textBaseline = "middle"; const w = g.measureText(cp).width, ck = seg(t, s + 0.75, 0.9); clip(g, () => { g.beginPath(); g.rect(-w / 2 - p, ph / 2 - m * 3.2, (w + p * 2) * ck, m * 3.2); }, () => g.fillText(cp, 0, ph / 2 - m * 1.5)); }
    g.restore();
  }
  const q = seg(t, end + 0.9, 0.9); if (q > 0) { const p = fit(g, T.title, "Hand", W * 0.84, 150 * u); g.font = font("Hand", p); track(g, 0, p); g.fillStyle = "#f3efe6"; g.textAlign = "center"; g.textBaseline = "alphabetic"; const w = g.measureText(T.title).width; clip(g, () => { g.beginPath(); g.rect(W / 2 - w / 2 - p, H * 0.8, (w + 2 * p) * outCubic(q), H * 0.2); }, () => g.fillText(T.title, W / 2, H * 0.92)); }
  const l = g.createRadialGradient(W * (0.9 + 0.1 * Math.sin(t * 0.7)), H * 0.1, 0, W * 0.9, H * 0.1, H * 0.55); l.addColorStop(0, "rgba(255,170,90,.32)"); l.addColorStop(1, "rgba(255,120,60,0)"); g.globalCompositeOperation = "screen"; g.fillStyle = l; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; vignette(S, 0.45); grain(S, 0.1);
}

function page(S, G, i, lt) {
  const { W, H, u, n, T, A } = S, K = "#15130f", P = "#f3f0e8", g = G; g.globalAlpha = 1; g.textBaseline = "alphabetic";
  if (i === 0) {
    pic(g, S.m(0, lt), 0, 0, W, H, { z: 1.02 + lt * 0.008 }); const Sg = { ...S, g }; shade(Sg, H * 0.32, 0, 0.42); shade(Sg, H * 0.6, H, 0.62);
    const p = fit(g, T.mast, "Serif", W * 0.9, H * 0.2, -0.05); g.font = font("Serif", p); track(g, -0.05, p); g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(T.mast, W / 2, H * 0.035 + p * 0.82);
    const mp = 24 * u; g.font = font("Mono", mp); track(g, 0, mp); g.textAlign = "left"; g.fillText(T.issue, W * 0.055, H * 0.035 + p * 0.82 + mp * 2); g.textAlign = "left";
    const b = block(g, T.cover, "SerifI", W * 0.74, 120 * u, 3, -0.025); g.fillStyle = "#fff"; b.lines.forEach((l, j) => g.fillText(l, W * 0.055, H * 0.945 - (b.lines.length - 1 - j) * b.px)); return;
  }
  const ts = list(T.titles), title = ts[(i - 1) % Math.max(1, ts.length)] || "", v = i % 3; g.fillStyle = v === 0 ? A : P; g.fillRect(0, 0, W, H); const col = v === 0 ? inkOn(A) : K; g.fillStyle = col;
  const mp = 24 * u, mg = W * 0.06; g.font = font("Mono", mp); track(g, 0, mp); g.textAlign = "left"; g.fillText(T.mast, mg, H * 0.045); g.textAlign = "right"; g.fillText(String(i * 2 + 10), W - mg, H * 0.045); g.textAlign = "left"; const o = { z: 1.02 + lt * 0.012 };
  if (v === 1) { pic(g, S.m(i, lt), mg, H * 0.075, W - mg * 2, H * 0.56, o); const b = block(g, title, "Serif", W - mg * 2, 200 * u, 3, -0.045); b.lines.forEach((l, j) => rise(g, l, mg - 4 * u, H * 0.66 + b.px * (0.8 + j * 0.9), b.px, seg(lt, 0.35 + j * 0.1, 0.8))); }
  else if (v === 2) { pic(g, S.m(i, lt), W * 0.3, 0, W * 0.7, H * 0.7, o); g.save(); g.translate(W * 0.24, H * 0.7); g.rotate(-Math.PI / 2); const p = fit(g, title, "Serif", H * 0.6, W * 0.23, -0.045); g.font = font("Serif", p); track(g, -0.045, p); g.fillStyle = col; rise(g, title, 0, 0, p, seg(lt, 0.3, 0.9)); g.restore(); const b = block(g, T.cover, "SerifI", W * 0.64, 76 * u, 4, -0.02); g.fillStyle = col; b.lines.forEach((l, j) => rise(g, l, W * 0.3, H * 0.75 + b.px * (0.8 + j * 1.02), b.px, seg(lt, 0.55 + j * 0.08, 0.8))); }
  else { const d = Math.min(W * 0.84, H * 0.5); clip(g, () => { g.beginPath(); g.ellipse(W / 2, H * 0.37, d / 2, d * 0.58, 0, 0, 7); }, () => pic(g, S.m(i, lt), W / 2 - d / 2, H * 0.37 - d * 0.58, d, d * 1.16, o)); const b = block(g, title, "SerifI", W * 0.84, 180 * u, 3, -0.04); g.textAlign = "center"; g.fillStyle = col; b.lines.forEach((l, j) => rise(g, l, W / 2, H * 0.72 + b.px * (0.7 + j * 0.92), b.px, seg(lt, 0.35 + j * 0.1, 0.8))); }
}
function coverStory(S) {
  const { g, W, H, t, B, n } = S, each = 5 * B, fl = 0.85, k = Math.min(n - 1, Math.floor(t / each)), lt = t - k * each, q = k < n - 1 ? seg(lt, each - fl, fl) : 0;
  const A0 = S.layer("pA", W, H); page(S, A0.g, k, lt + (k ? fl : 0));
  if (q <= 0) { g.drawImage(A0.c, 0, 0, W, H); grain(S, 0.06); return; }
  const B0 = S.layer("pB", W, H); page(S, B0.g, k + 1, Math.max(0, lt - (each - fl))); g.drawImage(B0.c, 0, 0, W, H);
  // the page lifts from the right edge and turns over its spine, cut in slices for perspective
  const a = inOut(q) * Math.PI * 0.56, N = 40, sw = W / N; g.fillStyle = `rgba(0,0,0,${0.5 * (1 - q)})`; g.fillRect(0, 0, W, H); let x = 0;
  for (let s = 0; s < N; s++) { const f = s / N, bend = a * (0.35 + 0.95 * f), dx = Math.cos(Math.min(bend, 1.62)) * sw, z = 1 + Math.sin(Math.min(bend, Math.PI / 2)) * f * 0.2, h = H * z; if (dx > 0.05) g.drawImage(A0.c, (s * A0.c.width) / N, 0, A0.c.width / N, A0.c.height, x, (H - h) / 2, dx + 0.8, h); if (dx > 0.05) { g.fillStyle = `rgba(0,0,0,${clamp(Math.sin(Math.min(bend, 1.57)) * 0.42)})`; g.fillRect(x, (H - h) / 2, dx + 0.8, h); } x += dx; }
  const sh = g.createLinearGradient(x, 0, x + W * 0.16, 0); sh.addColorStop(0, "rgba(0,0,0,.4)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sh; g.fillRect(x, 0, W * 0.16, H); grain(S, 0.06);
}

function contactSheet(S) {
  const { g, W, H, u, t, B, n, T, A } = S, cols = 3, rows = 5, fw = 300, fh = 200 * (H / W > 1.2 ? 1.12 : 0.9), gx = 14, strip = 34, rh = fh + strip * 2 + 16, SW = cols * (fw + gx) + gx, SH = rows * rh, pick = 7, cell = (i) => ({ x: gx + (i % cols) * (fw + gx) + fw / 2, y: Math.floor(i / cols) * rh + strip + fh / 2 });
  const path = [4, 5, 8, 10, 6], hop = 3 * B, scan = path.length * hop, out = scan + 1.3, dive = out + 3 * B, full = dive + 1, close = (W / fw) * 0.82, wide = Math.min(W / (SW + 60), H / (SH + 40)), fill = Math.max(W / fw, H / fh);
  let cx, cy, z, rot = 0;
  if (t < scan) { const i = Math.floor(t / hop), a = cell(path[Math.max(0, i - 1)]), b = cell(path[i]), k = i ? outExpo(clamp((t - i * hop) / 0.7)) : 1; cx = lerp(a.x, b.x, k); cy = lerp(a.y, b.y, k); z = close * (1 + 0.012 * (t % hop)); rot = (i % 2 ? 0.02 : -0.02) * k; }
  else { const a = cell(path[path.length - 1]), f = cell(pick), k = inOut(seg(t, scan, 1.3)), q = inOutExpo(seg(t, dive, 1)); cx = lerp(lerp(a.x, SW / 2, k), f.x, q); cy = lerp(lerp(a.y, SH / 2, k), f.y, q); z = Math.exp(lerp(lerp(Math.log(close), Math.log(wide), k), Math.log(fill * 1.01), q)); rot = lerp(-0.02, 0, k); }
  g.fillStyle = "#050505"; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(rot); g.scale(z, z); g.translate(-cx, -cy);
  for (let r = 0; r < rows; r++) {
    const y = r * rh; if ((y + rh - cy) * z < -H * 0.6 || (y - cy) * z > H * 0.6) continue; g.fillStyle = "#15120e"; g.fillRect(-60, y, SW + 120, rh - 16); g.fillStyle = "#cfcabd"; for (let x = -52; x < SW + 60; x += 23) { rr(g, x, y + 9, 13, 16, 3); g.fill(); rr(g, x, y + rh - 16 - 25, 13, 16, 3); g.fill(); }
    for (let c = 0; c < cols; c++) { const i = r * cols + c, p = cell(i), x = p.x - fw / 2, yy = p.y - fh / 2; pic(g, S.m(i, t), x, yy, fw, fh, { z: 1 + (i % 3) * 0.12, fy: 0.4 }); g.fillStyle = "#e9a13b"; g.font = font("Mono", 9); track(g, 0, 9); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillText(`${i + 1}`, x + 2, y + 8); g.fillText(`${i + 1}A`, x + fw * 0.5, y + 8); g.textAlign = "right"; g.fillText("EDITSIDE 400", x + fw - 2, y + rh - 18); g.textAlign = "left"; }
  }
  const mk = seg(t, out - 0.1, 0.7) * (1 - seg(t, dive + 0.3, 0.3)); if (mk > 0) { const f = cell(pick); g.strokeStyle = A; g.lineWidth = 9; g.lineCap = "round"; g.globalAlpha = 0.95; g.beginPath(); for (let a = 0; a <= 60 * mk; a++) { const th = -2.2 + (a / 60) * 7.1, rr2 = 1 + 0.03 * Math.sin(a * 0.4) + a * 0.0012, x = f.x + Math.cos(th) * fw * 0.6 * rr2, y = f.y + Math.sin(th) * fh * 0.66 * rr2; if (a) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.restore(); vignette(S, 0.4 * (1 - seg(t, dive, 1)));
  const e = t - full; if (e > -0.2) { shade(S, H * 0.4, H, 0.75); const b = block(g, T.title, "Sans", W * 0.86, 150 * u, 3, -0.05), y = H * 0.9 - (b.lines.length - 1) * b.px * 1.02 - 60 * u; g.fillStyle = BONE; g.textAlign = "left"; g.textBaseline = "alphabetic"; b.lines.forEach((l, j) => rise(g, l, W * 0.06, y + j * b.px * 1.02, b.px, seg(e, -0.1 + j * 0.1, 0.8))); const p = 50 * u; g.font = font("Sans", p); track(g, -0.01, p); g.fillStyle = A; rise(g, T.line, W * 0.06, H * 0.9 + p * 0.5, p, seg(e, 0.25, 0.8)); }
  grain(S, 0.1);
}

const f = (k, label, def, long) => ({ k, label, def, long });
export const CATS = [["all", "All"], ["product", "Product ads"], ["talk", "Talking + captions"], ["beat", "Beat sync"], ["photo", "Photo stories"]];
export const TEMPLATES = [
  { id: "first-drop", name: "First Drop", cat: "product", desc: "The product opens beat by beat, then lands on your colour.", bpm: 124, music: "house", min: 1, max: 6, accent: "#d4ff3a", poster: 0.42, dur: (n, B) => (4 + 4 * n + 7) * B, draw: firstDrop, fields: [f("kicker", "Small label", "Now live"), f("name", "Product name", "Glow Oil"), f("line", "One line", "Cleanses in sixty seconds."), f("cta", "Button", "Shop the drop")], demo: [I(OIL.product), I(OIL.moss), I(OIL.silk)] },
  { id: "behind-you", name: "Behind You", cat: "talk", desc: "One huge word sits behind the speaker and follows the script.", bpm: 88, music: "soft", min: 1, max: 1, talk: true, needsMask: true, accent: "#ff5a36", poster: 0.3, draw: behindYou, fields: [f("word", "Word when nobody speaks", "Daily")], demo: [I(TUB.hold)], demoMask: true, script: say("I take one scoop every single morning. It keeps my whole routine simple and honestly it works.") },
  { id: "hard-cut", name: "Hard Cut", cat: "beat", desc: "A cut on every beat, a burst before the drop, one clean ending.", bpm: 140, music: "trap", min: 3, max: 12, accent: "#d4ff3a", poster: 0.2, dur: (n, B) => 34 * B, draw: hardCut, fields: [f("words", "Words, comma separated", "Fresh, Fits, Every, Day"), f("end", "Last line", "Out now")], demo: [V(8738298), V(5561960), V(15689185), V(7539227), V(9710787), V(8055973)] },
  { id: "polaroids", name: "Polaroids", cat: "photo", desc: "Prints fall on the table and develop while you watch.", bpm: 82, music: "lofi", min: 2, max: 9, accent: "#e9a13b", poster: 0.55, dur: (n, B) => n * 4 * B + 4.6, draw: polaroids, fields: [f("caps", "Captions, comma separated", "slow morning, on the shelf, soft light, still life"), f("title", "Closing note", "made with care")], demo: [I(OIL.silk), I(U.tube), I(U.serumHand), I(OIL.moss)] },
  { id: "price-drop", name: "Price Drop", cat: "product", desc: "The old price is struck out and rolls down to the new one.", bpm: 116, music: "funk", min: 1, max: 4, accent: "#ffd02b", poster: 0.72, dur: (n, B) => Math.max(20, 4 * n + 8) * B, draw: priceDrop, fields: [f("name", "Product name", "Studio headphones"), f("was", "Old price", "$129"), f("now", "New price", "$79"), f("note", "Offer", "This week only"), f("cta", "Button", "Get the deal")], demo: [I(U.phonesClay), I(U.phonesYellow), I(U.phonesWhite)] },
  { id: "word-pop", name: "Word Pop", cat: "talk", desc: "Heavy captions, live word in a colour block, punch-in on each line.", bpm: 96, music: "soft", min: 1, max: 1, talk: true, accent: "#d4ff3a", poster: 0.3, draw: wordPop, fields: [], demo: [V(6956637)], script: say("Okay this just arrived and the box alone feels expensive. Let me show you what is inside.") },
  { id: "contact-sheet", name: "Contact Sheet", cat: "photo", desc: "The camera hunts across a film sheet, circles one frame and dives in.", bpm: 96, music: "cinema", min: 3, max: 15, accent: "#ff3b2f", poster: 0.66, dur: (n, B) => 18 * B + 1.3 + 1 + 3, draw: contactSheet, fields: [f("title", "Title", "The one we kept."), f("line", "Line below", "Autumn collection")], demo: [I(U.shoeBeige), I(U.perfAmber), I(U.watchRound), I(U.budsDark), I(U.sunGold), I(U.camera), I(U.perfPink), I(U.serum), I(U.jar)] },
  { id: "whip-pan", name: "Whip Pan", cat: "beat", desc: "Clips thrown past the camera with real motion blur.", bpm: 128, music: "house", min: 3, max: 8, accent: "#ffffff", poster: 0.1, dur: (n, B) => Math.max(5, n) * 4 * B, draw: whip, fields: [f("lines", "Lines, comma separated", "pour it, blend it, wear it, repeat"), f("end", "Last line", "your day, better")], demo: [V(6963730), V(8802332), V(7290889), V(7615789), V(8479189)] },
  { id: "cover-story", name: "Cover Story", cat: "photo", desc: "Your photos become a magazine and the pages really turn.", bpm: 92, music: "lofi", min: 2, max: 8, accent: "#ff5a36", poster: 0.08, dur: (n, B) => n * 5 * B + 1.2, draw: coverStory, fields: [f("mast", "Magazine name", "Objects"), f("issue", "Issue", "Issue 01"), f("cover", "Cover line", "Things worth keeping close"), f("titles", "Page titles, comma separated", "Soft focus, Slow care, Good light")], demo: [I(TUB.hold), I(U.jar), I(U.perfHand), I(U.orangeSkin)] },
  { id: "three-reasons", name: "Three Reasons", cat: "product", desc: "The camera moves to a new detail for each selling point.", bpm: 104, music: "funk", min: 1, max: 4, accent: "#ffb21a", poster: 0.4, dur: (n, B, T) => (4 + 5 * ([T.r1, T.r2, T.r3].filter(Boolean).length || 1) + 7) * B, draw: threeReasons, fields: [f("head", "Headline", "Three reasons it sells out"), f("r1", "Reason 1", "Fits in any pocket"), f("r2", "Reason 2", "Charges in its own case"), f("r3", "Reason 3", "Stays in when you run"), f("end", "Closing line", "Hear it yourself."), f("cta", "Button", "Order yours")], demo: [I(U.budsOpen)] },
  { id: "paper-quote", name: "Paper Quote", cat: "talk", desc: "Calm interview card with a serif transcript that inks in.", bpm: 80, music: "lofi", min: 1, max: 1, talk: true, accent: "#ff5a36", poster: 0.4, draw: paperQuote, fields: [f("name", "Name", "Your name")], demo: [V(5561960)], script: say("We made it because nothing else lasted. So we started again, from the fabric up.", 0.38) },
  { id: "triptych", name: "Triptych", cat: "beat", desc: "Three bands trade pictures on the beat, then lock into one.", bpm: 112, music: "funk", min: 3, max: 12, accent: "#ff8a3c", poster: 0.1, dur: (n, B) => 24 * B, draw: triptych, fields: [f("words", "Three words, comma separated", "Colour, Shape, Light")], demo: [V(7290889), V(8738298), V(7815884), V(9710787), V(6801666), V(8516555)] },
];
export const byId = (id) => TEMPLATES.find((x) => x.id === id);
export const defaults = (tpl) => Object.fromEntries(tpl.fields.map((x) => [x.k, x.def]));
export const ACCENTS = ["#d4ff3a", "#ffd02b", "#ff8a3c", "#ff5a36", "#ff9ecb", "#8ab8ff", "#7de0b8", "#ffffff"];
export const DEMO_MASK = { l: "50,41,39,37,36,35,35,34,33,33,32,32,31,31,30,29,29,29,29,29,28,25,23,21,19,18,17,16,16,15,15,16,15,15,16,16,17,18,18,19,19,20,21,20,20,20,20,20,21,21,21,20,20,20,20", r: "52,56,60,62,63,65,66,67,68,69,70,71,71,72,72,73,73,73,72,78,80,81,83,92,93,93,93,92,92,91,90,90,89,88,86,85,84,84,84,84,85,85,86,87,95,96,97,96,96,97,95,94,94,93,94", y0: 9, rows: 64, w: 720, h: 1080 };
