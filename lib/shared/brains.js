// The "AI brain" writes the creative plan, headlines and video scripts.
// Every option is free: OpenRouter :free models, Groq/Gemini free tiers, or the visitor's own Puter account.
export const BRAINS = [
  { value: "auto", label: "Auto", sub: "Best free model that is up right now", tag: "Recommended" },
  { value: "deepseek", label: "DeepSeek V4 Flash", sub: "Sharp, punchy ad copy · free on OpenRouter" },
  { value: "gpt", label: "GPT (gpt-oss-120b)", sub: "OpenAI's open model · free" },
  { value: "gemini", label: "Gemini Flash", sub: "Google · free tier" },
  { value: "puter-gpt", label: "ChatGPT via Puter", sub: "GPT on the visitor's own Puter account" },
];
export const BRAIN_LABEL = Object.fromEntries(BRAINS.map((b) => [b.value, b.label]));
export const brainOf = (v) => (BRAINS.some((b) => b.value === v) ? v : "auto");
