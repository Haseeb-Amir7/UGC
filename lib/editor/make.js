// From one sentence to a finished UGC video: script, presenter, voice, filming. Every finished piece
// is kept, so "change the second line" films only that scene again.
import { decodeToMono, splitLines, SR } from "@/lib/engine/audio";
import { film } from "@/lib/shared/film";

const TAKE = 10.5; // seconds of speech in one shot
export const RATIO = { "9:16": [768, 1344], "4:5": [768, 1344], "1:1": [1024, 1024], "16:9": [1344, 768], source: [768, 1344] };
const VOICES = { F: ["Aoede", "Sulafat", "Achernar", "Despina"], M: ["Achird", "Algieba", "Zubenelgenubi", "Umbriel"] };
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function jpeg(src, w, h, max, q = 0.9) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, "image/jpeg", q)); }
export const b64 = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(blob); });
async function cover(blob, [W, H]) { const b = await createImageBitmap(blob), c = document.createElement("canvas"); c.width = W; c.height = H; const s = Math.max(W / b.width, H / b.height); c.getContext("2d").drawImage(b, (W - b.width * s) / 2, (H - b.height * s) / 2, b.width * s, b.height * s); return new Promise((r) => c.toBlob(r, "image/jpeg", 0.92)); }
export function wav(x, rate = 24000) { const k = SR / rate, n = Math.floor(x.length / k), v = new DataView(new ArrayBuffer(44 + n * 2)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (x[i * k] + x[i * k + 1]) / 2)) * 32767, true); return new Blob([v], { type: "audio/wav" }); }

const PHONE = "Real vertical phone photo, natural light, true skin texture with pores, slightly imperfect framing, no filter, no added text or logo.";
export function photoPrompt(b, s, { product, person, same }) {
  const refs = []; if (product) refs.push(`The first reference image is the product: ${b.product || "the product"}. Copy it exactly: same shape, size, colour, material and printed words.`); if (person) refs.push(`The ${product ? "second" : "first"} reference image shows the presenter. ${same ? "It is the same person, same face, hair and clothes, in the same place. Only the camera angle and pose change." : "Keep the same face, hair and skin."}`);
  if (s.shot === "product") return `Close-up phone photo of ${b.product || "the product"} in use, held by one natural hand, five fingers. ${s.look}. Place: ${b.place}. No face. ${refs.join(" ")} ${PHONE}`;
  return `${b.presenter.who}, adult. ${s.look}. Place: ${b.place}. ${b.product ? "The product is clearly visible and held naturally, five fingers on each hand." : ""} Looks into the camera, lips slightly open as if in the middle of a sentence, friendly. Head and shoulders fill the upper half of the frame. ${refs.join(" ")} ${PHONE}`;
}
export const filmPrompt = (b, s) => (s.shot === "product" ? `Close-up of ${b.product || "the product"} in a hand. ${s.move || "The hand turns it slowly"}. Handheld phone video, natural light. The product keeps its exact shape, colour and label. Nobody talks on screen.` : `${b.presenter.who} talks to the camera. ${b.place}. ${s.move || "Small natural gestures"}. Lips move in exact sync with the voice, real expressions, blinking, handheld phone video, natural light. ${b.product ? "The product in the hand keeps its exact shape, colour and label." : ""} One continuous shot.`);

async function photo({ prompt, size, refs, seed, kind, signal }) {
  const f = new FormData(); f.append("prompt", prompt); f.append("width", size[0]); f.append("height", size[1]); f.append("seed", seed); f.append("engine", "auto"); f.append("kind", kind); refs.forEach((r, i) => f.append(`ref_${i}`, r, `r${i}.jpg`));
  const r = await fetch("/api/shoot/image", { method: "POST", body: f, signal }); if (!r.ok) throw new Error(r.status === 429 ? "Your free credits are used up for now. They refill every 5 hours." : "The photo studio is busy. Try again in a minute."); return r.blob();
}
async function check(ref, img) { try { const b = await createImageBitmap(img), f = new FormData(); f.append("reference", ref, "a.jpg"); f.append("generated", await jpeg(b, b.width, b.height, 768, 0.85), "b.jpg"); f.append("profile", "{}"); const r = await fetch("/api/shoot/qa", { method: "POST", body: f, signal: AbortSignal.timeout(25000) }), j = await r.json(); return j.qa; } catch { return null; } }

export const freshStore = () => ({ product: null, person: null, tag: 0, photos: {}, small: {}, voices: {}, films: {} });
// on(event) reports progress. Returns the takes; one that cannot be filmed has mp4: null.
export async function makeVideo(brief, store, { ratio, on, signal }) {
  const size = RATIO[ratio] || RATIO["9:16"], P = store, stop = () => { if (signal?.aborted) throw new Error("Stopped."); }, who = JSON.stringify([brief.presenter, brief.place, brief.product, store.tag, size]);
  const S = brief.scenes.map((s, i) => { const pk = hash(who + s.shot + s.look), vk = hash(brief.lang + brief.presenter.gender + brief.presenter.who + s.say); return { ...s, i, pk, vk }; });
  // voice: one request for all new lines keeps the free quota small
  on({ k: "voice" }); const need = S.filter((s) => !P.voices[s.vk]);
  if (need.length) { const list = VOICES[brief.presenter.gender] || VOICES.F, r = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: need.map((s) => s.say), lang: brief.lang, voice: list[hash(brief.presenter.who) % list.length], tone: "friendly" }), signal }); if (!r.ok) throw new Error(r.status === 429 ? "The free voice limit is used up for today. Try again tomorrow, or upload a video with your own voice." : "The voice could not be recorded. Try again in a minute."); const { parts } = splitLines(await decodeToMono(await r.arrayBuffer()), need.map((s) => s.say)); need.forEach((s, i) => { P.voices[s.vk] = parts[i]; }); } stop();
  // takes: the presenter says as much as possible in one shot, the way a real phone ad is filmed, and the
  // product close-up is laid over it. One filming job per take keeps the visitor inside the free limit.
  const GAP = Math.round(0.22 * SR), takes = []; for (const s of S) { const v = P.voices[s.vk], t = takes.at(-1); if (t && (t.len + v.length) / SR <= TAKE) { t.L.push({ s, at: t.len }); t.len += v.length + GAP; } else takes.push({ L: [{ s, at: 0 }], len: v.length + GAP }); }
  // photos: the first one casts the presenter, the rest copy that person
  on({ k: "cast" }); const lead = S.find((s) => s.shot === "talk") || S[0]; for (const t of takes) t.face = t.L.find((l) => l.s.shot === "talk")?.s || lead;
  const shots = [...new Set([lead, ...takes.map((t) => t.face), ...S.filter((s) => s.shot === "product")])]; on({ k: "shots", n: shots.length });
  const shoot = async (s) => {
    if (!P.photos[s.pk]) {
      const base = s !== lead && s.shot === "talk" ? P.small[lead.pk] : null, person = s.shot === "talk" ? base || store.person : null, refs = [store.product, person].filter(Boolean);
      const ask = (fix = "") => photo({ prompt: (photoPrompt(brief, s, { product: !!store.product, person: !!person, same: !!base }) + fix).slice(0, 5900), size, refs, seed: (hash(who) % 9000) + s.i + (fix ? 77 : 0), kind: refs.length ? "shot" : "cast", signal });
      let img = await ask(); stop(); if (store.product) { const q = await check(store.product, img); if (q?.verdict === "fail") { on({ k: "again", i: s.i }); const b = await ask(` Fix this: ${q.fix || q.defects.join(", ")}.`).catch(() => null); if (b) img = b; } }
      P.photos[s.pk] = await cover(img, size); const bm = await createImageBitmap(P.photos[s.pk]); P.small[s.pk] = await jpeg(bm, bm.width, bm.height, 512);
    }
    on({ k: "photo", i: shots.indexOf(s), url: URL.createObjectURL(P.photos[s.pk]) });
  };
  await shoot(lead); stop(); on({ k: "photos" }); await Promise.all(shots.filter((s) => s !== lead).map(shoot)); stop();
  on({ k: "film", done: 0, of: takes.length }); let n = 0;
  return Promise.all(takes.map(async (t, i) => {
    const voice = new Float32Array(t.len); for (const l of t.L) voice.set(P.voices[l.s.vk], l.at); const f = t.face, fk = hash(`${f.pk}|${t.L.map((l) => l.s.vk + l.s.shot)}|${f.move}`);
    P.films[fk] ||= await film({ image: P.photos[f.pk], audio: wav(voice), prompt: filmPrompt(brief, f), ratio: ratio === "16:9" || ratio === "1:1" ? ratio : "9:16", sec: t.len / SR, signal }); stop(); on({ k: "film", i, done: ++n, of: takes.length, ok: !!P.films[fk] });
    return { i, fk, voice, mp4: P.films[fk], photo: P.photos[f.pk], say: t.L.map((l) => l.s.say).join(" "), lines: t.L.map((l) => ({ i: l.s.i, at: l.at / SR })), over: t.L.filter((l) => l.s.shot === "product" && l.s !== f).map((l) => ({ pk: l.s.pk, photo: P.photos[l.s.pk], s: l.at / SR, d: P.voices[l.s.vk].length / SR })) };
  }));
}
