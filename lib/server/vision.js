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

// Cloudflare Workers AI vision models through its OpenAI-compatible endpoint (same free daily neurons)
async function cfVision(model, images, prompt) {
  const content = [{ type: "text", text: prompt }, ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mime};base64,${im.b64}` } }))];
  const r = await fetch(`${env.CLOUDFLARE_BASE_URL}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content }], temperature: 0.2, max_tokens: 1200 }),
    signal: AbortSignal.timeout(60000),
  });
  const text = r.ok ? null : await r.text();
  if (r.status === 429 || /neuron|daily free|allocation|4006/i.test(text || "")) throw Object.assign(new Error("quota"), { code: "quota" });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}: ${(text || "").slice(0, 160)}`), { code: "error" });
  const j = await r.json();
  return j?.choices?.[0]?.message?.content || j?.result?.response || "";
}

// Groq vision (free tier, very fast). Model id from Groq's vision docs; override with GROQ_VISION_MODEL.
async function groqVision(model, images, prompt) {
  const content = [{ type: "text", text: prompt }, ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mime};base64,${im.b64}` } }))];
  const r = await fetch(`${env.GROQ_BASE_URL}/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content }], temperature: 0.1, max_tokens: 900, response_format: { type: "json_object" } }),
    signal: AbortSignal.timeout(45000),
  });
  if (r.status === 429) throw Object.assign(new Error("quota"), { code: "quota" });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`), { code: "error" });
  const j = await r.json();
  return j?.choices?.[0]?.message?.content || "";
}

// models that answered 404 (retired) or 429 (daily free quota) are skipped for a while
const parked = new Map();
const park = (name, ms) => parked.set(name, Date.now() + ms);
const isParked = (name) => (parked.get(name) || 0) > Date.now();

// task "light" (QA, locate, style) starts with Flash-Lite: about 500 free requests a day versus ~20 for Flash
export function visionChain(task = "deep") {
  const out = [];
  // "detect" (watermark finding) starts with Groq vision, as asked: fastest free option
  if (task === "detect" && env.GROQ_API_KEY)
    for (const m of (process.env.GROQ_VISION_MODEL ?? "qwen/qwen3.8-27b,meta-llama/llama-4-scout-17b-16e-instruct").split(",").map((x) => x.trim()).filter(Boolean))
      out.push({ name: `groq/${m}`, run: (i, p) => groqVision(m, i, p) });
  if (env.GEMINI_API_KEY) {
    const flash = imageEnv.GEMINI_VISION_MODEL, lites = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    const list = task === "light" || task === "detect" ? [...lites, flash] : [flash, ...lites];
    for (const m of [...new Set([...list, imageEnv.GEMINI_VISION_FALLBACK].filter(Boolean))]) out.push({ name: `gemini/${m}`, run: (i, p) => gemini(m, i, p) });
  }
  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN)
    for (const m of (process.env.CF_VISION_MODELS ?? "@cf/meta/llama-4-scout-17b-16e-instruct,@cf/mistralai/mistral-small-3.1-24b-instruct").split(",").map((x) => x.trim()).filter(Boolean))
      out.push({ name: `cloudflare/${m.split("/").pop()}`, run: (i, p) => cfVision(m, i, p) });
  // OpenRouter free vision models: the configured one, then Kimi K2.6 (free variant, multimodal)
  if (env.OPENROUTER_API_KEY) for (const m of [...new Set([imageEnv.OPENROUTER_VISION_MODEL, ...(process.env.OPENROUTER_VISION_EXTRA ?? "moonshotai/kimi-k2.6:free").split(",").map((x) => x.trim()).filter(Boolean)])])
    out.push({ name: `openrouter/${m}`, run: (i, p) => openrouter(m, i, p) });
  return out.filter((sp) => !isParked(sp.name));
}

export async function visionJson(images, prompt, validate, task = "deep") {
  const attempts = [];
  for (const spec of visionChain(task)) {
    const t0 = Date.now();
    try {
      const data = extractJson(await spec.run(images, prompt));
      validate(data);
      attempts.push({ provider: spec.name, status: "ok", ms: Date.now() - t0 });
      return { data, provider: spec.name, attempts };
    } catch (e) {
      if (/HTTP 404/.test(e.message)) park(spec.name, 24 * 3600_000);
      else if (e.code === "quota") park(spec.name, 30 * 60_000);
      attempts.push({ provider: spec.name, status: "error", code: e.code || "schema", ms: Date.now() - t0, message: String(e.message).slice(0, 120) });
    }
  }
  return { data: null, provider: null, attempts };
}

export async function fileToImage(f) {
  return { mime: f.type || "image/jpeg", b64: Buffer.from(await f.arrayBuffer()).toString("base64") };
}
