// Speech to timed words. Groq Whisper (free key) when the server has it; otherwise the visitor
// pastes the script and it is spread over the parts of the clip where somebody is talking.
import { SR } from "@/lib/engine/audio";

export function mono(buf, start, D) { const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, s = Math.round(start * SR), n = Math.min(Math.round(D * SR), a.length - s), o = new Float32Array(Math.max(0, n)); for (let i = 0; i < n; i++) o[i] = (a[s + i] + b[s + i]) / 2; return o; }
export function energy(x, n = 200) { const k = Math.max(1, Math.floor(x.length / n)), o = []; let mx = 1e-6; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j += 4) { const v = x[i * k + j] || 0; s += v * v; } o.push(Math.sqrt((s * 4) / k)); mx = Math.max(mx, o[i]); } return o.map((v) => v / mx); }

function wav16(x) {
  const n = Math.floor(x.length / 3), b = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, "data"); b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (x[i * 3] + x[i * 3 + 1] + x[i * 3 + 2]) / 3)) * 32767, true); return new Blob([b], { type: "audio/wav" });
}
export async function transcribe(x, language = "") {
  const fd = new FormData(); if (language) fd.append("language", language); fd.append("audio", wav16(x), "voice.wav"); const r = await fetch("/api/transcribe", { method: "POST", body: fd }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || "Captions are not available right now."), { code: j.code }); return j.words;
}
export function spread(text, x, D) {
  const ws = text.split(/\s+/).filter(Boolean); if (!ws.length) return []; const N = Math.max(20, Math.round(D * 20)), e = x?.length ? energy(x, N) : Array(N).fill(1), on = e.map((v) => (v > 0.09 ? 1 : 0)), tot = on.reduce((a, b) => a + b, 0) || N, cum = []; let a = 0; on.forEach((v) => cum.push((a += tot === N && !v ? 1 : v)));
  const at = (q) => { const i = cum.findIndex((v) => v >= q * tot); return ((i < 0 ? N : i) / N) * D; }, wt = ws.map((w) => w.length + 2), sum = wt.reduce((p, q) => p + q, 0); let acc = 0; return ws.map((w, i) => { const s = at(acc / sum); acc += wt[i]; return { w, s, e: Math.max(s + 0.08, at(acc / sum) - 0.02) }; });
}
// keep the timing when only the spelling changed; otherwise re-spread between the same start and end
export function retext(words, text) {
  const ws = text.split(/\s+/).filter(Boolean); if (!words.length || !ws.length) return []; if (ws.length === words.length) return words.map((o, i) => ({ ...o, w: ws[i] }));
  const s = words[0].s, e = words.at(-1).e, sum = ws.reduce((a, w) => a + w.length + 2, 0); let t = s; return ws.map((w) => { const d = ((w.length + 2) / sum) * (e - s), o = { w, s: t, e: t + d * 0.94 }; t += d; return o; });
}
