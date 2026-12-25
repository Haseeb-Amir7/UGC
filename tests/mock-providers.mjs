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
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const buf = Buffer.concat(chunks);
    if (/numbered shots \(0 to/.test(buf.toString("latin1"))) { const n = +/These are (\d+) numbered/.exec(buf.toString("latin1"))[1], R = ["outside", "living", "kitchen", "bedroom", "bath"], c = JSON.stringify({ cells: Array.from({ length: n }, (_, i) => ({ i, score: 4 + ((i * 7) % 6), boring: i % 11 === 10, shot: ["wide", "medium", "close"][i % 3], room: R[i % 5] })) }); console.log("RATE", n); return json(res, 200, req.url.startsWith("/gemini/") ? { candidates: [{ content: { parts: [{ text: c }] } }] } : { choices: [{ message: { content: c } }] }); }
    if (/photo\(s\)\. For each, in order/.test(buf.toString("latin1"))) { const type = fs.existsSync("/tmp/mock_photo") ? fs.readFileSync("/tmp/mock_photo", "utf8").trim() : "product", c = JSON.stringify({ items: [{ type, text: "matte green steel bottle, screw cap" }] }); return json(res, 200, req.url.startsWith("/gemini/") ? { candidates: [{ content: { parts: [{ text: c }] } }] } : { choices: [{ message: { content: c } }] }); }
    if (req.url.startsWith("/openrouter/") && /editing assistant inside a video editor|Plan the edit of this|numbered frames of one raw|You write and direct short UGC|You plan (property videos|Instagram reels)|You are a motion designer for short/.test(buf.toString())) { // video editor: checks the shapes, not the model
      const t = buf.toString(), say = (o) => json(res, 200, { choices: [{ message: { content: JSON.stringify(o) } }] }); if (process.env.ED_BUSY) return json(res, 429, {});
      if (/numbered frames of one raw/.test(t)) return say({ about: "A product on a table", title: "Look at this", preset: "hype", best: [1, 3] });
      if (/You are a motion designer for short/.test(t)) return say({ look: "circuit", cta: "Order yours today", beats: [{ line: 0, g: "card", text: "Drink enough water", sub: "Every single day" }, { line: 1, g: "word", text: "cold" }, { line: 2, g: "list", items: ["To the gym", "To the office", "On long trips"] }, { line: 3, g: "stat", text: "500%", sub: "made up" }] });
      if (/You plan (property videos|Instagram reels)/.test(t)) return say(/You plan property/.test(t) ? { style: "listing", seconds: null, music: "lofi", named: "", title: "5 marla in DHA", price: "2.5 crore", facts: ["5 marla", "3 beds", "9 baths"], place: "DHA Lahore", contact: "0300 1234567", reply: "Property ki video ready hai." } : { style: "beat", seconds: 15, music: "bhangra", named: /pasoori/i.test(t) ? "Pasoori" : "", title: "Gym day", reply: "Reel ready hai, beat par cut ki hai." });
      if (/You write and direct short UGC/.test(t)) { const now = /The user now says: \\"(.*?)\\"/.exec(t)?.[1], b = { kind: "video", lang: "en", presenter: { who: "woman, 28, dark ponytail, grey t-shirt", gender: "F" }, place: "bright modern gym, daylight", product: "matte green water bottle", scenes: [{ say: "Okay, I carry this bottle everywhere I go.", shot: "talk", look: "selfie, bottle in left hand near the chest", move: "small nod" }, { say: "My water stays cold for the whole day.", shot: "product", look: "bottle held over a gym bench", move: "hand turns the bottle" }, { say: "And it never leaks in my bag. Just try it.", shot: "talk", look: "closer, bottle raised to the camera", move: "raises the bottle" }], title: "Cold all day", cta: "Get yours", preset: "clean", reply: "A friendly woman in a gym shows your bottle." }; if (!now) return say(b); if (/caption|music/i.test(now)) return say({ kind: "edit" }); if (/shorter/.test(now)) { b.scenes[2].say = "It never leaks. Try it."; b.reply = "Shorter last line."; return say(b); } b.presenter = { who: "man, 32, short beard, black shirt", gender: "M" }; b.reply = "Now a man presents it."; return say(b); }
      if (/Plan the edit of this/.test(t)) return say({ title: "Cold water all day", kicker: "Bottle", name: "", cta: "Order yours", preset: "product", points: [{ line: 1, text: "Cold all day" }], keys: ["water", "cold", "leaks", "gym", "trips", "today"], drop: [], broll: [{ line: 2, query: "gym workout" }], emojis: [{ line: 1, emoji: "\u2744\uFE0F" }] });
      const q = /Request: ([^"\\]*)/.exec(t)?.[1] || ""; return say(/joke/.test(q) ? { ops: [], reply: "I can only edit this video." } : /gym/.test(q) ? { ops: [{ op: "drop_lines", lines: [Number(/(\d+): [^\\]*gym/.exec(t)?.[1] ?? 0)] }, { op: "text", text: "Never leaks", line: 1, style: "stamp" }, { op: "launch_rocket" }], reply: "Gym wali line nikal di." } : { ops: [{ op: "captions", color: "#4da3ff", place: "top" }, { op: "zoom", mode: "off" }], reply: "Captions upar, zoom band." });
    }
    if (req.url.endsWith("/audio/transcriptions")) { // Groq Whisper shape; checks that the word option and a WAV arrive
      const raw = buf.toString("latin1"); if (!raw.includes("timestamp_granularities[]") || !raw.includes("RIFF")) return json(res, 400, { error: "bad" });
      if (fs.existsSync("/tmp/words.json")) return json(res, 200, { language: "english", words: JSON.parse(fs.readFileSync("/tmp/words.json")) });
      const ws = "Hello this is a real test of the caption tool. It should follow my voice.".split(" "); return json(res, 200, { language: "english", text: ws.join(" "), words: ws.map((word, i) => ({ word, start: 0.3 + i * 0.35, end: 0.6 + i * 0.35 })) });
    }
    if (req.url.startsWith("/pexels/")) { if (req.headers.authorization !== "pexkey") return json(res, 401, {}); return json(res, 200, req.url.includes("videos") ? { videos: [{ id: 7290889, image: "https://images.pexels.com/videos/1.jpeg", url: "https://www.pexels.com/video/1/", user: { name: "Test Author" }, video_files: [{ file_type: "video/mp4", width: 360, height: 640, link: "https://videos.pexels.com/a.mp4" }, { file_type: "video/mp4", width: 720, height: 1280, link: "https://videos.pexels.com/b.mp4" }] }] } : { photos: [] }); }
    if (req.url.startsWith("/cfquota/")) return json(res, 429, { errors: [{ code: 4006, message: "you have used up your daily free allocation of 10,000 neurons" }] });
    if (req.url.startsWith("/gw/v1/credits")) return json(res, 200, { balance: (4.62 - 0.02 * (globalThis.gw || 0)).toFixed(4), total_used: (0.38 + 0.02 * (globalThis.gw || 0)).toFixed(4) });
    if (req.url.startsWith("/gw/")) {
      // Vercel AI Gateway images API: answers a SQUARE image whatever was asked, so the client cover-crop is exercised
      const body = JSON.parse(buf.toString() || "{}");
      if (req.headers.authorization !== "Bearer gwkey") return json(res, 401, { error: { message: "bad key" } });
      globalThis.gw = (globalThis.gw || 0) + 1;
      if (process.env.GW_LIMIT && globalThis.gw > Number(process.env.GW_LIMIT)) return json(res, 402, { error: { message: "Insufficient credit balance" } });
      const imgs = body.images || [];
      console.log("GATEWAY", req.url, body.model, "refs=" + imgs.length, "n=" + globalThis.gw, (body.prompt || "").slice(0, 50));
      const args = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x6a7f5a:s=1024x1024"];
      if (imgs[0]) {
        fs.writeFileSync("/tmp/mock_gw.png", Buffer.from(imgs[0].image_url.replace(/^data:[^,]+,/, ""), "base64"));
        args.push("-i", "/tmp/mock_gw.png", "-filter_complex", "[1:v]scale=480:-1[p];[0:v][p]overlay=(W-w)/2:(H-h)/2");
      }
      args.push("-frames:v", "1", "-f", "image2pipe", "-vcodec", "mjpeg", "-");
      return json(res, 200, { created: 1, data: [{ b64_json: execFileSync("ffmpeg", args).toString("base64") }] });
    }
    if ((req.headers["content-type"] || "").startsWith("multipart/form-data")) {
      // Cloudflare FLUX.2 views: make a plausible "other angle" from the input image
      const form = await new Request("http://x", { method: "POST", headers: { "content-type": req.headers["content-type"] }, body: buf }).formData();
      const prompt = String(form.get("prompt"));
      if (/Art direction/.test(prompt)) console.log("ARTDIR", prompt.match(/Art direction[^.]*\./)[0].slice(0, 160));
      if (process.env.MOCK_HAND_PNG && /hold|hand|wrist|grip/i.test(prompt) && !/casting photograph/.test(prompt))
        return json(res, 200, { result: { image: fs.readFileSync(process.env.MOCK_HAND_PNG).toString("base64") }, success: true });
      if (/^(Full-length|Waist-up) casting photograph/.test(prompt)) {
        const w = Number(form.get("width")), h = Number(form.get("height"));
        execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=0xd0d0d0:s=${w}x${h}`, "-vf",
          `drawbox=x=${Math.round(w * 0.4)}:y=${Math.round(h * 0.12)}:w=${Math.round(w * 0.2)}:h=${Math.round(h * 0.16)}:color=0x8d5a3b:t=fill,drawbox=x=${Math.round(w * 0.33)}:y=${Math.round(h * 0.3)}:w=${Math.round(w * 0.34)}:h=${Math.round(h * 0.62)}:color=0x5a6b7a:t=fill`, "-frames:v", "1", "/tmp/mock_cast.png"]);
        globalThis.castCount = (globalThis.castCount || 0) + 1;
        console.log("CAST", globalThis.castCount, w, h, "refs=" + [0, 1, 2, 3].filter((i) => form.get(`input_image_${i}`)).length);
        return json(res, 200, { result: { image: fs.readFileSync("/tmp/mock_cast.png").toString("base64") }, success: true });
      }
      if (/Image \d is the (model|location) reference/.test(prompt)) console.log("REFS", [0, 1, 2, 3].filter((i) => form.get(`input_image_${i}`)).length, (prompt.match(/Image \d is the (model|location) reference/g) || []).join(" + "));
      if (!prompt.startsWith("Show the exact same product")) {
        // creative frame scene: gradient set + a stand-in "model" block; blend mode puts the reference product in
        const w = Number(form.get("width")), h = Number(form.get("height"));
        if (prompt.startsWith("Premium studio")) {
          // studio pose: solid backdrop in the requested color, a "hand" from the right, the reference product
          const COLORS = { oxblood: "6e1a22", crimson: "a51f2d", orange: "b4521e", charcoal: "232325", grey: "c8d0d6", beige: "d8c4a6", chocolate: "3e2a22", sage: "94a38e", forest: "24402f", cobalt: "2442a0", butter: "e8cf74", blush: "e0b2b6" };
          const col = Object.entries(COLORS).find(([k]) => prompt.includes(k))?.[1] || "777777";
          fs.writeFileSync("/tmp/mock_ref.png", Buffer.from(await form.get("input_image_0").arrayBuffer()));
          const pw = Math.round(w * 0.5);
          execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=0x${col}:s=${w}x${h}`, "-i", "/tmp/mock_ref.png", "-filter_complex",
            `[0:v]drawbox=x=${Math.round(w * 0.62)}:y=${Math.round(h * 0.5)}:w=${Math.round(w * 0.38)}:h=${Math.round(h * 0.09)}:color=0xc69c7c:t=fill[bg];[1:v]scale=${pw}:-1[p];[bg][p]overlay=(W-w)/2:(H-h)/2`, "-frames:v", "1", "/tmp/mock_scene.png"]);
          console.log("STUDIO", w, h, col, prompt.slice(37, 90));
          return json(res, 200, { result: { image: fs.readFileSync("/tmp/mock_scene.png").toString("base64") }, success: true });
        }
        const hash = [...prompt].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
        const c0 = (hash & 0xffffff).toString(16).padStart(6, "0"), c1 = ((hash >>> 5) & 0xffffff).toString(16).padStart(6, "0");
        const args = ["-v", "error", "-y", "-f", "lavfi", "-i", `gradients=s=${w}x${h}:c0=0x${c0}:c1=0x${c1}:seed=${hash % 100}`];
        const person = /model|hands|person/.test(prompt);
        let vf = person ? `drawbox=x=${Math.round(w * 0.62)}:y=${Math.round(h * 0.25)}:w=${Math.round(w * 0.22)}:h=${Math.round(h * 0.6)}:color=0x3a2f2a@0.85:t=fill` : "null";
        if (form.get("input_image_0")) {
          fs.writeFileSync("/tmp/mock_ref.png", Buffer.from(await form.get("input_image_0").arrayBuffer()));
          args.push("-i", "/tmp/mock_ref.png");
          vf = `[0:v]${vf}[bg];[1:v]scale=${Math.round(w * 0.4)}:-1[p];[bg][p]overlay=(W-w)/2:(H-h)/2`;
          args.push("-filter_complex", vf);
        } else args.push("-vf", vf);
        args.push("-frames:v", "1", "/tmp/mock_scene.png");
        execFileSync("ffmpeg", args);
        console.log("SCENE", form.get("input_image_0") ? "blend" : "exact", w, h, prompt.slice(0, 50));
        return json(res, 200, { result: { image: fs.readFileSync("/tmp/mock_scene.png").toString("base64") }, success: true });
      }
      if (prompt.includes("The product is the exact item in image 1")) {
        // photoshoot shot: requested size, a scene colour per style, a "person" block when a model is asked for
        const w = Number(form.get("width")), h = Number(form.get("height"));
        const refs = [0, 1, 2, 3].filter((i) => form.get(`input_image_${i}`));
        fs.writeFileSync("/tmp/mock_ref.png", Buffer.from(await form.get("input_image_0").arrayBuffer()));
        const hue = [...prompt.slice(0, 60)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
        const person = /fictional (adult|creator|model)/.test(prompt);
        const col = execFileSync("python3", ["-c", `import colorsys;r,g,b=colorsys.hls_to_rgb(${hue}/360,0.55,0.35);print('%02x%02x%02x'%(int(r*255),int(g*255),int(b*255)))`]).toString().trim();
        const pw = Math.round(Math.min(w, h) * 0.55);
        execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=0x${col}:s=${w}x${h}`, "-i", "/tmp/mock_ref.png", "-filter_complex",
          `[0:v]${person ? `drawbox=x=${Math.round(w * 0.6)}:y=${Math.round(h * 0.2)}:w=${Math.round(w * 0.3)}:h=${Math.round(h * 0.7)}:color=0xb58c6e:t=fill,` : ""}noise=alls=8:allf=t[bg];[1:v]scale=${pw}:-1[p];[bg][p]overlay=(W-w)/2:(H-h)/2`, "-frames:v", "1", "/tmp/mock_shot.png"]);
        console.log("SHOOT", w, h, "refs=" + refs.length, person ? "person" : "", prompt.slice(0, 70));
        return json(res, 200, { result: { image: fs.readFileSync("/tmp/mock_shot.png").toString("base64") }, success: true });
      }
      const img = Buffer.from(await form.get("input_image_0").arrayBuffer());
      fs.writeFileSync("/tmp/mock_in.png", img);
      const vf = /back/.test(prompt) ? "hflip,eq=brightness=-0.08" : /above/.test(prompt) ? "scale=iw:ih*0.55" : /below/.test(prompt) ? "scale=iw:ih*0.8,vflip,vflip" : /right/.test(prompt) ? "scale=iw*0.7:ih" : "scale=iw*0.7:ih,hflip";
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "/tmp/mock_in.png", "-vf", `${vf},pad=max(iw\\,ih):max(iw\\,ih):(ow-iw)/2:(oh-ih)/2:color=0xececec,scale=1024:1024`, "/tmp/mock_out.png"]);
      console.log("VIEW", prompt.slice(0, 60), "w=", form.get("width"));
      return json(res, 200, { result: { image: fs.readFileSync("/tmp/mock_out.png").toString("base64") }, success: true });
    }
    const raw = buf.toString();
    const body = raw ? JSON.parse(raw) : {};
    console.log(req.method, req.url);
    // watermark detection (vision): fixed box matching tests' "© MY STUDIO" stamp at the bottom right
    { const u = String((body.messages || []).at(-1)?.content || ""), say = (o) => json(res, 200, { choices: [{ message: { content: JSON.stringify(o) } }] }); // Auto Edit
      if (u.startsWith("Rewrite every caption line")) { const ls = u.split("\n\n").slice(1).join("\n\n").split("\n").map((l) => l.replace(/^\d+: /, "")); return say({ lines: ls.map((l) => (u.includes("Urdu script") ? "ہماری نئی دکان اس جمعہ کو کھل رہی ہے" : u.includes("natural spoken English") ? "our new shop opens this Friday" : u.includes("Roman Urdu: ") ? "hamari nayi dukaan is jumme ko khul rahi hai" : l)) }); }
      if (u.startsWith("Plan the on-screen text")) return say(u.includes("Urdu script") ? { field: "announcement", kicker: "اعلان", title: "نئی دکان جمعہ کو کھل رہی ہے", name: "", cta: "جمعہ کو ملتے ہیں", points: [{ line: 0, text: "جمعہ کو افتتاح" }], keys: ["جمعہ", "دکان"] } : { field: "announcement", kicker: "Big news", title: "New store opens this Friday", name: "", cta: "See you on Friday", points: [{ line: 0, text: "Opens this Friday" }, { line: 1, text: "Six months of work" }, { line: 2, text: "First hour for students" }], keys: ["Friday", "months", "special", "friend", "jumme", "dukaan"] }); }
    if (req.url.startsWith("/groq/") && JSON.stringify(body.messages || []).includes("overlays that were added")) {
      console.log("GROQ-DETECT", body.model);
      return json(res, 200, { choices: [{ message: { content: JSON.stringify({ marks: [{ label: "© MY STUDIO text", kind: "text", box: [590, 890, 990, 960], confidence: 0.92 }] }) } }] });
    }
    if (req.url.startsWith("/groq/")) return json(res, 429, { error: "rate limited" });
    if (req.url.startsWith("/openrouter/")) {
      const prompt = body.messages.at(-1).content;
      let content;
      if (prompt.startsWith("Product facts (JSON)")) {
        fs.appendFileSync("/tmp/mock_copy_models.log", body.model + "\n");
        content = JSON.stringify({ ad_copy: { masthead: "AURA", title: "Night Oil", subtitle: "Overnight repair oil", benefits: ["Soft", "Glow", "Calm", "Clean"], tagline: "Wake up to softer skin", kicker: ["Skincare that", "works overnight"], badge: "New" },
          headlines: [`Your skin, rested (${body.model})`, "Ten drops before bed", "The 30 second night ritual", "Why everyone asks about my skin", "Sleep in, glow out"] });
      } else if (prompt.startsWith("Write 3 different short editorial headlines")) {
        const lang = prompt.includes("Urdu") ? "ur" : prompt.includes("Hindi") ? "hi" : "en";
        content = JSON.stringify({ headlines: { en: ["Back in stock", "Built for the city", "Quietly iconic"], ur: ["واپس آ گیا", "شہر کے لیے", "سادہ مگر خاص"], hi: ["फिर से आ गया", "शहर के लिए", "सादा पर ख़ास"] }[lang] });
      } else if (prompt.startsWith("Shorten")) {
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
    if (req.url.startsWith("/gemini/") && req.url.includes(":generateContent") && body.contents?.[0]?.parts?.some((p) => p.inline_data)) {
      const parts = body.contents[0].parts, text = parts.find((p) => p.text)?.text || "";
      if (text.startsWith("You are a senior commercial product photographer")) {
        const name = (text.match(/The seller calls it "([^"]+)"/) || [])[1] || "Product";
        const cats = { perfume: /perfume|parfum|noir/i, skincare: /serum|cream|glow/i, footwear: /sneaker|shoe|runner/i, watch: /watch/i, apparel: /shirt|tee|hoodie/i, electronics: /earbud|headphone|speaker/i, food: /chips|snack|crisps/i, home_decor: /vase|candle/i };
        const category = Object.entries(cats).find(([, re]) => re.test(name))?.[0] || "other";
        console.log("ANALYZE", name, category, "images=" + parts.filter((p) => p.inline_data).length);
        const profile = { category, product_type: name.toLowerCase(), visible_text: name.split(/\s+/).slice(0, 2).map((w) => w.toUpperCase()), colors: { perfume: [{ name: "amber", hex: "#c98a2b" }], skincare: [{ name: "amber", hex: "#b86a2a" }], footwear: [{ name: "white", hex: "#f2f2f0" }], watch: [{ name: "navy", hex: "#142033" }], apparel: [{ name: "navy blue", hex: "#284a8c" }], electronics: [{ name: "white", hex: "#fafafa" }], food: [{ name: "red", hex: "#dc2828" }], home_decor: [{ name: "sage green", hex: "#789682" }] }[category] || [{ name: "grey", hex: "#888888" }],
          materials: ["glass"], finish: "glossy", shape: "compact", features: ["clean label"], packaging: "none visible", audience: "young professionals", price_tier: { perfume: "luxury", watch: "premium", food: "budget", apparel: "mid" }[category] || "mid", usage: "held", visible_side: "front", product_box: [120, 200, 880, 800],
          environments: [`${name} on a sunlit stone bench`, `${name} beside a linen napkin and coffee`], mood: "calm luxury", lighting: "soft directional window light" };
        return json(res, 200, { candidates: [{ content: { parts: [{ text: "```json\n" + JSON.stringify(profile) + "\n```" }] } }] });
      }
      if (text.startsWith("This image is a style reference")) {
        console.log("STYLE");
        return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ background: "seamless coral paper with a soft gradient", lighting: "soft beauty dish", palette: ["#e8664f", "#f6d5c8"], props: ["pink roses"], camera: "close-up beauty portrait at eye level", pose: "holds the product beside the cheek", has_person: true, mood: "fresh glowing editorial", layout: "serif", summary: "Coral beauty cover with roses" }) }] } }] });
      }
      if (text.startsWith("Image 1 is the real product photo. Image 2 is an AI advertising photo where")) {
        console.log("LOCATE");
        return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ found: true, box_2d: [430, 389, 785, 590], angle: 0, in_hand: true, side: "front", occluded: 25 }) }] } }] });
      }
      if (text.startsWith("Image 1 is the real product photo")) {
        globalThis.qaCount = (globalThis.qaCount || 0) + 1;
        const fail = globalThis.qaCount % 4 === 0;
        console.log("QA", globalThis.qaCount, fail ? "fail" : "pass");
        if (process.env.MOCK_QA_FAILALL) {
          console.log("QA-FAILALL");
          return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ product_visible: false, product_area: 0, product_match: 2, text_ok: null, realism: 5, defects: ["product in both hands"], verdict: "fail", fix: "one product only" }) }] } }] });
        }
        if (process.env.MOCK_QA_SMALL && globalThis.qaCount % 3 === 1) {
          console.log("QA-SMALL");
          return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ product_visible: true, product_area: 1, product_match: 8, text_ok: null, realism: 9, defects: [], verdict: "pass", fix: "" }) }] } }] });
        }
        if (process.env.MOCK_QA_MISSING && globalThis.qaCount % 3 === 1) {
          console.log("QA-MISSING");
          return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ product_visible: false, product_area: 0, product_match: 9, text_ok: null, realism: 9, defects: [], verdict: "pass", fix: "" }) }] } }] });
        }
        const qa = fail ? { product_match: 4, text_ok: false, realism: 6, defects: ["label text garbled"], verdict: "fail", fix: "copy the label text exactly" } : { product_match: 8, text_ok: true, realism: 8, defects: [], verdict: "pass", fix: "" };
        return json(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify(qa) }] } }] });
      }
    }
    if (req.url.startsWith("/gemini/")) {
      console.log("VOICE", JSON.stringify(body.generation_config || body.generationConfig), JSON.stringify(body.input?.[0]?.content?.[0]?.annotations || []));
      const text = body.input?.[0]?.content?.[0]?.text || body.contents?.[0]?.parts?.[0]?.text || "";
      return json(res, 200, { steps: [{ content: [{ type: "audio", mime_type: "audio/wav", data: speak(text).toString("base64") }] }] });
    }
    if (req.url.includes("flux-1-schnell")) {
      const jb = JSON.parse(buf.toString() || "{}");
      if (/Art direction/.test(jb.prompt || "")) console.log("ARTDIR-SCENE", jb.prompt.match(/Art direction[^.]*\./)[0].slice(0, 160));
      if ("seed" in jb) return json(res, 400, { errors: [{ message: "AiError: Bad input: Error: Additional or unevaluated properties '/seed' at '/' not allowed", code: 5006 }], success: false });
    }
    if (req.url.startsWith("/cf/") && process.env.MOCK_HAND_PNG && !req.url.includes("schnell")) {
      return json(res, 200, { result: { image: fs.readFileSync(process.env.MOCK_HAND_PNG).toString("base64") }, success: true });
    }
    if (req.url.startsWith("/cf/")) {
      const png = execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "gradients=s=1024x1024:c0=0x334455:c1=0xaa8866", "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]);
      return json(res, 200, { result: { image: png.toString("base64") }, success: true });
    }
    json(res, 404, { error: "unknown" });
  });
}).listen(Number(process.argv[2] || 8787), "127.0.0.1", () => console.log("mock providers ready"));
