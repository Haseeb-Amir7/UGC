// Voice handling and the audio bed. Music and whooshes are synthesized here: no licensing question.
export const SR = 48000;

export async function decodeToMono(arrayBuffer) {
  const ctx = new OfflineAudioContext(1, SR, SR);
  const buf = await ctx.decodeAudioData(arrayBuffer.slice(0));
  if (buf.sampleRate === SR && buf.numberOfChannels === 1) return buf.getChannelData(0).slice();
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * SR), SR);
  const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0).slice();
}

function envelope(x, win = 0.02) {
  const n = Math.round(win * SR), out = [];
  for (let i = 0; i < x.length; i += n) { let s = 0; for (let j = i; j < Math.min(x.length, i + n); j++) s += x[j] * x[j]; out.push(Math.sqrt(s / n)); }
  return { env: out, n };
}

export function trim(x, thresh = 0.012) {
  let a = 0, b = x.length - 1;
  while (a < x.length && Math.abs(x[a]) < thresh) a++;
  while (b > a && Math.abs(x[b]) < thresh) b--;
  return x.slice(Math.max(0, a - 240), Math.min(x.length, b + 2400));
}

// Split one TTS take into n line segments at the n-1 longest pauses (fallback: proportional to text length).
export function splitLines(x, texts) {
  const n = texts.length;
  if (n === 1) return { parts: [trim(x)], method: "single" };
  const { env, n: hop } = envelope(x);
  const peak = Math.max(...env) || 1;
  const silent = env.map((v) => v < peak * 0.06);
  const runs = [];
  let s = -1;
  silent.forEach((v, i) => { if (v && s < 0) s = i; if ((!v || i === silent.length - 1) && s >= 0) { runs.push([s, i]); s = -1; } });
  const first = env.findIndex((v) => v >= peak * 0.06), last = env.length - 1 - [...env].reverse().findIndex((v) => v >= peak * 0.06);
  const inner = runs.filter(([a, b]) => a > first && b < last && b - a >= 5).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
  if (inner.length >= n - 1) {
    const cuts = inner.slice(0, n - 1).map(([a, b]) => Math.round(((a + b) / 2) * hop)).sort((p, q) => p - q);
    const bounds = [0, ...cuts, x.length];
    return { parts: bounds.slice(0, -1).map((b0, i) => trim(x.subarray(b0, bounds[i + 1]))), method: "pauses" };
  }
  const tx = trim(x), weights = texts.map((t) => Math.max(2, t.length)), tot = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  return { parts: weights.map((w) => { const a = Math.round((acc / tot) * tx.length); acc += w; return tx.slice(a, Math.round((acc / tot) * tx.length)); }), method: "proportional" };
}

export function resample(x, rate) {
  if (Math.abs(rate - 1) < 1e-3) return x;
  const n = Math.floor(x.length / rate), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * rate, k = Math.floor(p), f = p - k; out[i] = (x[k] || 0) * (1 - f) + (x[k + 1] || 0) * f; }
  return out;
}

function music(duration, seed, bpm = 104) {
  const n = Math.round(duration * SR), out = new Float32Array(n);
  const roots = [220, 174.61, 196, 246.94];
  for (let i = roots.length - 1; i > 0; i--) { const j = (seed * 7 + i * 13) % (i + 1); [roots[i], roots[j]] = [roots[j], roots[i]]; }
  const bar = (60 / bpm) * 4;
  for (let b = 0; b * bar < duration; b++) {
    const f0 = roots[b % roots.length], s = Math.round(b * bar * SR), e = Math.min(n, Math.round((b + 1) * bar * SR));
    for (let i = s; i < e; i++) {
      const t = (i - s) / SR, env = Math.min(1, t / 0.25) * Math.exp(-t * 0.35);
      out[i] += env * 0.18 * (0.5 * Math.sin(2 * Math.PI * f0 * t) + 0.35 * Math.sin(2 * Math.PI * f0 * 1.26 * t) + 0.35 * Math.sin(2 * Math.PI * f0 * 1.5 * t) + 0.15 * Math.sin(2 * Math.PI * f0 * 2 * t));
    }
  }
  const beat = 60 / bpm;
  let r = seed + 1;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let k = 0; k * beat < duration; k++) {
    const s = Math.round(k * beat * SR);
    for (let i = 0; i < 0.18 * SR && s + i < n; i++) { const t = i / SR; out[s + i] += Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 18) * 0.35; }
    const hs = s + Math.round((beat / 2) * SR);
    for (let i = 0; i < 0.05 * SR && hs + i < n; i++) out[hs + i] += rnd() * Math.exp(-(i / SR) * 90) * 0.05;
  }
  return out;
}

function whoosh(seed) {
  const L = Math.round(0.32 * SR), y = new Float32Array(L);
  let r = seed + 7, acc = 0;
  for (let i = 0; i < L; i++) {
    const noise = ((r = (r * 16807) % 2147483647) / 2147483647) * 2 - 1;
    acc += (0.02 + (0.38 * i) / L) * (noise - acc);
    y[i] = acc * Math.sin((Math.PI * i) / L) ** 2 * 0.5;
  }
  return y;
}

// voiceClips: [{ start, samples }]. Returns { left, right, voiceRms }
export function mix(duration, voiceClips, cutTimes, seed = 0, withMusic = true) {
  const n = Math.round(duration * SR);
  const voice = new Float32Array(n);
  for (const { start, samples } of voiceClips) { const s = Math.round(start * SR); for (let i = 0; i < samples.length && s + i < n; i++) voice[s + i] += samples[i]; }
  // voice loudness: normalize voiced peak to 0.9
  let vp = 0; for (let i = 0; i < n; i++) vp = Math.max(vp, Math.abs(voice[i]));
  if (vp > 0) for (let i = 0; i < n; i++) voice[i] *= 0.9 / vp;
  const out = new Float32Array(n);
  if (withMusic) {
    const bed = music(duration, seed), w = whoosh(seed);
    for (const c of cutTimes) { const s = Math.round((c - 0.16) * SR); for (let i = 0; i < w.length && s + i < n; i++) if (s + i >= 0) bed[s + i] += w[i] * 0.6; }
    const win = Math.round(0.08 * SR);
    let acc = 0, g = 0.3;
    const abs = new Float32Array(n);
    for (let i = 0; i < n; i++) abs[i] = Math.abs(voice[i]);
    for (let i = 0; i < n; i++) {
      acc += abs[i] - (i >= win ? abs[i - win] : 0);
      const active = Math.min(1, acc / win / 0.02);
      g += ((0.3 - 0.2 * active) - g) * (1 / win);
      bed[i] *= g;
    }
    const fade = Math.round(0.35 * SR);
    for (let i = 0; i < fade; i++) bed[n - fade + i] *= 1 - i / fade;
    for (let i = 0; i < n; i++) out[i] = voice[i] + bed[i];
  } else out.set(voice);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const k = peak ? 0.89 / peak : 1;
  let ss = 0; for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * k * 1.15) / Math.tanh(1.15); ss += voice[i] * voice[i]; }
  return { left: out, right: out, voiceRms: Math.sqrt(ss / n) };
}
