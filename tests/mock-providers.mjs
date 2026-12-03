// Local stand-ins for hosted APIs so integration code can be tested offline.
// They prove OUR code (requests, parsing, fallbacks), not that the real services work.
//   /groq/...        always 429 (exhausted free quota)       -> tests fallback to the next LLM
//   /openrouter/...  OpenAI-compatible chat completions        -> returns a valid plan
//   /gemini/...      Gemini Interactions API TTS              -> real speech via espeak-ng, lines separated by pauses
//   /gemini429/...   Gemini TTS quota exhausted
//   /cf/...          Cloudflare Workers AI image
import http from "node:http";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const LINES = {
  en: ["Wait, my skin has never looked this awake.", "This is {n}, and I use it every morning.", "It sinks in fast with zero sticky feeling.", "Tap the link and grab yours."],
  ur: ["رکیں، یہ میری صبح کا راز ہے۔", "یہ ہے {n}۔", "جلدی جذب ہوتا ہے اور چپچپاہٹ بالکل نہیں۔", "ابھی آرڈر کریں۔"],
  hi: ["रुकिए, ये मेरी सुबह का राज़ है।", "ये है {n}।", "जल्दी सोखता है और बिल्कुल चिपचिपा नहीं।", "अभी ऑर्डर करें।"],
};
const IDX = { hook: 0, intro: 1, benefit: 2, cta: 3 };

function wav(samples, rate) {
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => pcm.writeInt16LE(Math.max(-32768, Math.min(32767, v)), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

function speak(text) {
  const lang = /[؀-ۿ]/.test(text) ? "ur" : /[ऀ-ॿ]/.test(text) ? "hi" : "en-us";
  const parts = text.split(/<long pause>|<short pause>/).map((s) => s.trim()).filter(Boolean);
  let all = [];
  for (const p of parts) {
    execFileSync("espeak-ng", ["-v", lang, "-s", "175", "-w", "/tmp/mock_tts.wav", p]);
    const b = fs.readFileSync("/tmp/mock_tts.wav");
    const rate = b.readUInt32LE(24);
    const data = b.subarray(44);
    const s = []; for (let i = 0; i + 1 < data.length; i += 2) s.push(data.readInt16LE(i));
    if (all.length) all = all.concat(new Array(Math.round(rate * 0.45)).fill(0));
    all = all.concat(s);
    var R = rate;
  }
  return wav(all, R);
}

function json(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { "Content-Type": "application/json" }); res.end(b); }

http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    console.log(req.method, req.url);
    if (req.url.startsWith("/groq/")) return json(res, 429, { error: "rate limited" });
    if (req.url.startsWith("/openrouter/")) {
      const prompt = body.messages.at(-1).content;
      let content;
      if (prompt.startsWith("Shorten")) {
        const arr = JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1));
        content = JSON.stringify({ scenes: arr.map((s) => ({ ...s, voice: s.voice.split(" ").slice(0, 4).join(" ") })) });
      } else {
        const lang = prompt.includes("Urdu") ? "ur" : prompt.includes("Hindi") ? "hi" : "en";
        const name = prompt.match(/Product name: (.+)/)[1].trim();
        const order = prompt.match(/exactly these scenes in this order: (.+?)\.\n/)[1];
        const purposes = [...order.matchAll(/(\w+) \(max/g)].map((m) => m[1]);
        const mk = (angle) => ({ angle, title: angle, scenes: purposes.map((p) => ({ purpose: p, voice: LINES[lang][IDX[p]].replace("{n}", name),
          on_screen: { hook: "WAIT", intro: name, benefit: lang === "en" ? "NO STICKY FEEL" : "SPECIAL", cta: "SHOP NOW" }[p] })) });
        content = "```json\n" + JSON.stringify({ insight: { category: "skincare" }, directions: [mk("first_impression"), mk("demo")] }) + "\n```";
      }
      return json(res, 200, { choices: [{ message: { content } }] });
    }
    if (req.url.startsWith("/gemini429/")) return json(res, 429, { error: { message: "quota" } });
    if (req.url.startsWith("/gemini/")) {
      const text = body.input?.[0]?.content?.[0]?.text || body.contents?.[0]?.parts?.[0]?.text || "";
      return json(res, 200, { steps: [{ content: [{ type: "audio", mime_type: "audio/wav", data: speak(text).toString("base64") }] }] });
    }
    if (req.url.startsWith("/cf/")) {
      const png = execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "gradients=s=1024x1024:c0=0x334455:c1=0xaa8866", "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]);
      return json(res, 200, { result: { image: png.toString("base64") }, success: true });
    }
    json(res, 404, { error: "unknown" });
  });
}).listen(Number(process.argv[2] || 8787), "127.0.0.1", () => console.log("mock providers ready"));
