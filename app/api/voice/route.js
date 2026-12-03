import { checkAccess } from "@/lib/server/env";
import { synthesize, TtsError } from "@/lib/server/tts";

export const runtime = "nodejs";
export const maxDuration = 60;

const VOICES = { female: "Kore", male: "Puck" };

// POST { lines: [..], lang, gender } -> audio/wav (all lines in ONE request to save the daily free quota)
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const lines = (b?.lines || []).map((l) => String(l).trim()).filter(Boolean);
  if (!lines.length || lines.join(" ").length > 1200) return Response.json({ error: "1 to 1200 characters of script required" }, { status: 400 });
  const text = lines.join(" <long pause> ");
  const style = "an excited, natural social-media creator talking to a friend, lively pace";
  try {
    const { wav, model } = await synthesize(text, { voice: VOICES[b.gender] || VOICES.female, style });
    return new Response(wav, { headers: { "Content-Type": "audio/wav", "X-Voice-Model": `gemini:${model}`, "Cache-Control": "no-store" } });
  } catch (e) {
    const code = e instanceof TtsError ? e.code : "error";
    const status = code === "not_configured" ? 501 : code === "quota" ? 429 : 502;
    return Response.json({ error: String(e.message || e), code }, { status });
  }
}
