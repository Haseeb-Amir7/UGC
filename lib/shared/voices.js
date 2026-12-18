// Gemini TTS prebuilt voices (30 total in the docs). Only the calm / polite ones are offered.
// Excluded on purpose: Fenrir (Excitable), Algenib (Gravelly), Puck and Laomedeia (Upbeat),
// Sadachbia (Lively), Zephyr and Autonoe (Bright), Leda (Youthful), Pulcherrima (Forward), Enceladus (Breathy).
// Gender labels follow Google's Chirp 3 HD voice table, which uses the same voice names.
export const VOICES = [
  { id: "Sulafat", style: "Warm", gender: "F" },
  { id: "Achernar", style: "Soft", gender: "F" },
  { id: "Vindemiatrix", style: "Gentle", gender: "F" },
  { id: "Despina", style: "Smooth", gender: "F" },
  { id: "Callirrhoe", style: "Easy-going", gender: "F" },
  { id: "Aoede", style: "Breezy", gender: "F" },
  { id: "Erinome", style: "Clear", gender: "F" },
  { id: "Gacrux", style: "Mature", gender: "F" },
  { id: "Kore", style: "Firm", gender: "F" },
  { id: "Achird", style: "Friendly", gender: "M" },
  { id: "Algieba", style: "Smooth", gender: "M" },
  { id: "Umbriel", style: "Easy-going", gender: "M" },
  { id: "Iapetus", style: "Clear", gender: "M" },
  { id: "Schedar", style: "Even", gender: "M" },
  { id: "Charon", style: "Informative", gender: "M" },
  { id: "Rasalgethi", style: "Informative", gender: "M" },
  { id: "Sadaltager", style: "Knowledgeable", gender: "M" },
  { id: "Zubenelgenubi", style: "Casual", gender: "M" },
  { id: "Orus", style: "Firm", gender: "M" },
  { id: "Alnilam", style: "Firm", gender: "M" },
];
export const DEFAULT_VOICE = "Sulafat";

// Delivery styles. Kept short, as Google's guidance recommends.
export const TONES = {
  polite: "warm, calm and polite, natural pace",
  friendly: "casual, friendly",
  confident: "confident and clear, measured pace",
};
export const DEFAULT_TONE = "polite";

export const isVoice = (v) => VOICES.some((x) => x.id === v);
