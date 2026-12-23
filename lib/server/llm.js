import { env } from "./env";
import { extractJson } from "../shared/copy";

class ProviderError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}

// brain: "auto" | "deepseek" | "gpt" | "gemini" -> that family goes first, the rest stay as fallbacks
export function chain(task = "creative", brain = "auto") {
  const out = [];
  if (env.GROQ_API_KEY) out.push({ name: "groq", base: env.GROQ_BASE_URL, key: env.GROQ_API_KEY,
    model: task === "fast" ? "openai/gpt-oss-20b" : env.GROQ_MODEL, json: true });
  if (env.OPENROUTER_API_KEY) for (const m of env.OPENROUTER_MODELS)
    out.push({ name: "openrouter", base: env.OPENROUTER_BASE_URL, key: env.OPENROUTER_API_KEY, model: m, json: false });
  // Gemini's OpenAI-compatible endpoint (free tier): script writing works with only GEMINI_API_KEY set
  if (env.GEMINI_API_KEY) out.push({ name: "gemini", base: `${env.GEMINI_BASE_URL}/openai`, key: env.GEMINI_API_KEY, model: process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash", json: true });
  // optional, last in line: DeepSeek is paid (no free tier), only used if the owner adds a key
  if (process.env.DEEPSEEK_API_KEY) out.push({ name: "deepseek", base: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com", key: process.env.DEEPSEEK_API_KEY, model: process.env.DEEPSEEK_MODEL || "deepseek-chat", json: true });
  if (!brain || brain === "auto") return out;
  // make sure the chosen free model is in the list even if OPENROUTER_MODELS was customised
  const or = (model) => ({ name: "openrouter", base: env.OPENROUTER_BASE_URL, key: env.OPENROUTER_API_KEY, model, json: false });
  const want = {
    deepseek: (s) => /deepseek/i.test(s.model),
    gpt: (s) => /gpt-oss/i.test(s.model),
    gemini: (s) => s.name === "gemini",
  }[brain];
  if (!want) return out;
  if (env.OPENROUTER_API_KEY && brain === "deepseek" && !out.some(want)) out.push(or("deepseek/deepseek-v4-flash:free"));
  if (env.OPENROUTER_API_KEY && brain === "gpt" && !out.some((s) => s.name === "openrouter" && /gpt-oss/.test(s.model))) out.push(or("openai/gpt-oss-120b:free"));
  if (brain === "gpt" && env.GROQ_API_KEY) out.unshift({ name: "groq", base: env.GROQ_BASE_URL, key: env.GROQ_API_KEY, model: "openai/gpt-oss-120b", json: true });
  const first = out.filter(want), rest = out.filter((s) => !want(s));
  const seen = new Set();
  return [...first, ...rest].filter((s) => { const k = `${s.name}/${s.model}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

async function post(spec, messages, temperature, maxTokens) {
  const body = { model: spec.model, messages, temperature, max_tokens: maxTokens };
  if (spec.json) body.response_format = { type: "json_object" };
  let r;
  try {
    r = await fetch(`${spec.base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${spec.key}`, "Content-Type": "application/json", "X-Title": "Editside" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
  } catch (e) {
    throw new ProviderError(e.name === "TimeoutError" ? "timeout" : "network", String(e.message || e));
  }
  if (r.status === 429) throw new ProviderError("quota", "rate limited (429)");
  if (r.status >= 500) throw new ProviderError("server", `HTTP ${r.status}`);
  if (r.status >= 400) throw new ProviderError("client", `HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json().catch(() => null);
  const content = j?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new ProviderError("invalid_output", "unexpected response shape");
  return content;
}

// Walks providers in order until one returns JSON that passes `validate`. Returns { data, provider, attempts }.
export async function completeJson(messages, validate, { task = "creative", temperature = 0.8, maxTokens = 1800, brain = "auto" } = {}) {
  const attempts = [];
  for (const spec of chain(task, brain)) {
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      try {
        const data = extractJson(await post(spec, messages, temperature, maxTokens));
        validate(data);
        attempts.push({ provider: `${spec.name}/${spec.model}`, status: "ok", ms: Date.now() - t0 });
        return { data, provider: `${spec.name}/${spec.model}`, attempts };
      } catch (e) {
        const code = e.code || "schema";
        attempts.push({ provider: `${spec.name}/${spec.model}`, status: "error", code, ms: Date.now() - t0 });
        if ((code === "server" || code === "network") && i < 2) {
          await new Promise((res) => setTimeout(res, [2000, 6000][i] + Math.random() * 1000));
          continue;
        }
        break;
      }
    }
  }
  return { data: null, provider: null, attempts };
}
