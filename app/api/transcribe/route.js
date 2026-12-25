import { checkAccess, env } from "@/lib/server/env";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST multipart { audio: wav up to 4 MB } -> { words: [{ w, s, e }] }  (Groq Whisper, free tier)
export async function POST(req) {
  const denied = checkAccess(req); if (denied) return denied;
  if (!env.GROQ_API_KEY) return Response.json({ error: "Automatic captions are not available right now. Paste your script instead.", code: "nokey" }, { status: 503 });
  const form = await req.formData().catch(() => null), f = form?.get("audio"), lang = /^[a-z]{2}$/.test(form?.get("language") || "") ? form.get("language") : null;
  if (!f || typeof f === "string" || !f.size) return Response.json({ error: "audio file required" }, { status: 400 });
  if (f.size > 4_200_000) return Response.json({ error: "That recording is too long. Keep it under 90 seconds." }, { status: 413 });
  let last = 502;
  // the full model hears Urdu, Hindi and Punjabi better; turbo is fine for the rest
  for (const model of ["ur", "hi", "pa", "ar"].includes(lang) ? ["whisper-large-v3", "whisper-large-v3-turbo"] : ["whisper-large-v3-turbo", "whisper-large-v3"]) {
    const fd = new FormData(); fd.append("file", f, "voice.wav"); fd.append("model", model); fd.append("response_format", "verbose_json"); fd.append("timestamp_granularities[]", "word"); fd.append("temperature", "0"); if (lang) fd.append("language", lang);
    const r = await fetch(`${env.GROQ_BASE_URL}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` }, body: fd, signal: AbortSignal.timeout(28000) }).catch(() => null);
    if (!r?.ok) { last = r?.status || 502; continue; }
    const j = await r.json().catch(() => null), words = (j?.words || []).map((x) => ({ w: String(x.word || "").trim(), s: +x.start || 0, e: +x.end || 0 })).filter((x) => x.w);
    return Response.json({ words, language: j?.language || null, model });
  }
  return Response.json({ error: last === 429 ? "The free caption quota is used up for now. Try again in a few minutes or paste your script." : "Captions failed. Paste your script instead.", code: last === 429 ? "quota" : "failed" }, { status: last === 429 ? 429 : 502 });
}
