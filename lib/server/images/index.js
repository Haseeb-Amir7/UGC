// Unified image-engine registry for the photoshoot. Every engine takes the same task:
//   { prompt, width, height, seed, refs: Blob[] (product first, then extra angles) }
// and returns { bytes: Buffer, engine, model }. Fallback moves to the next engine only when
// one is not configured or out of free quota, never on a bad request, and never to a paid engine.
import { env, imageEnv } from "../env";
import { cloudflareEngine, cloudflareSchnell } from "./cloudflare";
import { hfSpaceEngine } from "./hfspace";
import { gatewayEngine, gatewayConfigured } from "./gateway";

import { EngineError } from "./errors";
import { markExhausted, exhaustedUntil } from "../credits";
export { EngineError };

export const ENGINES = {
  qwen: {
    id: "qwen", label: "Qwen Image Edit (Hugging Face)", refs: 3, licence: "Apache-2.0",
    daily: "~3 to 6 images/day (5 free GPU minutes)", configured: () => Boolean(imageEnv.HF_TOKEN),
    run: (t) => hfSpaceEngine(t),
  },
  cf9b: {
    id: "cf9b", label: "FLUX.2 klein 9B (Cloudflare)", refs: 4, licence: "FLUX non-commercial weights: check BFL/Cloudflare terms before selling images",
    daily: "~6 images/day", configured: () => imageEnv.ENABLE_KLEIN_9B && Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN),
    run: (t) => cloudflareEngine(t, "@cf/black-forest-labs/flux-2-klein-9b"),
  },
  cf4b: {
    id: "cf4b", label: "FLUX.2 klein 4B (Cloudflare)", refs: 4, licence: "Apache-2.0",
    daily: "~65 to 70 images/day", configured: () => Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN),
    run: (t) => cloudflareEngine(t, "@cf/black-forest-labs/flux-2-klein-4b"),
  },
  schnell: {
    id: "schnell", label: "FLUX.1 schnell (Cloudflare Workers AI)", refs: 0, licence: "Apache-2.0",
    daily: "about 170 scenes a day from the same 10,000 free neurons", configured: () => Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID),
    run: (t) => cloudflareSchnell(t),
  },
  grok: {
    id: "grok", label: "Grok Imagine (Vercel AI Gateway)", refs: 3, licence: "xAI terms",
    daily: "~250 images per 30 days from the free $5 gateway credit", configured: gatewayConfigured,
    run: (t) => gatewayEngine(t, process.env.GATEWAY_IMAGE_MODEL || "spacexai/grok-imagine-image"),
  },
  gemini: {
    id: "gemini", label: "Gemini 3.1 Flash Image (Vercel AI Gateway)", refs: 3, licence: "Google terms",
    daily: "shares the same free $5 gateway credit (costs more per image than Grok)", configured: gatewayConfigured,
    run: (t) => gatewayEngine(t, process.env.GATEWAY_IMAGE_MODEL_2 || "google/gemini-3.1-flash-image"),
  },
};

// "best": most accurate first, falling back as each free quota runs out. "fast": the big daily quota first.
// "auto": every free allowance in turn, cheapest-per-image first, so one shoot can run past 100 images.
export const ORDERS = {
  auto: ["cf4b", "grok", "qwen", "cf9b", "gemini"], best: ["qwen", "grok", "cf9b", "cf4b"], fast: ["cf4b", "grok", "cf9b", "qwen"],
  scene: ["schnell", "cf4b", "grok"],
  cast: ["cf9b", "grok", "cf4b"], cast_fast: ["cf4b", "grok", "cf9b"], cast_auto: ["cf4b", "grok", "cf9b", "gemini"],
};

export function engineStatus() {
  return Object.values(ENGINES).map((e) => ({ id: e.id, label: e.label, configured: e.configured(), daily: e.daily, licence: e.licence, refs: e.refs }));
}

// keep prompts inside what every engine accepts: cut whole sentences from the end (the least important part)
export function fitPrompt(text, max = 2900) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const parts = t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t];
  let out = "";
  for (const p of parts) { if ((out + p).length > max) break; out += p; }
  return (out || t.slice(0, max)).trim();
}

export async function generateImage(task, engine = "best") {
  task = { ...task, prompt: fitPrompt(task.prompt) };
  const order = ORDERS[engine] || [engine];
  const tried = [];
  for (const id of order) {
    const e = ENGINES[id];
    if (!e) throw new EngineError("bad_request", `unknown engine ${id}`);
    if (!e.configured()) { tried.push({ engine: id, code: "not_configured" }); continue; }
    if (exhaustedUntil(id)) { tried.push({ engine: id, code: "quota", message: "used up earlier, waiting for refill" }); continue; }
    try {
      const out = await e.run({ ...task, refs: task.refs.slice(0, e.refs) });
      return { ...out, engine: id, tried };
    } catch (err) {
      const code = err.code || "error";
      tried.push({ engine: id, code, message: String(err.message || err).slice(0, 160) });
      if (code === "quota") markExhausted(id, ["grok", "gemini"].includes(id) ? Date.now() + 6 * 3600_000 : undefined);
      if (code === "bad_request") throw err;
      if (!["not_configured", "quota", "busy"].includes(code) && order.length === 1) throw err;
      // quota / busy / provider error: try the next free engine
    }
  }
  const err = new EngineError(tried.every((t) => t.code === "not_configured") ? "not_configured" : tried.some((t) => t.code === "quota") ? "quota" : "error",
    tried.map((t) => `${t.engine}: ${t.code}${t.message ? ` (${t.message})` : ""}`).join("; "));
  err.tried = tried;
  throw err;
}
