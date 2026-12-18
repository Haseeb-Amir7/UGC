import { env } from "./env";

// Gemini TTS. The current docs use the Interactions API; older models use generateContent.
// Both are tried so a model rename on Google's side does not break voiceovers.

function wavFromPcm(pcm, sampleRate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export class TtsError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}

async function call(url, body) {
  let r;
  try {
    r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify(body), signal: AbortSignal.timeout(55000) });
  } catch (e) {
    throw new TtsError("network", String(e.message || e));
  }
  if (r.status === 429) throw new TtsError("quota", "Gemini TTS daily free quota reached (429)");
  if (r.status === 404 || r.status === 400) throw new TtsError("unsupported", `HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  if (!r.ok) throw new TtsError(r.status >= 500 ? "server" : "client", `HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

function findAudio(obj) {
  // Interactions API: steps[].content[].data (base64 WAV) ; generateContent: candidates[0].content.parts[].inlineData
  for (const step of obj?.steps || []) for (const c of step?.content || []) if (c?.data) return { b64: c.data, mime: c.mime_type || c.mimeType || "audio/wav" };
  if (obj?.output_audio?.data) return { b64: obj.output_audio.data, mime: obj.output_audio.mime_type || "audio/wav" };
  for (const p of obj?.candidates?.[0]?.content?.parts || []) if (p?.inlineData?.data) return { b64: p.inlineData.data, mime: p.inlineData.mimeType || "audio/l16" };
  return null;
}

export async function synthesize(text, { voice = "Sulafat", style = "" } = {}) {
  if (!env.GEMINI_API_KEY) throw new TtsError("not_configured", "GEMINI_API_KEY not set");
  const tries = [
    { model: env.GEMINI_TTS_MODEL, url: `${env.GEMINI_BASE_URL}/interactions`, body: {
      model: env.GEMINI_TTS_MODEL,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: style ? [{ type: "speech_metadata", style }] : [] }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice }] } } },
    { model: env.GEMINI_TTS_FALLBACK_MODEL, url: `${env.GEMINI_BASE_URL}/models/${env.GEMINI_TTS_FALLBACK_MODEL}:generateContent`, body: {
      contents: [{ parts: [{ text: style ? `Say in a ${style} way: ${text}` : text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } } },
  ];
  let last;
  for (const t of tries) {
    try {
      const j = await call(t.url, t.body);
      const a = findAudio(j);
      if (!a) throw new TtsError("invalid_output", "no audio in response");
      let buf = Buffer.from(a.b64, "base64");
      if (buf.subarray(0, 4).toString() !== "RIFF") {
        const rate = Number((a.mime.match(/rate=(\d+)/) || [])[1]) || 24000;
        buf = wavFromPcm(buf, rate);
      }
      return { wav: buf, model: t.model };
    } catch (e) {
      last = e;
      if (e.code === "quota" || e.code === "not_configured") throw e;   // fallback model shares the same quota
    }
  }
  throw last;
}
