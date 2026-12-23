// Server-only configuration. Every provider is optional; keys never reach the browser.
const v = (k, d = undefined) => (process.env[k] && process.env[k].trim()) || d;

export const env = {
  ACCESS_CODE: v("ACCESS_CODE"),
  GROQ_API_KEY: v("GROQ_API_KEY"),
  GROQ_MODEL: v("GROQ_MODEL", "openai/gpt-oss-120b"),
  GROQ_BASE_URL: v("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
  OPENROUTER_API_KEY: v("OPENROUTER_API_KEY"),
  OPENROUTER_MODELS: v("OPENROUTER_MODELS", "openrouter/free,deepseek/deepseek-v4-flash:free,moonshotai/kimi-k2.6:free").split(",").map((s) => s.trim()).filter(Boolean),
  OPENROUTER_BASE_URL: v("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"),
  GEMINI_API_KEY: v("GEMINI_API_KEY"),
  GEMINI_TTS_MODEL: v("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts"),
  GEMINI_TTS_FALLBACK_MODEL: v("GEMINI_TTS_FALLBACK_MODEL", "gemini-2.5-flash-preview-tts"),
  GEMINI_BASE_URL: v("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta"),
  CLOUDFLARE_ACCOUNT_ID: v("CLOUDFLARE_ACCOUNT_ID"),
  CLOUDFLARE_API_TOKEN: v("CLOUDFLARE_API_TOKEN"),
  CLOUDFLARE_IMAGE_MODEL: v("CLOUDFLARE_IMAGE_MODEL", "@cf/black-forest-labs/flux-1-schnell"),
  PEXELS_API_KEY: v("PEXELS_API_KEY"),
  PEXELS_BASE_URL: v("PEXELS_BASE_URL", "https://api.pexels.com/v1"),
  CLOUDFLARE_BASE_URL: v("CLOUDFLARE_BASE_URL", "https://api.cloudflare.com/client/v4"),
};

// Optional shared password so strangers cannot burn your free API quotas on a public URL.
export function checkAccess(req) {
  if (!env.ACCESS_CODE) return null;
  if (req.headers.get("x-access-code") === env.ACCESS_CODE) return null;
  return Response.json({ error: "Access code required", code: "access" }, { status: 401 });
}

// Photoshoot image engines (all optional). See docs/PROVIDER_REGISTRY.md.
export const imageEnv = {
  HF_TOKEN: v("HF_TOKEN"),                                            // free Hugging Face account token (ZeroGPU ~5 GPU min/day)
  HF_EDIT_SPACE: v("HF_EDIT_SPACE", "Qwen/Qwen-Image-Edit-2509"),     // any Space with the same /infer signature
  HF_EDIT_STEPS: Number(v("HF_EDIT_STEPS", "20")),
  ENABLE_KLEIN_9B: v("ENABLE_KLEIN_9B", "1") !== "0",                 // set 0 to hide the 9B engine (non-commercial weights licence)
  GEMINI_VISION_MODEL: v("GEMINI_VISION_MODEL", "gemini-3.5-flash"),
  GEMINI_VISION_FALLBACK: v("GEMINI_VISION_FALLBACK", "gemini-2.5-flash"),
  OPENROUTER_VISION_MODEL: v("OPENROUTER_VISION_MODEL", "openrouter/free"),
};
