// The "AI brain" writes the creative plan, headlines and video scripts.
// Every option is free: OpenRouter :free models, Groq/Gemini free tiers, or the visitor's own Puter account.
export const BRAINS = [
  { value: "auto", label: "Auto", sub: "Picks the best writer for you", tag: "Recommended" },
  { value: "deepseek", label: "Punchy", sub: "Short, sharp ad copy" },
  { value: "gpt", label: "Balanced", sub: "Clear and friendly" },
  { value: "gemini", label: "Descriptive", sub: "More detail about the product" },
  { value: "puter-gpt", label: "Premium", sub: "Uses your own free account" },
];
export const BRAIN_LABEL = Object.fromEntries(BRAINS.map((b) => [b.value, b.label]));
export const brainOf = (v) => (BRAINS.some((b) => b.value === v) ? v : "auto");
