// Creative planning shared by the server (LLM routes) and the browser (template fallback).
// Script length is never trusted from the writer: the browser measures real voice audio.

export const LANG_NAMES = { en: "English", ur: "Urdu (Nastaliq/Arabic script)", hi: "Hindi (Devanagari script)" };
export const WORDS_PER_SEC = { en: 2.4, ur: 2.6, hi: 2.6 };
export const STRUCTURES = { 5: ["hook", "intro", "cta"], 8: ["hook", "intro", "benefit", "cta"], 10: ["hook", "intro", "benefit", "cta"] };
const SHARE = { hook: 0.3, intro: 0.2, benefit: 0.32, cta: 0.18 };
export const ANGLES = ["first_impression", "problem_solution", "benefit_focus", "demo", "lifestyle", "unboxing", "premium"];
export const DEFAULT_CTA = { en: "Order yours today.", ur: "آج ہی آرڈر کریں۔", hi: "आज ही ऑर्डर करें।" };

const TEMPLATES = {
  en: {
    first_impression: { hook: "Okay, I was not expecting this.", hook_s: "Okay, look at this.", intro: "This is {name}.", benefit: "{benefit}", benefit_generic: "It actually does what it promises.", cta: "Grab yours today.", cta_s: "Get yours today." },
    problem_solution: { hook: "Still settling for less? Stop.", hook_s: "Stop scrolling.", intro: "{name} changed that for me.", benefit: "{benefit}", benefit_generic: "Better quality, zero hassle.", cta: "Tap the link and try it.", cta_s: "Tap to try it." },
    benefit_focus: { hook: "Give me three seconds.", hook_s: "Three seconds.", intro: "Meet {name}.", benefit: "{benefit}", benefit_generic: "Made for everyday use, built to last.", cta: "Order now while it lasts.", cta_s: "Order now." },
  },
  ur: {
    first_impression: { hook: "سچ بتاؤں؟ مجھے اتنی امید نہیں تھی۔", hook_s: "ذرا یہ دیکھیں!", intro: "یہ ہے {name}۔", benefit_generic: "پہلی بار میں ہی پسند آ گیا۔", cta: "اپنا آج ہی آرڈر کریں۔", cta_s: "ابھی منگوائیں۔" },
    problem_solution: { hook: "کچھ بہتر ڈھونڈ رہے ہیں؟", hook_s: "رکیں!", intro: "{name} آزمائیں۔", benefit_generic: "معیار ایسا کہ فرق خود محسوس ہوگا۔", cta: "لنک پر کلک کریں اور آج ہی منگوائیں۔", cta_s: "آج ہی آزمائیں۔" },
    benefit_focus: { hook: "رکیں! یہ آپ کو دیکھنا چاہیے۔", hook_s: "یہ دیکھیں!", intro: "یہ ہے {name}۔", benefit_generic: "روزانہ استعمال کے لیے بہترین۔", cta: "ابھی آرڈر کریں۔", cta_s: "ابھی آرڈر کریں۔" },
  },
  hi: {
    first_impression: { hook: "सच बताऊं? मुझे इतनी उम्मीद नहीं थी।", hook_s: "ज़रा ये देखिए!", intro: "ये है {name}।", benefit_generic: "पहली बार में ही पसंद आ गया।", cta: "अपना आज ही ऑर्डर करें।", cta_s: "अभी मंगवाइए।" },
    problem_solution: { hook: "कुछ बेहतर ढूंढ रहे हैं?", hook_s: "रुकिए!", intro: "{name} आज़माइए।", benefit_generic: "क्वालिटी ऐसी कि फ़र्क़ खुद महसूस होगा।", cta: "लिंक पर क्लिक करें और आज ही मंगवाइए।", cta_s: "आज ही आज़माइए।" },
    benefit_focus: { hook: "रुकिए! ये आपको देखना चाहिए।", hook_s: "ये देखिए!", intro: "ये है {name}।", benefit_generic: "रोज़ के इस्तेमाल के लिए बेहतरीन।", cta: "अभी ऑर्डर करें।", cta_s: "अभी ऑर्डर करें।" },
  },
};

const ON_SCREEN = {
  en: { hook: "WAIT FOR IT", benefit: "WHY IT WORKS" },
  ur: { hook: "ذرا رکیں", benefit: "کیوں خاص ہے" },
  hi: { hook: "ज़रा रुकिए", benefit: "क्यों ख़ास है" },
};

export const SCRIPT_RE = { ur: /[؀-ۿ]/, hi: /[ऀ-ॿ]/ };

export function wordCount(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function budget(duration, lang) {
  const total = (duration - 0.7) * WORDS_PER_SEC[lang];
  const purposes = STRUCTURES[duration];
  const norm = purposes.reduce((a, p) => a + SHARE[p], 0);
  const per = {};
  for (const p of purposes) per[p] = Math.max(2, Math.round((total * SHARE[p]) / norm));
  return { per, total: Math.floor(total) };
}

function firstClause(description, maxWords = 10) {
  const text = (description || "").trim().split(/[.!?\n]/)[0] || "";
  for (const part of [text, ...text.split(/[,;:]| - /)]) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 3 && words.length <= maxWords) {
      const c = words.join(" ");
      return c[0].toUpperCase() + c.slice(1) + ".";
    }
  }
  return "";
}

export function onScreenFor(purpose, lang, product, cta) {
  if (purpose === "intro") return product.name;
  if (purpose === "cta") return (cta || DEFAULT_CTA[lang]).replace(/[.۔।]+$/, "");
  return ON_SCREEN[lang][purpose] || "";
}

export function templateDirections(product, lang, duration, cta, angle) {
  const purposes = STRUCTURES[duration];
  const short = duration <= 8;
  const directions = Object.entries(TEMPLATES[lang]).map(([a, lines]) => {
    const benefit = lang === "en" && (lines.benefit || "").includes("{benefit}") ? firstClause(product.description) : "";
    const scenes = purposes.map((p) => {
      let voice;
      if (p === "benefit") voice = benefit || lines.benefit_generic;
      else if (p === "cta") voice = cta || (short ? lines.cta_s : lines.cta);
      else if (p === "hook" && short) voice = lines.hook_s;
      else voice = lines[p];
      voice = voice.replace("{name}", product.name);
      const label = p === "cta" ? voice.replace(/[.!۔।]+$/, "") : onScreenFor(p, lang, product, cta);
      return { purpose: p, voice, on_screen: label };
    });
    return { angle: a, title: a.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()), scenes };
  });
  if (angle) directions.sort((x, y) => (x.angle !== angle) - (y.angle !== angle));
  return { insight: null, directions };
}

export const SYSTEM =
  "You are a senior direct-response copywriter who writes short-form UGC video ads for TikTok, Reels and Shorts. " +
  "You write natural spoken lines a real creator would say, never corporate slogans. You only claim what the product " +
  "description supports: no invented statistics, medical, financial or guaranteed-result claims. Reply with JSON only.";

export function llmPrompt(product, lang, duration, n, angle, cta) {
  const { per, total } = budget(duration, lang);
  const purposes = STRUCTURES[duration];
  const angleRule = angle ? `Use the angle "${angle}" for the first direction.` : "Choose the strongest distinct angles for this product.";
  const sceneSpec = purposes.map((p) => `${p} (max ${per[p]} words)`).join(", ");
  return `Product name: ${product.name}
Product description: ${product.description || "(none provided)"}

Write ${n} creative directions for a ${duration}-second vertical ad.
Spoken language: ${LANG_NAMES[lang]}. Write every "voice" and "on_screen" value in that language and script.
Keep the product name exactly as given, in its original spelling.
${angleRule} Allowed angles: ${ANGLES.join(", ")}.
Each direction has exactly these scenes in this order: ${sceneSpec}.
The spoken total must not exceed ${total} words, so the voiceover fits ${duration} seconds.
Scene purposes: hook = stop the scroll in under 2 seconds; intro = name the product and what it is;
benefit = the single most convincing benefit from the description; cta = a clear call to action${cta ? ` (use: "${cta}")` : ""}.
"on_screen" is a 1 to 4 word overlay (intro must be the product name).

Also return "insight": {"category", "audience", "problem", "benefit"} in English.

JSON shape:
{"insight": {"category": "", "audience": "", "problem": "", "benefit": ""},
 "directions": [{"angle": "", "title": "", "scenes": [{"purpose": "", "voice": "", "on_screen": ""}]}]}`;
}

export function checkScript(text, lang) {
  if (SCRIPT_RE[lang] && !SCRIPT_RE[lang].test(text)) throw new Error(`line not in ${lang} script`);
}

export function validatePlan(data, duration, lang) {
  const purposes = STRUCTURES[duration];
  if (!Array.isArray(data?.directions) || !data.directions.length) throw new Error("no directions");
  for (const d of data.directions) {
    const got = (d.scenes || []).map((s) => s.purpose);
    if (got.join() !== purposes.join()) throw new Error(`scene order ${got} != ${purposes}`);
    for (const s of d.scenes) {
      if (typeof s.voice !== "string" || !s.voice.trim()) throw new Error("empty voice line");
      s.on_screen = s.on_screen || "";
      checkScript(s.voice, lang);
    }
    d.angle = d.angle || "custom";
    d.title = d.title || d.angle.replace(/_/g, " ");
  }
}

export function normalizePlan(data, product, lang, cta) {
  for (const d of data.directions) {
    for (const s of d.scenes) {
      if (s.purpose !== "intro" && s.on_screen && SCRIPT_RE[lang] && !SCRIPT_RE[lang].test(s.on_screen))
        s.on_screen = onScreenFor(s.purpose, lang, product, cta);
      if (s.purpose === "intro") s.on_screen = product.name;
      if (s.purpose === "cta" && !s.on_screen) s.on_screen = onScreenFor("cta", lang, product, cta);
    }
  }
  return data;
}

export function extractJson(text) {
  let t = String(text || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  const fence = t.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/);
  if (fence) t = fence[1];
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("no JSON object in response");
  return JSON.parse(t.slice(a, b + 1));
}
