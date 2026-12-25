export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ur", label: "اردو Urdu" },
  { value: "hi", label: "हिन्दी Hindi" },
];
export const DURATIONS = [5, 8, 10];
export const ASPECTS = [
  { value: "9:16", label: "9:16", hint: "Reels, TikTok, Shorts" },
  { value: "1:1", label: "1:1", hint: "Feed" },
  { value: "16:9", label: "16:9", hint: "YouTube, web" },
];
export const PREFERENCES = [
  { value: "fast", label: "Fast", hint: "Studio backgrounds, no AI images" },
  { value: "balanced", label: "Balanced", hint: "AI backgrounds if configured" },
];
export const ANGLES = [
  { value: "", label: "Auto (best angle)" },
  { value: "first_impression", label: "First impression" },
  { value: "problem_solution", label: "Problem / solution" },
  { value: "benefit_focus", label: "Benefit focused" },
  { value: "demo", label: "Product demo" },
  { value: "lifestyle", label: "Lifestyle" },
  { value: "unboxing", label: "Unboxing" },
  { value: "premium", label: "Premium commercial" },
];
export const STATUS_LABELS = {
  queued: "Queued",
  analyzing_product: "Analyzing product",
  writing_script: "Writing script",
  generating_voice: "Generating voice",
  generating_visuals: "Generating visuals",
  processing_video: "Processing video",
  rendering: "Rendering",
  completed: "Completed",
  failed: "Failed",
};
export const STATUS_ORDER = Object.keys(STATUS_LABELS).filter((s) => s !== "failed");
export const VOICE_MODES = [
  { value: "ai", label: "AI voice", hint: "Natural voice, free daily limit" },
  { value: "upload", label: "My recording", hint: "Upload your own voiceover" },
  { value: "none", label: "No voice", hint: "Captions + music only" },
];
