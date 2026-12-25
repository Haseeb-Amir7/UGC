// Languages the captions can be written in, whatever language is spoken.
// id, name, name on the button, what the writer is told, letters the answer must (or must not) contain
export const LANGS = [
  { id: "original", name: "As spoken", ask: "the same language and script as the transcript" },
  { id: "english", name: "English", ask: "natural spoken English", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "urdu", name: "اردو", ask: "Urdu in Urdu script (Nastaliq letters). Keep brand names in Latin letters", must: /[\u0600-\u06ff]/ },
  { id: "roman", name: "Roman Urdu", ask: "Roman Urdu: Urdu words written in everyday Latin letters, the way people text (example: \"aaj hum baat karenge\"). Keep English words in English. If the transcript is Urdu or Hindi do not translate, only change the letters", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "hindi", name: "हिन्दी", ask: "natural spoken Hindi in Devanagari script", must: /[\u0900-\u097f]/ },
  { id: "punjabi", name: "پنجابی", ask: "Punjabi as spoken in Pakistan, in Shahmukhi (Urdu) script", must: /[\u0600-\u06ff]/ },
  { id: "spanish", name: "Español", ask: "natural spoken Spanish", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "french", name: "Français", ask: "natural spoken French", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "german", name: "Deutsch", ask: "natural spoken German", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "turkish", name: "Türkçe", ask: "natural spoken Turkish", no: /[\u0600-\u06ff\u0900-\u097f]/ },
  { id: "indonesian", name: "Indonesia", ask: "natural spoken Indonesian", no: /[\u0600-\u06ff\u0900-\u097f]/ },
];
export const langById = (id) => LANGS.find((l) => l.id === id);
export const LANG_IDS = LANGS.map((l) => l.id);
export const NAMED = { original: "as spoken", english: "English", urdu: "Urdu", roman: "Roman Urdu", hindi: "Hindi", punjabi: "Punjabi", spanish: "Spanish", french: "French", german: "German", turkish: "Turkish", indonesian: "Indonesian" };
const HEAR = [["roman", /roman/i], ["english", /engl?i?sh|inglish|angrez|انگ/i], ["hindi", /hindi|ہندی/i], ["punjabi", /punjabi|پنجابی/i], ["spanish", /spanish|espa/i], ["french", /french|fran[cç]/i], ["german", /german|deutsch/i], ["turkish", /turkish|turki/i], ["indonesian", /indones/i], ["urdu", /urdu|اردو/i]];
// "voice urdu mein hai, captions english mein": the language nearest to the word captions wins
export function langIn(text) {
  const t = String(text || ""), c = [...t.matchAll(/caption\w*|subtitle\w*|کیپشن/gi)].map((m) => m.index + m[0].length / 2); if (!c.length) return null; let best = null, q = 1e9;
  for (const [id, r] of HEAR) for (const m of t.matchAll(new RegExp(r.source, "gi"))) { const near = Math.min(...c.map((x) => { const gap = m.index - x; return gap > 0 ? gap * 0.7 : -gap; })), between = t.slice(Math.min(m.index, ...c), Math.max(m.index, ...c)), d = near + (/voice|awaa?z|bol|speak|audio/i.test(between) ? 14 : 0); if (d < q) { q = d; best = id; } } return best === "urdu" && /roman/i.test(t) ? "roman" : best;
}
// what the visitor's words say about captions: "off", a language, "original" (just on), or null when they say nothing
export function capsIn(text) { const t = String(text || ""); if (!/caption|subtitle|کیپشن/i.test(t)) return null; if (/\b(no|without|bina|bagh?air|remove|hata\w*|nah?i|nai|mat|off)\b[^.,]{0,18}(caption|subtitle)|(caption|subtitle)\w*[^.,]{0,14}\b(nah?i|nai|mat|off|hata\w*|remove|na ho)\b/i.test(t) && !langIn(t)) return "off"; return langIn(t) || "original"; }
