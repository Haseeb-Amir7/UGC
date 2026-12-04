// Unified image-engine registry for the photoshoot. Every engine takes the same task:
//   { prompt, width, height, seed, refs: Blob[] (product first, then extra angles) }
// and returns { bytes: Buffer, engine, model }. Fallback moves to the next engine only when
// one is not configured or out of free quota, never on a bad request, and never to a paid engine.
import { env, imageEnv } from "../env";
import { cloudflareEngine } from "./cloudflare";
import { hfSpaceEngine } from "./hfspace";

import { EngineError } from "./errors";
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
};

// "best": most accurate first, falling back as each free quota runs out. "fast": the big daily quota first.
export const ORDERS = { best: ["qwen", "cf9b", "cf4b"], fast: ["cf4b", "cf9b", "qwen"], cast: ["cf9b", "cf4b"], cast_fast: ["cf4b", "cf9b"] };

export function engineStatus() {
  return Object.values(ENGINES).map((e) => ({ id: e.id, label: e.label, configured: e.configured(), daily: e.daily, licence: e.licence, refs: e.refs }));
}

export async function generateImage(task, engine = "best") {
  const order = ORDERS[engine] || [engine];
  const tried = [];
  for (const id of order) {
    const e = ENGINES[id];
    if (!e) throw new EngineError("bad_request", `unknown engine ${id}`);
    if (!e.configured()) { tried.push({ engine: id, code: "not_configured" }); continue; }
    try {
      const out = await e.run({ ...task, refs: task.refs.slice(0, e.refs) });
      return { ...out, engine: id, tried };
    } catch (err) {
      const code = err.code || "error";
      tried.push({ engine: id, code, message: String(err.message || err).slice(0, 160) });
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
