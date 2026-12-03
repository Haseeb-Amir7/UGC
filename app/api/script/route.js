import { checkAccess } from "@/lib/server/env";
import { completeJson } from "@/lib/server/llm";
import { SYSTEM, LANG_NAMES, STRUCTURES, llmPrompt, validatePlan, normalizePlan, templateDirections, checkScript, wordCount } from "@/lib/shared/copy";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST { mode: "write", product, lang, duration, angle, cta }  -> { plan, source, attempts }
// POST { mode: "shorten", scenes, lang, maxWords }               -> { scenes | null, source, attempts }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  if (!b) return Response.json({ error: "bad JSON" }, { status: 400 });
  const lang = ["en", "ur", "hi"].includes(b.lang) ? b.lang : null;
  if (!lang) return Response.json({ error: "lang must be en, ur or hi" }, { status: 400 });

  if (b.mode === "shorten") {
    const scenes = Array.isArray(b.scenes) ? b.scenes : [];
    const purposes = scenes.map((s) => s.purpose);
    const maxWords = Math.max(4, Number(b.maxWords) || 10);
    const messages = [{ role: "system", content: SYSTEM }, { role: "user", content:
      `Shorten this ${LANG_NAMES[lang]} ad script to at most ${maxWords} spoken words total. Keep the same scenes in the same order, ` +
      `same language and script, keep the product name. Return {"scenes": [{"purpose": "", "voice": "", "on_screen": ""}]}.\n` +
      JSON.stringify(scenes.map((s) => ({ purpose: s.purpose, voice: s.voice, on_screen: s.on_screen }))) }];
    const validate = (d) => {
      if ((d.scenes || []).map((s) => s.purpose).join() !== purposes.join()) throw new Error("bad scenes");
      if (d.scenes.reduce((a, s) => a + wordCount(s.voice || ""), 0) > maxWords + 1) throw new Error("still too long");
      d.scenes.forEach((s) => checkScript(s.voice, lang));
    };
    const { data, provider, attempts } = await completeJson(messages, validate, { task: "fast", temperature: 0.4, maxTokens: 700 });
    if (!data) return Response.json({ scenes: null, source: null, attempts });
    const out = data.scenes.map((s, i) => ({ ...s, on_screen: ["intro", "cta"].includes(scenes[i].purpose) ? scenes[i].on_screen : s.on_screen || "" }));
    return Response.json({ scenes: out, source: `llm:${provider}`, attempts });
  }

  const duration = Number(b.duration);
  if (!STRUCTURES[duration]) return Response.json({ error: "duration must be 5, 8 or 10" }, { status: 400 });
  const product = { name: String(b.product?.name || "").slice(0, 80).trim(), description: String(b.product?.description || "").slice(0, 1200) };
  if (!product.name) return Response.json({ error: "product name required" }, { status: 400 });
  const cta = b.cta ? String(b.cta).slice(0, 60) : null;
  const angle = b.angle || null;

  const messages = [{ role: "system", content: SYSTEM }, { role: "user", content: llmPrompt(product, lang, duration, 3, angle, cta) }];
  const { data, provider, attempts } = await completeJson(messages, (d) => validatePlan(d, duration, lang));
  if (data) return Response.json({ plan: normalizePlan(data, product, lang, cta), source: `llm:${provider}`, attempts });
  return Response.json({ plan: templateDirections(product, lang, duration, cta, angle), source: "template", attempts });
}
