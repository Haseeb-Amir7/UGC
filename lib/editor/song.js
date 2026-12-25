// The song: where its strongest part starts, its beat, and which beats are the loud ones.
import { SR } from "@/lib/engine/audio";
import { findBeat } from "@/lib/templates/sound";

export function monoOf(buf) { const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, x = new Float32Array(a.length); for (let i = 0; i < x.length; i++) x[i] = (a[i] + b[i]) / 2; return x; }
const HOP = 0.25;
export function power(x, rate = SR) { const h = Math.round(HOP * rate), n = Math.max(1, Math.floor(x.length / h)), o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = i * h; j < (i + 1) * h; j += 7) { s += x[j] * x[j]; c++; } o[i] = Math.sqrt(s / Math.max(1, c)); } const top = Math.max(1e-6, [...o].sort((a, b) => b - a)[Math.floor(n * 0.03)]); return o.map((v) => Math.min(1, v / top)); }
// the loudest stretch that starts with a lift: usually the chorus or the drop
export function bestStart(pw, sec, dur) { const L = Math.round(sec / HOP), n = pw.length; if (dur <= sec + 2) return 0; const sum = new Float32Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + pw[i]; const avg = (a, b) => { a = Math.max(0, a); b = Math.min(n, b); return b > a ? (sum[b] - sum[a]) / (b - a) : 0; }; let best = [0, -9]; for (let i = 0; i + L <= n; i++) { const q = avg(i, i + L) + 0.55 * (avg(i, i + 16) - avg(i - 16, i)) - 0.12 * (i / n); if (q > best[1]) best = [i, q]; } return best[0] * HOP; }
// { bpm, from (seconds, on a beat), hot: loudness of every beat from there, 0..1 }
export function readSong(x, sec = 20, at = null, rate = SR) {
  const dur = x.length / rate, pw = power(x, rate), want = at ?? bestStart(pw, sec, dur), a = Math.max(0, Math.min(want - 2, dur - 24)), part = x.subarray(Math.floor(a * rate), Math.floor(Math.min(dur, a + 50) * rate)), g = findBeat(part), B = 60 / g.bpm, grid = a + g.offset;
  let from = grid + Math.round((want - grid) / B) * B; while (from < 0) from += B; if (at == null) { let q = -1, k0 = 0; const low = (t) => { let lp = 0, s = 0; for (let i = Math.floor(t * rate), e = i + Math.floor(0.12 * rate); i < e && i < x.length; i += 4) { lp += 0.09 * (x[i] - lp); s += lp * lp; } return s; }; for (let k = 0; k < 4; k++) { let s = 0; for (let b = 0; b < 6; b++) s += low(from + (k + b * 4) * B); if (s > q * 1.08) { q = s; k0 = k; } } from += k0 * B; }
  const soft = pw.map((_, i) => { let v = 0, c = 0; for (let j = Math.max(0, i - 2); j < Math.min(pw.length, i + 3); j++) { v += pw[j]; c++; } return v / c; }), ref = Math.max(1e-6, [...soft].sort((p, q) => q - p)[Math.floor(soft.length * 0.1)]);
  const hot = []; for (let t = from; t < dur - B / 2 && hot.length < 400; t += B) hot.push(+Math.min(1, soft[Math.min(soft.length - 1, Math.floor((t + B / 2) / HOP))] / ref).toFixed(3)); return { bpm: g.bpm, from: +from.toFixed(3), hot, sure: g.sure };
}

// Free songs: Creative Commons music through Openverse, asked by the visitor's browser with no key.
// Only licences that allow use in a video, changes and business use, with or without a credit line.
const OK = ["by", "cc0", "pdm"];
export async function findSongs(q, signal) {
  const ask = async (src) => { const r = await fetch(`https://api.openverse.org/v1/audio/?${new URLSearchParams({ q, license: OK.join(","), source: src, page_size: "20" })}`, { credentials: "omit", signal }); if (r.status === 429) throw new Error("The free song library is busy. Try again in a minute."); if (!r.ok) throw new Error("The free song library did not answer."); return (await r.json()).results || []; };
  let L = await ask("jamendo"); if (L.length < 5) L = [...L, ...(await ask("wikimedia_audio").catch(() => []))].filter((x) => x.source === "jamendo" || x.category === "music" || x.genres?.length);
  return L.filter((x) => OK.includes(x.license) && x.duration > 25000 && x.duration < 720000 && /^https:/.test(x.url)).slice(0, 12).map((x) => ({ id: x.id, title: String(x.title || "Untitled").slice(0, 70), by: String(x.creator || "Unknown").slice(0, 50), dur: x.duration / 1000, url: x.url, page: x.foreign_landing_url, license: x.license === "by" ? `CC BY ${x.license_version || ""}`.trim() : "No credit needed", credit: x.license === "by" ? `Music: "${x.title}" by ${x.creator}, CC BY ${x.license_version || ""} (${x.foreign_landing_url})` : "" }));
}
export async function getSong(s, signal) { const r = await fetch(s.url, { credentials: "omit", signal }); if (!r.ok) throw new Error("That song could not be downloaded. Try another one."); const b = await r.blob(); return new File([b], `${s.title}.mp3`, { type: b.type.startsWith("audio/") ? b.type : "audio/mpeg" }); }
