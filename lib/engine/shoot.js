// Browser side of the photoshoot: exact studio renders with the real product cutout, reference
// preparation, AI engine calls (server engines and Puter in the browser) and the QA check.
import { makeCutout, canvasOf, palette } from "./image";
import { drawStudioPose, drawBackdrop } from "./studio";
import { getBackdrop } from "../shared/studio";
import { ASPECTS, buildPrompt, castPrompt, lockable, scenePrompt } from "../shared/shoot";

const toBlob = (c, type = "image/png", q) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));
const rand = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// ---- product prep ------------------------------------------------------------------------------
let cache = { file: null, cut: null, pal: null };
// the analysis tells us where the product is in the upload; props around it (a soap dish, a brush,
// flowers) must not become part of the "product" that gets composited into ads
const boxes = new WeakMap();
export function setProductBox(file, box) { if (file && box) boxes.set(file, box); }
async function cropToProduct(file) {
  const box = boxes.get(file);
  if (!box) return file;
  const [x0, y0, x1, y1] = box;
  if ((x1 - x0) * (y1 - y0) > 0.8) return file;          // the product already fills the photo
  const bmp = await createImageBitmap(file);
  const pad = 0.06, W = bmp.width, H = bmp.height;
  const sx = Math.max(0, (x0 - pad * (x1 - x0)) * W), sy = Math.max(0, (y0 - pad * (y1 - y0)) * H);
  const ex = Math.min(W, (x1 + pad * (x1 - x0)) * W), ey = Math.min(H, (y1 + pad * (y1 - y0)) * H);
  const c = canvasOf(Math.round(ex - sx), Math.round(ey - sy));
  c.getContext("2d").drawImage(bmp, sx, sy, ex - sx, ey - sy, 0, 0, c.width, c.height);
  return c.convertToBlob ? c.convertToBlob({ type: "image/png" }) : new Promise((r) => c.toBlob(r, "image/png"));
}
export async function productCutout(file, onLog) {
  const key = boxes.get(file)?.join(",") || "";
  if (cache.file !== file || cache.key !== key) {
    const c = await makeCutout(await cropToProduct(file), onLog);
    cache = { file, key, cut: c.canvas, pal: palette(c.canvas), method: c.method };
  }
  return cache;
}

// <=512px references: main product (cutout on light grey so the model sees clean edges) + extra angles
export async function referenceBlobs(file, extras = []) {
  const { cut } = await productCutout(file);
  const out = [];
  const pad = (src, bg) => {
    const s = Math.min(1, 440 / Math.max(src.width, src.height));
    const w = Math.round(src.width * s), h = Math.round(src.height * s);
    const c = canvasOf(512, 512), x = c.getContext("2d");
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, 512, 512); }
    x.drawImage(src, (512 - w) / 2, (512 - h) / 2, w, h);
    return c;
  };
  out.push(await toBlob(pad(cut, "#ededed")));
  for (const f of extras.slice(0, 3)) {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    out.push(await toBlob(pad(bmp, "#ededed"), "image/jpeg", 0.9));
  }
  return out;
}

// downscale for upload/QA, also validates that the file really is a decodable image
export async function shrink(blob, max = 768, type = "image/jpeg") {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = canvasOf(Math.round(bmp.width * s), Math.round(bmp.height * s));
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return toBlob(c, type, 0.88);
}

// ---- exact studio renders ------------------------------------------------------------------
function silhouette(cut, color) {
  const c = canvasOf(cut.width, cut.height), x = c.getContext("2d");
  x.drawImage(cut, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
const fit = (cut, w, h) => { const s = Math.min(w / cut.width, h / cut.height); return [cut.width * s, cut.height * s]; };
function contactShadow(ctx, cx, y, w, alpha) {
  const g = ctx.createRadialGradient(cx, y, 0, cx, y, w / 2);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save(); ctx.translate(cx, y); ctx.scale(1, 0.09); ctx.translate(-cx, -y); ctx.fillStyle = g; ctx.fillRect(cx - w / 2, y - w / 2, w, w); ctx.restore();
}
const tint = (hex, f) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${c.map((v) => Math.round(v + (255 - v) * f)).join(",")})`; };

export function renderStudio(ctx, style, cut, W, H, { seed = 1, accent = "#c9b8a6", backdrop = "red", variation = 0 } = {}) {
  const r = rand(seed), land = W > H;
  const box = land ? [W * 0.45, H * 0.6] : [W * 0.72, H * 0.56];
  ctx.save();
  if (style === "campaign") {
    drawStudioPose(ctx, ["hero", "block", "lean"][variation % 3], cut, getBackdrop(backdrop)?.hex || "#a51f2d", W, H, seed);
  } else if (style === "white" || style === "catalog" || style === "front") {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    if (style !== "catalog") {
      const g = ctx.createRadialGradient(W / 2, H * 0.85, 0, W / 2, H * 0.85, Math.max(W, H) * 0.8);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.06)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const [pw, ph] = style === "catalog" ? fit(cut, W * 0.82, H * 0.82) : fit(cut, ...box);
    const cx = W / 2, base = style === "catalog" ? (H + ph) / 2 : H * (land ? 0.86 : 0.78);
    contactShadow(ctx, cx, base - ph * 0.01, pw * 1.05, style === "catalog" ? 0.16 : 0.32);
    ctx.drawImage(cut, cx - pw / 2, base - ph, pw, ph);
  } else if (style === "dark") {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#17171a"); g.addColorStop(0.7, "#0c0c0e"); g.addColorStop(1, "#050506");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const [pw, ph] = fit(cut, box[0] * 0.92, box[1] * 0.92);
    const cx = W / 2, base = H * (land ? 0.74 : 0.68);
    // glossy floor reflection
    ctx.save(); ctx.globalAlpha = 0.22; ctx.translate(cx, base); ctx.scale(1, -1); ctx.drawImage(cut, -pw / 2, -ph, pw, ph); ctx.restore();
    const fade = ctx.createLinearGradient(0, base, 0, base + ph * 0.6); fade.addColorStop(0, "rgba(8,8,10,0.25)"); fade.addColorStop(1, "rgba(8,8,10,1)");
    ctx.fillStyle = fade; ctx.fillRect(0, base, W, H - base);
    // rim glow behind the product
    const halo = ctx.createRadialGradient(cx, base - ph * 0.55, 0, cx, base - ph * 0.55, Math.max(pw, ph) * 0.9);
    halo.addColorStop(0, "rgba(120,120,135,0.28)"); halo.addColorStop(1, "rgba(120,120,135,0)");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, base);
    ctx.save(); ctx.filter = `blur(${Math.round(W / 45)}px)`; ctx.globalAlpha = 0.18; ctx.drawImage(silhouette(cut, "#ffffff"), cx - pw / 2 - pw * 0.02, base - ph * 1.02, pw * 1.04, ph * 1.02); ctx.restore();
    ctx.drawImage(cut, cx - pw / 2, base - ph, pw, ph);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.55)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  } else if (style === "spotlight") {
    ctx.fillStyle = "#0e0d0c"; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, base = H * (land ? 0.82 : 0.76);
    const cone = ctx.createLinearGradient(0, 0, 0, base);
    cone.addColorStop(0, "rgba(255,240,220,0.0)"); cone.addColorStop(1, "rgba(255,240,220,0.16)");
    ctx.save(); ctx.filter = `blur(${Math.round(W / 35)}px)`;
    ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(cx - W * 0.05, -H * 0.05); ctx.lineTo(cx + W * 0.05, -H * 0.05); ctx.lineTo(cx + W * 0.34, base + H * 0.04); ctx.lineTo(cx - W * 0.34, base + H * 0.04); ctx.closePath(); ctx.fill();
    ctx.restore();
    const pool = ctx.createRadialGradient(cx, base, 0, cx, base, W * 0.42);
    pool.addColorStop(0, "rgba(255,236,210,0.45)"); pool.addColorStop(1, "rgba(255,236,210,0)");
    ctx.save(); ctx.translate(cx, base); ctx.scale(1, 0.18); ctx.translate(-cx, -base); ctx.fillStyle = pool; ctx.fillRect(cx - W * 0.42, base - W * 0.42, W * 0.84, W * 0.84); ctx.restore();
    const [pw, ph] = fit(cut, box[0] * 0.85, box[1] * 0.9);
    contactShadow(ctx, cx, base, pw, 0.6);
    ctx.drawImage(cut, cx - pw / 2, base - ph, pw, ph);
    // top of the product catches the light, the bottom falls into shade
    const lay = canvasOf(pw, ph), lx = lay.getContext("2d"); lx.drawImage(cut, 0, 0, pw, ph); lx.globalCompositeOperation = "source-atop";
    const g2 = lx.createLinearGradient(0, 0, 0, ph); g2.addColorStop(0, "rgba(255,240,220,0.06)"); g2.addColorStop(1, "rgba(0,0,0,0.3)"); lx.fillStyle = g2; lx.fillRect(0, 0, pw, ph);
    ctx.drawImage(lay, cx - pw / 2, base - ph);
  } else {
    // minimal and soft: warm light set, directional soft shadow; soft adds window-blind light
    const bg = style === "soft" ? tint(accent, 0.72) : "#e8e4de";
    drawBackdrop(ctx, W, H, bg.startsWith("rgb") ? rgbHex(bg) : bg, 0.72);
    const [pw, ph] = fit(cut, ...box);
    const cx = W * (style === "soft" ? 0.46 : 0.5), base = H * (land ? 0.84 : 0.78);
    ctx.save(); ctx.translate(cx, base); ctx.transform(1, 0, style === "soft" ? -0.9 : -0.6, 0.55, 0, 0); ctx.scale(1, -1);
    ctx.filter = `blur(${Math.round(W / 90)}px)`; ctx.globalAlpha = 0.28; ctx.drawImage(silhouette(cut, "#000"), -pw / 2, 0, pw, ph); ctx.restore();
    contactShadow(ctx, cx, base, pw * 0.9, 0.3);
    ctx.drawImage(cut, cx - pw / 2, base - ph, pw, ph);
    if (style === "soft") {
      ctx.save(); ctx.filter = `blur(${Math.round(W / 60)}px)`; ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = "rgba(60,40,30,0.16)";
      ctx.translate(W / 2, H / 2); ctx.rotate(-0.5 + r() * 0.1); const n = 7, step = Math.max(W, H) * 1.6 / n;
      for (let i = 0; i < n; i++) ctx.fillRect(-Math.max(W, H), -Math.max(W, H) * 0.8 + i * step, Math.max(W, H) * 2, step * 0.38);
      ctx.restore();
    }
  }
  ctx.restore();
}
const rgbHex = (rgb) => "#" + rgb.match(/\d+/g).map((v) => Number(v).toString(16).padStart(2, "0")).join("");

// ---- engines -------------------------------------------------------------------------------
let puterReady = null;
export function loadPuter() {
  if (!puterReady) puterReady = new Promise((res, rej) => {
    if (window.puter) return res(window.puter);
    const s = document.createElement("script"); s.src = "https://js.puter.com/v2/"; s.onload = () => res(window.puter); s.onerror = () => rej(new Error("Could not load Puter.js"));
    document.head.appendChild(s);
  });
  return puterReady;
}

// premium models through the visitor's own free Puter account (Puter bills the visitor, not us)
export const PUTER_MODELS = [
  { id: "google/gemini-3-pro-image", label: "Nano Banana Pro", refs: true },
  { id: "google/gemini-3.1-flash-image", label: "Nano Banana 2", refs: true },
  { id: "openai/gpt-image-2", label: "GPT Image 2", refs: true },
  { id: "black-forest-labs/flux-2-pro", label: "FLUX.2 Pro", refs: true },
  { id: "x-ai/grok-imagine-image-2.0", label: "Grok Imagine 2.0", refs: true },
];
export async function puterImage({ prompt, refs, aspect, model }) {
  const puter = await loadPuter();
  const m = PUTER_MODELS.find((x) => x.id === model) || PUTER_MODELS[0];
  const [w, h] = aspect.split(":").map(Number);
  let img;
  try {
    img = await puter.ai.txt2img(prompt, { model: m.id, ...(refs?.length && m.refs ? { input_images: refs } : {}), ratio: { w, h } });
  } catch (e) {
    const msg = String(e?.message || e?.error?.message || e);
    const err = new Error(`Puter (${m.label}): ${msg}`); err.code = /credit|allowance|insufficient|upgrade|limit/i.test(msg) ? "quota" : "error"; throw err;
  }
  const r = await fetch(img.src);
  const [W, H] = ASPECTS[aspect]?.size || [1024, 1280];
  const { coverFit } = await import("./variants");
  const raw = await r.blob();
  const blob = (await coverFit(raw, W, H).catch(() => null)) || raw;
  return { blob, engine: "puter", model: `puter:${m.id}` };
}

export async function serverImage({ prompt, refs, aspect, seed, engine, accessCode, kind = "shot", size }) {
  const [W, H] = size || ASPECTS[aspect].size;
  const fd = new FormData();
  fd.set("prompt", prompt); fd.set("width", String(W)); fd.set("height", String(H)); fd.set("seed", String(seed)); fd.set("engine", engine); fd.set("kind", kind);
  refs.forEach((b, i) => fd.set(`ref_${i}`, b, `ref${i}.${b.type === "image/jpeg" ? "jpg" : "png"}`));
  // the free engines queue under load; never leave a shot hanging forever
  let r;
  try { r = await fetch("/api/shoot/image", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {}, signal: AbortSignal.timeout(240000) }); }
  catch (e) { const err = new Error(e.name === "TimeoutError" ? "The free engines are very busy right now (no answer in 3 minutes). Try Regenerate in a moment." : `Network error: ${e.message}`); err.code = "busy"; throw err; }
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code; e.tried = j.tried; e.resetAt = j.resetAt; throw e; }
  const { coverFit } = await import("./variants");
  const blob = await coverFit(await r.blob(), W, H).catch(() => null);
  if (!blob) throw new Error("The engine returned an image the browser could not read");
  return { blob, engine: r.headers.get("X-Engine"), model: r.headers.get("X-Model"), tried: JSON.parse(r.headers.get("X-Tried") || "[]") };
}

// one shot -> { blob, engine, model, prompt }
export async function makeShot(shot, ctx) {
  const { file, profile, aspect, engine, refs, modelOpts, accessCode, promptOverride } = ctx;
  const [W, H] = ASPECTS[aspect].size;
  if (shot.exact && !promptOverride) {
    const { cut, pal } = await productCutout(file);
    const c = canvasOf(W, H);
    const lumOf = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const front = lumOf(pal.primary) > 0.7 ? "minimal" : "front";   // a light product would vanish on white
    renderStudio(c.getContext("2d"), shot.group === "angle" ? front : shot.style, cut, W, H, { seed: shot.seed, accent: pal.accent, backdrop: shot.backdrop, variation: shot.variation });
    return { blob: await toBlob(c), engine: "browser", model: "exact product (browser render)", prompt: "" };
  }
  // product lock: AI paints only the empty set, the real product pixels are composited in the browser
  if (ctx.lock && !promptOverride && lockable(shot, modelOpts)) {
    const sp = scenePrompt(shot, profile, { style: ctx.style });
    const scene = engine === "puter"
      ? await puterImage({ prompt: sp, refs: [], aspect, model: ctx.puterModel })
      : await serverImage({ prompt: sp, refs: [], aspect, seed: shot.seed, engine, accessCode, kind: "scene" });
    const [{ cut }, { compositeProduct }] = await Promise.all([productCutout(file), import("./composite")]);
    const blob = await compositeProduct(scene.blob, cut, W, H, { seed: shot.seed, variation: shot.variation, place: ctx.style?.place || null });
    return { blob, engine: scene.engine, model: `${scene.model || scene.engine} + exact product`, prompt: sp, locked: true, productBox: blob.productBox || null };
  }
  const prompt = promptOverride || buildPrompt(shot, profile, { refRoles: ctx.refRoles, refsCount: refs.length, modelOpts, style: ctx.style });
  if (engine === "puter") return { ...(await puterImage({ prompt, refs, aspect, model: ctx.puterModel })), prompt };
  return { ...(await serverImage({ prompt, refs, aspect, seed: shot.seed, engine, accessCode })), prompt };
}

export async function qaCheck(file, blob, profile, accessCode) {
  const fd = new FormData();
  fd.set("reference", await shrink(file, 640), "ref.jpg");
  fd.set("generated", await shrink(blob, 640), "gen.jpg");
  fd.set("profile", JSON.stringify(profile));
  const r = await fetch("/api/shoot/qa", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  if (!r.ok) return null;
  const j = await r.json();
  return j.qa ? { ...j.qa, source: j.source } : null;
}

export async function analyzeProduct(file, extras, name, description, accessCode) {
  const fd = new FormData();
  fd.set("image", await shrink(file, 1024), "product.jpg");
  for (let i = 0; i < Math.min(3, extras.length); i++) fd.set(`extra_${i}`, await shrink(extras[i], 768), `extra${i}.jpg`);
  fd.set("name", name); fd.set("description", description);
  const r = await fetch("/api/shoot/analyze", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// Ad copy from the chosen AI brain. "puter-gpt" runs in the browser on the visitor's Puter account.
export async function writeCopy(profile, brain, accessCode) {
  const { copyMessages, validateCopy, normalizeCopy } = await import("@/lib/shared/copybrief");
  if (brain === "puter-gpt") {
    const puter = await loadPuter();
    const res = await puter.ai.chat(copyMessages(profile), false, { model: "gpt-6-luna", normalize: true });
    const text = typeof res === "string" ? res : res?.message?.content;
    const raw = String(Array.isArray(text) ? text.map((t) => t.text || "").join("") : text || "");
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("ChatGPT returned no JSON");
    const d = JSON.parse(m[0]);
    validateCopy(d);
    return { ...normalizeCopy(d), provider: "puter/gpt-6-luna" };
  }
  const r = await fetch("/api/shoot/copy", { method: "POST", headers: { "Content-Type": "application/json", ...(accessCode ? { "x-access-code": accessCode } : {}) }, body: JSON.stringify({ profile, brain }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function zipBlobs(items) {
  const { zipSync } = await import("fflate");
  const files = {};
  for (const it of items) files[it.name] = [new Uint8Array(await it.blob.arrayBuffer()), { level: 0 }];
  return new Blob([zipSync(files)], { type: "application/zip" });
}

// A casting photo of the chosen (fictional) model, used as the model reference in every people shot.
export async function makeCast(castOpts, { engine, accessCode, category, seed = Math.floor(Math.random() * 1e9) }) {
  const prompt = castPrompt(castOpts, category);
  if (engine === "puter") return { ...(await puterImage({ prompt, refs: [], aspect: "4:5", model: arguments[1]?.puterModel })), prompt };
  return { ...(await serverImage({ prompt, refs: [], aspect: "4:5", size: [896, 1152], seed, engine, accessCode, kind: "cast" })), prompt };
}

// a <=512px PNG copy of any image blob, for use as a reference
export async function refCopy(blob) {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, 504 / Math.max(bmp.width, bmp.height));
  const c = canvasOf(Math.round(bmp.width * s), Math.round(bmp.height * s));
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return toBlob(c, "image/jpeg", 0.92);
}

// style reference: a link (Pinterest pin, any page or image URL) or an uploaded image -> art direction JSON
export async function readStyle({ url, file }, accessCode) {
  const fd = new FormData();
  if (file) fd.set("image", await shrink(file, 1024), "ref.jpg"); else fd.set("url", url);
  const r = await fetch("/api/shoot/style", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return { style: j.style, preview: file ? URL.createObjectURL(file) : j.preview || "", source: j.source };
}
