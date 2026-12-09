// Free vision models for product analysis and image QA. Gemini Flash (free tier; Google may use
// free-tier inputs to improve its products) first, then OpenRouter free models. Returns JSON.
import { env, imageEnv } from "./env";
import { extractJson } from "../shared/copy";

async function gemini(model, images, prompt) {
  const parts = [...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.b64 } })), { text: prompt }];
  const r = await fetch(`${env.GEMINI_BASE_URL}/models/${model}:generateContent`, {
    method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.3 } }),
    signal: AbortSignal.timeout(60000),
  });
  if (r.status === 429) throw Object.assign(new Error("quota"), { code: "quota" });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`), { code: "error" });
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return text;
}

async function openrouter(model, images, prompt) {
  const content = [{ type: "text", text: prompt }, ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mime};base64,${im.b64}` } }))];
  const r = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "UGC Ad Studio" },
    body: JSON.stringify({ model, messages: [{ role: "user", content }], temperature: 0.3, max_tokens: 1800 }),
    signal: AbortSignal.timeout(60000),
  });
  if (r.status === 429) throw Object.assign(new Error("quota"), { code: "quota" });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`), { code: "error" });
  const j = await r.json();
  return j?.choices?.[0]?.message?.content || "";
}

export function visionChain() {
  const out = [];
  if (env.GEMINI_API_KEY) for (const m of [imageEnv.GEMINI_VISION_MODEL, imageEnv.GEMINI_VISION_FALLBACK]) out.push({ name: `gemini/${m}`, run: (i, p) => gemini(m, i, p) });
  // OpenRouter free vision models: the configured one, then Kimi K2.6 (free variant, multimodal)
  if (env.OPENROUTER_API_KEY) for (const m of [...new Set([imageEnv.OPENROUTER_VISION_MODEL, ...(process.env.OPENROUTER_VISION_EXTRA ?? "moonshotai/kimi-k2.6:free").split(",").map((s) => s.trim()).filter(Boolean)])])
    out.push({ name: `openrouter/${m}`, run: (i, p) => openrouter(m, i, p) });
  return out;
}

export async function visionJson(images, prompt, validate) {
  const attempts = [];
  for (const spec of visionChain()) {
    const t0 = Date.now();
    try {
      const data = extractJson(await spec.run(images, prompt));
      validate(data);
      attempts.push({ provider: spec.name, status: "ok", ms: Date.now() - t0 });
      return { data, provider: spec.name, attempts };
    } catch (e) {
      attempts.push({ provider: spec.name, status: "error", code: e.code || "schema", ms: Date.now() - t0, message: String(e.message).slice(0, 120) });
    }
  }
  return { data: null, provider: null, attempts };
}

export async function fileToImage(f) {
  return { mime: f.type || "image/jpeg", b64: Buffer.from(await f.arrayBuffer()).toString("base64") };
}
