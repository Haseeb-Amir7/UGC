// One function paints one moment of the edit. The preview and the MP4 export both call it, so
// what you see is what you get.
import { clamp, lerp, seg, outExpo, outCubic, inOut, inOutExpo, outBack, rnd, pic, rr, clip } from "@/lib/templates/kit";
import { styleById } from "@/lib/templates/capstyles";
import { segs, total, at, placed, wordsOf } from "./doc";
import { gradeOf, isPlain, makeGrader } from "./grade";
import { drawTitle } from "./titles";
import { sceneById, sceneBack, sceneFront } from "./scenes";

export const FXS = [["punch", "Punch zoom", 1.5], ["push", "Slow push", 3], ["shake", "Shake", 0.6], ["flash", "Flash", 0.4], ["glitch", "Glitch", 0.7], ["tape", "Tape", 1.6], ["leak", "Light leak", 1.8], ["mono", "Mono moment", 1.6], ["focus", "Focus in", 0.8], ["spot", "Spotlight", 2], ["confetti", "Confetti", 2.4]].map(([id, name, d]) => ({ id, name, d }));
export const TRANS = [["none", "Cut"], ["dissolve", "Dissolve"], ["flash", "Flash"], ["dip", "Dip to black"], ["whip", "Whip pan"], ["zoom", "Zoom blur"], ["glitch", "Glitch"], ["spin", "Spin"], ["push", "Push"], ["up", "Slide up"], ["circle", "Circle"], ["bars", "Bars"]].map(([id, name]) => ({ id, name }));
const OVER = new Set(["dissolve", "push", "up", "circle", "bars"]);

// a real change of scene, not a pause that was taken out
export const sceneCut = (S, i) => i > 0 && (S[i].c.a !== S[i - 1].c.a || Math.abs(S[i].c.s - S[i - 1].c.e) > 2.2);
export function transAt(doc, i) { const S = segs(doc); if (i <= 0 || i >= S.length) return null; const id = S[i].c.tr ?? (sceneCut(S, i) || doc.trans.all ? doc.trans.id : "none"); if (!id || id === "none") return null; return { id, d: Math.min(doc.trans.d || 0.4, S[i].d * 0.8, S[i - 1].d * 0.8), t: S[i].t, over: OVER.has(id) }; }

const dim = (S, m) => (m ? { el: m.el, w: m.w, h: m.h } : null);
// every picture this moment needs: the main clip plus B-roll on top
export function needs(doc, t) { const p = at(doc, t), out = p ? [{ key: "main", a: p.c.a, src: p.src, clip: p.c, i: p.i }] : []; for (const it of placed(doc)) if (it.kind === "broll" && t >= it.t && t < it.t + it.d) out.push({ key: it.id, a: it.m, src: (it.from || 0) + (t - it.t), item: it }); return out; }
export const needsMask = (doc, t, who = null) => (doc.scene && sceneById(doc.scene)?.mask !== false && t != null && (() => { const p = at(doc, t); return !!p && !!who?.(p.c.a, p.src); })()) || doc.bg !== "none" || placed(doc).some((i) => i.kind === "text" && i.style === "behind" && (t == null || (t >= i.t && t < i.t + i.d)));

export function makeStage(W, H, { grader = true } = {}) {
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { alpha: true }); g.imageSmoothingQuality = "high"; return { c, g }; };
  let gl = null; if (grader) try { gl = makeGrader(); } catch { gl = null; }
  const sm = document.createElement("canvas"); return { W, H, u: Math.min(W, H * 0.76) / 1080, base: mk(), hold: mk(), cut: mk(), sm, gl, holdFor: null, free() { gl?.free(); } };
}

const wash = (R, g, m, k = 0.42) => { const s = R.sm, w = 40, h = Math.max(8, Math.round((40 * R.H) / R.W)); if (s.width !== w || s.height !== h) { s.width = w; s.height = h; } pic(s.getContext("2d"), m, 0, 0, w, h); g.save(); g.imageSmoothingQuality = "high"; g.drawImage(s, 1, 1, w - 2, h - 2, 0, 0, R.W, R.H); g.fillStyle = `rgba(8,8,7,${k})`; g.fillRect(0, 0, R.W, R.H); g.restore(); };
function boxOf(R, doc, m) { const { W, H } = R; if (doc.frame === "card") { const w = W * 0.9, h = H > W ? H * 0.56 : H * 0.84; return { x: (W - w) / 2, y: H > W ? H * 0.2 : H * 0.08, w, h, r: 36 * R.u, bg: true, cover: true }; } if (doc.fill !== "crop") { const s = Math.min(W / m.w, H / m.h), w = m.w * s, h = m.h * s; if (w < W * 0.985 || h < H * 0.985) return { x: (W - w) / 2, y: (H - h) / 2, w, h, r: 0, bg: true, solid: doc.fill === "fit" }; } return { x: 0, y: 0, w: W, h: H, r: 0 }; }

// a full look: the set, the graphics behind, the person in front
function staged(R, doc, sc, g, m, c, cam, f, mask, beat, t) {
  const { W, H, u } = R, T = f || {}, o = { z: c.z * cam.z, fx: c.x ?? T.x ?? 0.5, fy: c.y ?? T.y ?? 0.38 }, src = mask?.frame || m, move = (gg) => { if (cam.rot || cam.dx || cam.dy) { gg.translate(W / 2 + cam.dx * W, H / 2 + cam.dy * H); gg.rotate(cam.rot); gg.translate(-W / 2, -H / 2); } }, draw = (gg, mm) => { gg.save(); move(gg); pic(gg, mm, 0, 0, W, H, o); gg.restore(); }, k = R.cut.g;
  const S = { R, g, W, H, u, t, beat, track: f, person: !!mask && sc.mask !== false, cam, foot: (gg) => draw(gg, sc.mask === false || !mask ? m : src), wide: (x, y, w, h, z) => { const s = Math.max(w / m.w, h / m.h), vh = h / s / m.h, vw = w / s / m.w, hy = T.hy != null ? (T.y ?? 0.4) * (1 - Math.min(1, H / Math.max(W / m.w, H / m.h) / m.h)) + T.hy * Math.min(1, H / Math.max(W / m.w, H / m.h) / m.h) : 0.42, hx = T.hx != null ? (T.x ?? 0.5) * (1 - Math.min(1, W / Math.max(W / m.w, H / m.h) / m.w)) + T.hx * Math.min(1, W / Math.max(W / m.w, H / m.h) / m.w) : 0.5; const q = Math.max(1, z * c.z); pic(g, m, x, y, w, h, { z: q, fx: vw / q > 0.999 ? 0.5 : clamp((hx - vw / q / 2) / (1 - vw / q)), fy: vh / q > 0.999 ? 0.4 : clamp((hy - (vh / q) * 0.42) / (1 - vh / q)) }); },
    cutout: (ps = 1) => { // the whole picture is used, so a smaller speaker is not cut at the old frame edge
      const full = (mm) => { const s = Math.max(W / mm.w, H / mm.h) * Math.max(1, o.z); k.save(); k.translate(W / 2, H); k.scale(ps, ps); k.translate(-W / 2, -H); move(k); k.drawImage(mm.el, -(mm.w * s - W) * clamp(o.fx), -(mm.h * s - H) * clamp(o.fy), mm.w * s, mm.h * s); k.restore(); };
      k.globalCompositeOperation = "source-over"; k.clearRect(0, 0, W, H); full(mask); k.globalCompositeOperation = "destination-in"; full(mask); full(mask); if (ps < 0.99) { const s = Math.max(W / m.w, H / m.h) * Math.max(1, o.z), x0 = W / 2 + (-(m.w * s - W) * clamp(o.fx) - W / 2) * ps, x1 = x0 + m.w * s * ps, e = W * 0.05; if (x0 > -e || x1 < W + e) { const q = k.createLinearGradient(x0, 0, x1, 0), z = Math.min(0.2, e / (x1 - x0)); q.addColorStop(0, "rgba(0,0,0,0)"); q.addColorStop(z, "#000"); q.addColorStop(1 - z, "#000"); q.addColorStop(1, "rgba(0,0,0,0)"); k.fillStyle = q; k.fillRect(0, 0, W, H); } } k.globalCompositeOperation = "source-in"; full(src); k.globalCompositeOperation = "source-over"; return R.cut.c; }, tint: (col) => { R.tint ||= (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; })(); const q = R.tint.getContext("2d"); q.globalCompositeOperation = "copy"; q.drawImage(R.cut.c, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = col; q.fillRect(0, 0, W, H); return R.tint; } };
  sceneBack(doc, sc, S); return S;
}
function footage(R, doc, g, m, c, cam, track, mask, behind, t) {
  const { W, H } = R, b = boxOf(R, doc, m), f = track || {}, o = { z: c.z * cam.z, fx: c.x ?? f.x ?? 0.5, fy: c.y ?? f.y ?? 0.38 };
  if (b.bg) { if (b.solid) { g.fillStyle = "#0b0b0a"; g.fillRect(0, 0, W, H); } else wash(R, g, m); }
  const src = mask?.frame || m, draw = (gg, mm) => { gg.save(); if (cam.rot || cam.dx || cam.dy) { gg.translate(W / 2 + cam.dx * W, H / 2 + cam.dy * H); gg.rotate(cam.rot); gg.translate(-W / 2, -H / 2); } pic(gg, mm, b.x, b.y, b.w, b.h, o); gg.restore(); };
  const go = () => {
    if (!mask) { draw(g, m); if (behind) behind(g); return; }
    if (doc.bg === "none") draw(g, src); else if (doc.bg === "blur") wash(R, g, src, 0.12); else if (doc.bg === "mono") { draw(g, src); g.save(); g.globalCompositeOperation = "saturation"; g.fillStyle = "#808080"; g.fillRect(0, 0, W, H); g.restore(); } else if (doc.bg === "dim") { draw(g, src); g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(0, 0, W, H); } else { g.fillStyle = doc.bg; g.fillRect(0, 0, W, H); const q = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.hypot(W, H) * 0.6); q.addColorStop(0, "rgba(255,255,255,.18)"); q.addColorStop(1, "rgba(0,0,0,.28)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    behind?.(g); const k = R.cut.g; k.globalCompositeOperation = "source-over"; k.clearRect(0, 0, W, H); draw(k, mask); k.globalCompositeOperation = "source-in"; draw(k, src); k.globalCompositeOperation = "source-over"; g.drawImage(R.cut.c, 0, 0);
  };
  if (b.r) clip(g, () => rr(g, b.x, b.y, b.w, b.h, b.r), go); else if (b.bg) clip(g, () => { g.beginPath(); g.rect(b.x, b.y, b.w, b.h); }, go); else go();
}
function broll(R, g, it, m, t, split) {
  const { W, H, u } = R, lt = t - it.t, a = outCubic(clamp(lt / 0.28)), z = 1.03 + 0.09 * (lt / Math.max(1, it.d)), o = it.d - lt, e = clamp(o / 0.2); if (!m) return;
  if (it.lay === "card") { const w = W * (H > W ? 0.8 : 0.42), h = Math.min(H * 0.38, (w * m.h) / m.w), x = H > W ? (W - w) / 2 : W * 0.54, y = H * (H > W ? 0.09 : 0.14), k = outBack(clamp(lt / 0.42), 1.3) * e; if (k <= 0) return; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.rotate((1 - a) * -0.05); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 50 * u; rr(g, -w / 2, -h / 2, w, h, 30 * u); g.fillStyle = "#111"; g.fill(); g.shadowColor = "transparent"; clip(g, () => rr(g, -w / 2, -h / 2, w, h, 30 * u), () => pic(g, m, -w / 2, -h / 2, w, h, { z })); g.restore(); return; }
  if (it.lay === "split" || split) { const k = outExpo(clamp(lt / 0.5)) * inOut(e), h = H * 0.5; g.save(); g.translate(0, (k - 1) * h); clip(g, () => { g.beginPath(); g.rect(0, 0, W, h); }, () => pic(g, m, 0, 0, W, h, { z })); g.restore(); return; }
  g.save(); g.globalAlpha = Math.min(a, e); pic(g, m, 0, 0, W, H, { z }); g.restore();
}

export function drawFrame(R, g, doc, t, { get, mask = null, trackOf = null, env = null } = {}) {
  const { W, H, u } = R, S = segs(doc), D = S.D; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; const p = at(doc, t);
  if (!p) { g.fillStyle = "#0b0b0a"; g.fillRect(0, 0, W, H); return; }
  const items = placed(doc), live = items.filter((i) => t >= i.t && t < i.t + i.d), v = gradeOf(doc.look), cam = { z: 1, dx: 0, dy: 0, rot: 0 }; let flash = 0, dark = 0; const after = [];
  if (doc.jump && p.i % 2 === 1 && !sceneCut(S, p.i)) cam.z *= 1.13;
  for (const it of live) if (it.kind === "fx") { const lt = t - it.t, k = lt / it.d, z = it.z ?? 0.16; switch (it.fx) {
    case "punch": cam.z *= 1 + z * outExpo(clamp(lt / 0.35)) * (1 - inOut(clamp((lt - it.d + 0.5) / 0.5))); break;
    case "push": cam.z *= 1 + z * inOut(clamp(lt / Math.max(0.5, it.d - 0.5))) * (1 - inOut(clamp((lt - it.d + 0.45) / 0.45))); break;
    case "shake": { const q = (1 - k) ** 1.5 * 0.022; cam.z *= 1.06; cam.dx += Math.sin(lt * 71) * q; cam.dy += Math.cos(lt * 57) * q; cam.rot += Math.sin(lt * 43) * q * 0.5; break; }
    case "flash": flash = Math.max(flash, (1 - k) ** 2 * 0.95); break; case "glitch": v.glitch = Math.max(v.glitch || 0, 0.9 * (1 - k * 0.6)); break; case "tape": v.tape = 1; v.grain += 0.3; break; case "mono": v.sat = -1; v.contrast += 0.12; break;
    case "focus": { const q = 1 - outCubic(clamp(k)); v.zoomB = Math.max(v.zoomB || 0, q * 0.3); v.blurX = q * 0.03; v.blurY = q * 0.03; break; } case "spot": v.vig = lerp(v.vig, 1.25, Math.min(1, lt / 0.3, (it.d - lt) / 0.3)); v.bright -= 0.03; break;
    case "leak": after.push(() => { const q = Math.sin(Math.PI * k); g.save(); g.globalCompositeOperation = "screen"; [["255,120,40", 0.15 + k * 0.9, 0.2, 0.75], ["255,60,90", 1.05 - k * 0.8, 0.75, 0.6], ["255,200,90", k * 1.1, 0.95, 0.5]].forEach(([c, x, y, r]) => { const d = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * Math.max(W, H) * 0.7); d.addColorStop(0, `rgba(${c},${0.75 * q})`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.fillRect(0, 0, W, H); }); g.restore(); }); break;
    case "confetti": after.push(() => { const C = [doc.accent, "#ffffff", "#ff5a4a", "#5cc8ff", "#ffd23f"]; g.save(); for (let i = 0; i < 90; i++) { const a = rnd(i, 3) * 0.9, x0 = rnd(i, 1), vx = (rnd(i, 2) - 0.5) * 0.5, y = -0.08 + lt * (0.28 + rnd(i, 4) * 0.35) + lt * lt * 0.1 - a * 0.25, x = x0 + vx * lt * 0.4 + Math.sin(lt * 3 + i) * 0.012; if (y > 1.05) continue; g.save(); g.translate(x * W, y * H); g.rotate(lt * (2 + rnd(i, 5) * 6) * (i % 2 ? 1 : -1)); g.scale(1, Math.cos(lt * 7 + i)); g.globalAlpha = clamp((it.d - lt) / 0.4); g.fillStyle = C[i % 5]; const s = (16 + rnd(i, 6) * 14) * u; g.fillRect(-s / 2, -s / 3, s, s * 0.62); g.restore(); } g.restore(); }); break; } }
  // transitions: the ones that need one picture at a time work on both sides of the cut
  const tin = transAt(doc, p.i), tout = transAt(doc, p.i + 1); let over = null;
  for (const [tr, side] of [[tin, 1], [tout, -1]]) { if (!tr) continue; if (tr.over) { if (side > 0 && t < tr.t + tr.d) over = { id: tr.id, k: inOut((t - tr.t) / tr.d) }; continue; } const x = Math.abs(t - tr.t) / (tr.d / 2); if (x >= 1) continue; const I = 1 - x, e = I * I * (3 - 2 * I);
    if (tr.id === "flash") flash = Math.max(flash, e); else if (tr.id === "dip") dark = Math.max(dark, e); else if (tr.id === "glitch") { v.glitch = Math.max(v.glitch || 0, e); v.ca = (v.ca || 0) + e * 0.012; } else if (tr.id === "whip") { cam.z *= 1 + 0.42 * e; cam.dx += side * 0.19 * e; v.blurX = 0.2 * e; } else if (tr.id === "zoom") { cam.z *= side > 0 ? 1 + 0.3 * e : 1 + 0.75 * e; v.zoomB = 0.42 * e; } else if (tr.id === "spin") { cam.z *= 1 + 0.75 * e; cam.rot += side * -0.42 * e; v.zoomB = 0.16 * e; } }
  const b = R.base.g, main = get("main"); b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = "source-over"; const A = doc.accent, T = { W, H, u, A };
  const backs = live.filter((i) => i.kind === "text" && i.style === "behind"), behind = backs.length ? (gg) => backs.forEach((i) => drawTitle({ ...T, g: gg }, i, t - i.t)) : null;
  const sc = doc.scene ? sceneById(doc.scene) : null, beat = sc ? live.filter((i) => i.kind === "gfx").at(-1) || null : null; let stage = null;
  if (main && sc) { stage = staged(R, doc, sc, b, main, p.c, cam, trackOf?.(p.c.a, p.src), mask, beat, t); behind?.(b); } else if (main) footage(R, doc, b, main, p.c, cam, trackOf?.(p.c.a, p.src), mask, behind, t); else { b.fillStyle = "#0b0b0a"; b.fillRect(0, 0, W, H); }
  for (const it of live) if (it.kind === "broll") broll(R, b, it, dim(R, get(it.id)), t, sc?.split);
  if (over && R.holdFor === p.c.id) { const o = R.hold.c, k = over.k; if (over.id === "dissolve") { b.globalAlpha = 1 - k; b.drawImage(o, 0, 0); b.globalAlpha = 1; } else { const c = R.cut.g; c.globalCompositeOperation = "copy"; c.drawImage(R.base.c, 0, 0); c.globalCompositeOperation = "source-over"; if (over.id === "push") { b.drawImage(o, -W * k, 0); b.drawImage(R.cut.c, W * (1 - k), 0); } else if (over.id === "up") { b.drawImage(o, 0, -H * k); b.drawImage(R.cut.c, 0, H * (1 - k)); } else if (over.id === "circle") { b.drawImage(o, 0, 0); clip(b, () => { b.beginPath(); b.arc(W / 2, H / 2, Math.max(0.1, k * Math.hypot(W, H) * 0.52), 0, 7); }, () => b.drawImage(R.cut.c, 0, 0)); } else { b.drawImage(o, 0, 0); clip(b, () => { b.beginPath(); for (let i = 0; i < 6; i++) { const q = clamp(k * 1.6 - i * 0.12); b.rect((i * W) / 6, i % 2 ? H * (1 - q) : 0, W / 6 + 1, H * q); } }, () => b.drawImage(R.cut.c, 0, 0)); } } }
  if (tout?.over && t > tout.t - 0.14 && !over) { R.hold.g.globalCompositeOperation = "copy"; R.hold.g.drawImage(R.base.c, 0, 0); R.holdFor = S[p.i + 1].c.id; }
  g.drawImage(R.gl && !isPlain(v) && !R.gl.lost() ? R.gl.run(R.base.c, v, t) : R.base.c, 0, 0);
  if (stage && !live.some((i) => i.kind === "broll" && i.lay === "full")) sceneFront(doc, sc, { ...stage, g });
  after.forEach((f) => f()); if (flash > 0.01) { g.fillStyle = `rgba(255,255,255,${Math.min(1, flash)})`; g.fillRect(0, 0, W, H); } if (dark > 0.01) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(0, 0, W, H); }
  if (doc.bars) { const h = H > W ? H * 0.085 : H * 0.115; g.fillStyle = "#000"; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
  for (const it of live) { if (it.kind === "text" && it.style !== "behind") drawTitle({ ...T, g }, it, t - it.t); if (it.kind === "emoji") { const lt = t - it.t, k = outBack(clamp(lt / 0.35), 2.2) * clamp((it.d - lt) / 0.2), s = 190 * u * (it.size || 1); if (k > 0) { g.save(); g.translate(W * (it.x ?? 0.5), H * (it.y ?? 0.3) + Math.sin(lt * 4) * s * 0.03); g.scale(k, k); g.rotate(Math.sin(lt * 5) * 0.06); g.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = s * 0.12; g.fillText(it.text, 0, 0); g.restore(); } } }
  const cp = doc.caps; if (cp.on && !live.some((i) => i.nocap)) { const ws = wordsOf(doc), st = styleById(cp.style); if (ws.length && st) { const C = { g, W, H, u, t, D, De: D, words: ws, A: cp.color || st.accent || A, env, cap: { y: sc && beat && cp.y < 0.5 ? sc.caps[1] : cp.y, size: cp.size } }; g.save(); try { st.words(C); } finally { g.restore(); if ("letterSpacing" in g) g.letterSpacing = "0px"; } } }
  if (doc.progress) { const h = Math.max(4, 9 * u); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, H - h, W, h); g.fillStyle = A; g.fillRect(0, H - h, W * (t / D), h); }
}
