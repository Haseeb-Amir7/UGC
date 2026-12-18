import { checkAccess } from "@/lib/server/env";
import { synthesize, TtsError } from "@/lib/server/tts";
import { isVoice, DEFAULT_VOICE, TONES, DEFAULT_TONE } from "@/lib/shared/voices";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST { lines: [..], lang, voice, tone } -> audio/wav (all lines in ONE request to save the daily free quota)
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const lines = (b?.lines || []).map((l) => String(l).trim()).filter(Boolean);
  if (!lines.length || lines.join(" ").length > 1200) return Response.json({ error: "1 to 1200 characters of script required" }, { status: 400 });
  const text = lines.join(" <long pause> ");
  const voice = isVoice(b.voice) ? b.voice : DEFAULT_VOICE;
  const style = TONES[b.tone] || TONES[DEFAULT_TONE];
  try {
    const { wav, model } = await synthesize(text, { voice, style });
    return new Response(wav, { headers: { "Content-Type": "audio/wav", "X-Voice-Model": `gemini:${model}/${voice}`, "Cache-Control": "no-store" } });
  } catch (e) {
    const code = e instanceof TtsError ? e.code : "error";
    const status = code === "not_configured" ? 501 : code === "quota" ? 429 : 502;
    return Response.json({ error: String(e.message || e), code }, { status });
  }
}
