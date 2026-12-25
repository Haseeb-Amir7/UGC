// Original backing tracks, synthesised in the browser on the template's own beat grid, plus beat
// detection for a track the visitor uploads. No licensed music, nothing to clear.
import { SR } from "@/lib/engine/audio";

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const CH = { bhangra: [[50, 53, 57, 60], [50, 53, 57, 60], [48, 52, 55, 60], [46, 50, 53, 58]], desi: [[50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60], [45, 49, 52, 57]], qawwali: [[48, 52, 55, 60], [48, 52, 55, 60], [46, 50, 53, 58], [53, 57, 60, 65]], desitrap: [[45, 52, 57, 60], [46, 53, 58, 61], [45, 52, 57, 60], [43, 50, 55, 58]], house: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66]], funk: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [57, 60, 64, 67]], lofi: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], soft: [[48, 55, 59, 64], [45, 52, 55, 60], [53, 57, 60, 64], [55, 59, 62, 67]], trap: [[45, 52, 57, 60], [45, 52, 57, 60], [41, 48, 53, 56], [40, 47, 52, 56]], cinema: [[45, 52, 57], [41, 48, 53], [48, 55, 60], [43, 50, 55]] };

export async function renderTrack(style, bpm, dur) {
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR), B = 60 / bpm, beats = Math.ceil(dur / B), chords = CH[style] || CH.house;
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.14;
  const master = ctx.createGain(); master.gain.setValueAtTime(0.85, 0); master.gain.setValueAtTime(0.85, Math.max(0, dur - 0.9)); master.gain.linearRampToValueAtTime(0, dur); out.connect(master).connect(ctx.destination);
  const nb = ctx.createBuffer(1, SR, SR), nd = nb.getChannelData(0); let r = 7; for (let i = 0; i < SR; i++) { r = (r * 16807) % 2147483647; nd[i] = (r / 2147483647) * 2 - 1; }
  // short room so nothing sounds dry
  const ir = ctx.createBuffer(2, SR * 1.4, SR); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = nd[(i * (c + 1) * 7 + c * 991) % SR] * Math.exp(-i / (SR * 0.28)); }
  const verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.22; verb.connect(vg).connect(out);
  const duck = ctx.createGain(); duck.connect(out); duck.connect(verb);
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const ok = (t) => t >= 0 && t < dur - 0.02;
  const kick = (t, v = 0.95, low = 46) => { if (!ok(t)) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(low, t + 0.09); env(g, t, 0.002, v, 0.3); o.connect(g).connect(out); o.start(t); o.stop(t + 0.35); duck.gain.setValueAtTime(0.35, t); duck.gain.linearRampToValueAtTime(1, t + B * 0.6); };
  const noise = (t, v, d, type, f, q = 0.8, wet = false) => { if (!ok(t)) return; const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, 0.001, v, d); s.connect(fl).connect(g).connect(out); if (wet) g.connect(verb); s.start(t, (t * 3.1) % 0.5); s.stop(t + d + 0.05); };
  const clap = (t, v = 0.5) => { [0, 0.011, 0.023].forEach((o) => noise(t + o, v * 0.6, 0.05, "bandpass", 1500, 0.9)); noise(t + 0.03, v, 0.16, "bandpass", 1700, 0.7, true); };
  const hat = (t, v = 0.16, d = 0.04) => noise(t, v, d, "highpass", 8200);
  const note = (t, m, d, { type = "sawtooth", v = 0.1, cut = 1200, cut2 = 300, a = 0.005, det = 0, dest = duck } = {}) => { if (!ok(t)) return; const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det; fl.type = "lowpass"; fl.Q.value = 1.2; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(cut2, t + d); env(g, t, a, v, d); o.connect(fl).connect(g).connect(dest); o.start(t); o.stop(t + a + d + 0.03); };
  const riser = (t, d, v = 0.2) => { if (t < 0) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; s.loop = true; f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); s.connect(f).connect(g).connect(out); s.start(t); s.stop(Math.min(dur, t + d)); };
  const boom = (t, v = 0.8) => { if (!ok(t)) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.1); env(g, t, 0.006, v, 1.5); o.connect(g).connect(out); g.connect(verb); o.start(t); o.stop(t + 1.7); };

  // hand drums and strings of the region, drawn the same way as everything else here
  const dha = (t, v = 0.8, f = 92) => { if (!ok(t)) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o.frequency.linearRampToValueAtTime(f * 0.86, t + 0.34); env(g, t, 0.002, v, 0.36); o.connect(g).connect(out); o.start(t); o.stop(t + 0.42); noise(t, v * 0.16, 0.03, "lowpass", 900); };
  const tin = (t, v = 0.4, f = 392) => { if (!ok(t)) return; for (const [k, a, d] of [[1, 1, 0.16], [2.01, 0.5, 0.1], [3.03, 0.25, 0.06]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; env(g, t, 0.001, v * a * 0.5, d); o.connect(g).connect(out); g.connect(verb); o.start(t); o.stop(t + d + 0.05); } noise(t, v * 0.5, 0.022, "bandpass", 3300, 0.8); };
  const stick = (t, v = 0.4) => { noise(t, v, 0.035, "bandpass", 2600, 1.1, true); noise(t, v * 0.7, 0.05, "bandpass", 900, 1.4); };
  const pluck = (t, m, v = 0.12, d = 0.9) => { note(t, m, d, { type: "sawtooth", v, cut: 5200, cut2: 500, a: 0.002, det: 3 }); note(t + 0.004, m + 12, d * 0.4, { type: "square", v: v * 0.22, cut: 6000, cut2: 1500, a: 0.001 }); };
  const flute = (t, m, d, v = 0.07) => { if (!ok(t)) return; const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(mtof(m - 1), t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.09); l.frequency.value = 5.2; lg.gain.value = mtof(m) * 0.008; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.08); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); g.connect(verb); o.start(t); l.start(t); o.stop(t + d + 0.02); l.stop(t + d + 0.02); };
  const RAGA = [0, 2, 3, 5, 7, 8, 10, 12];

  for (let b = 0; b < beats; b++) {
    const t = b * B, c = chords[Math.floor(b / 4) % 4], q = b % 4, up = b >= 4;
    if (style === "house") {
      if (up || b % 2 === 0) kick(t); if (up && q % 2) clap(t); if (up) { hat(t + B / 2, 0.24, 0.07); hat(t + B / 4, 0.08); hat(t + B * 0.75, 0.1); }
      if (up) [0.5, 0.75].forEach((o) => note(t + o * B, c[0] - 12, B * 0.24, { v: 0.32, cut: 700, cut2: 120, type: "square" }));
      if (q === 0 || q === 1 || q === 3) c.forEach((m, i) => note(t + (q === 1 ? B / 2 : q === 3 ? B * 0.25 : 0), m + 12, up ? 0.26 : 0.6, { v: 0.075, cut: up ? 3200 : 1400, det: i % 2 ? 9 : -9 })); if (b === 2) riser(t, 2 * B, 0.14);
    } else if (style === "funk") {
      kick(t, q % 2 ? 0 : 0.95); if (q === 1) kick(t + B * 0.5, 0.7); if (q % 2) clap(t, 0.55); for (let k = 0; k < 4; k++) hat(t + (k * B) / 4 + (k % 2 ? B * 0.03 : 0), k === 2 ? 0.2 : 0.09);
      [[0, 0], [0.5, 12], [0.78, 7]].forEach(([o, s], i) => (q !== 2 || i !== 1) && note(t + o * B, c[0] - 12 + s, B * 0.2, { v: 0.34, cut: 1100, cut2: 160 })); if (q === 1 || q === 3) [0, 0.27, 0.52].forEach((o) => c.slice(1).forEach((m) => note(t + o * B, m + 12, 0.075, { v: 0.06, cut: 3600, cut2: 1500 })));
    } else if (style === "trap") {
      if (q === 0) { kick(t, 0.95, 42); note(t, c[0] - 12, B * 1.7, { type: "sine", v: 0.62, cut: 900, cut2: 400, dest: out }); } if (q === 1) kick(t + B * 0.5, 0.75, 42); if (q === 3 && b % 8 === 7) kick(t + B * 0.75, 0.7); if (q === 2) clap(t, 0.75);
      const roll = b % 8 === 3 ? 6 : b % 8 === 7 ? 8 : 2; for (let k = 0; k < roll; k++) hat(t + (k * B) / roll, 0.17 * (roll > 2 ? 0.5 + (0.5 * k) / roll : 1), 0.03);
      const mel = [12, 19, 15, 12, 24, 19, 15, 22]; note(t, c[0] + mel[b % 8] + 12, 0.5, { type: "triangle", v: 0.13, cut: 4200, cut2: 900 }); if (b === 25) riser(t, 3 * B, 0.3); if (b === 28) { boom(t, 1); noise(t, 0.4, 1.2, "highpass", 5000, 0.5, true); }
    } else if (style === "lofi") {
      if (q === 0) kick(t, 0.7, 50); if (q === 2 && b % 8 !== 6) kick(t + B * 0.52, 0.5, 50); if (q === 1 || q === 3) noise(t + 0.012, 0.3, 0.13, "bandpass", 1900, 0.6, true); hat(t + 0.01, 0.07); hat(t + B * 0.56, 0.05);
      if (q === 0) c.forEach((m, i) => { note(t + i * 0.022, m + 12, B * 3.4, { type: "sine", v: 0.12, cut: 1600, cut2: 700, a: 0.02 }); note(t + i * 0.022, m + 24, B * 1.2, { type: "triangle", v: 0.025, cut: 2600, cut2: 700 }); }); if (q % 2 === 0) note(t, c[0] - 12, B * 1.3, { type: "sine", v: 0.34, cut: 400, cut2: 200 }); if (q === 3) note(t + B / 2, c[(b >> 2) % 4] + 24, 0.7, { type: "sine", v: 0.06, cut: 2400, cut2: 800 });
    } else if (style === "cinema") {
      if (q === 0) { boom(t, 0.75); c.forEach((m, i) => [-7, 7].forEach((d) => note(t, m, B * 4.2, { v: 0.045, cut: 500 + Math.min(1800, b * 60), cut2: 300, a: B, det: d + i * 2 }))); } noise(t, 0.12, 0.03, "bandpass", 3600, 4, true); noise(t + B / 2, 0.06, 0.02, "bandpass", 5200, 4, true); if (b >= 8) note(t + (b % 2 ? B / 2 : 0), c[b % 3] + 24, 0.8, { type: "sine", v: 0.09, cut: 3000, cut2: 900 });
      if (Math.abs(t - (dur - 5.6)) < B / 2) riser(t, 1.6, 0.35); if (Math.abs(t - (dur - 3.4)) < B / 2) boom(t, 1);
    } else if (style === "bhangra") { // chaal: swung eighths, bass on the off side of the beat
      const sw = B * 0.64; dha(t, q % 2 ? 0.55 : 0.95, 84); stick(t, 0.42); stick(t + sw, 0.3); if (q === 1 || q === 3) dha(t + sw, 0.8, 98); if (q === 3) { stick(t + B * 0.33, 0.24); stick(t + B * 0.82, 0.3); } if (up) { kick(t, 0.7, 48); if (q % 2) clap(t, 0.4); } if (b % 8 === 7) [0, 0.25, 0.5, 0.75].forEach((o, i) => stick(t + o * B, 0.26 + i * 0.07));
      const tu = [0, 0, 7, 5, 3, 5, 3, 2, 0, 0, 7, 10, 7, 5, 3, 2]; if (up) { pluck(t, 62 + tu[b % 16], 0.15, 0.4); pluck(t + sw, 62 + tu[(b + 1) % 16], 0.1, 0.3); } if (q === 0) note(t, c[0] - 12, B * 3.4, { type: "sine", v: 0.3, cut: 500, cut2: 200 }); if (b === 2) riser(t, 2 * B, 0.12);
    } else if (style === "desi") { // keherwa on tabla, strings and a flute
      const e = B / 2; if (q === 0) dha(t, 0.7, 78); if (q === 0) tin(t, 0.34); tin(t + e, q === 0 ? 0.16 : 0.26); if (q === 1) tin(t, 0.3); if (q === 2) { tin(t, 0.18); dha(t + e, 0.45, 86); } if (q === 3) { dha(t, 0.4, 92); tin(t + e, 0.32); }
      if (q === 0) c.slice(0, 3).forEach((m, i) => [-6, 6].forEach((d) => note(t, m + 12, B * 4.2, { v: 0.026, cut: 1300, cut2: 700, a: B * 0.7, det: d + i }))); pluck(t, c[[0, 2, 1, 3][q]] + 12, 0.075, 1.1); pluck(t + e, c[[2, 3, 2, 1][q]] + 12, 0.045, 0.8); if (up && b % 8 === 0) { const L = [[7, 1.5], [5, 0.5], [3, 1], [2, 1], [3, 2.6]]; let z = 0; for (const [n, l] of L) { flute(t + z * B, 74 + RAGA[(RAGA.indexOf(n) + (b % 16 ? 1 : 0)) % 8], l * B * 0.95); z += l; } }
    } else if (style === "qawwali") { // claps, tabla and a reed drone
      const e = B / 2; clap(t, q % 2 ? 0.5 : 0.36); dha(t, q === 0 ? 0.8 : 0.4, 80); tin(t + e, 0.3); if (q === 1 || q === 3) tin(t + B * 0.75, 0.22); if (q === 3) dha(t + e, 0.55, 94);
      if (q === 0) c.forEach((m, i) => note(t, m + 12, B * 4, { type: "square", v: 0.022, cut: 1700, cut2: 1300, a: 0.12, det: i * 3 })); const mel = [7, 8, 7, 5, 4, 5, 4, 2, 0, 2, 4, 5, 4, 2, 0, 0]; if (up) note(t, 60 + mel[b % 16], B * 0.9, { type: "square", v: 0.055, cut: 2600, cut2: 1500, a: 0.03 });
    } else if (style === "desitrap") {
      if (q === 0) { kick(t, 0.95, 42); note(t, c[0] - 12, B * 1.8, { type: "sine", v: 0.62, cut: 900, cut2: 400, dest: out }); } if (q === 1) kick(t + B * 0.5, 0.72, 42); if (q === 2) clap(t, 0.72); const roll = b % 8 === 7 ? 6 : 2; for (let k = 0; k < roll; k++) hat(t + (k * B) / roll, 0.14, 0.03); if (up && b % 4 === 3) { tin(t, 0.34, 440); tin(t + B * 0.5, 0.26, 440); tin(t + B * 0.75, 0.3, 494); }
      const mel = [12, 13, 16, 13, 12, 10, 8, 7]; pluck(t, c[0] + mel[b % 8] + 12, 0.12, 0.9); if (b % 8 === 0) boom(t, 0.4); if (b === 2) riser(t, 2 * B, 0.16);
    } else { // soft bed under speech
      if (q === 0) c.forEach((m) => [-5, 5].forEach((d) => note(t, m, B * 4.1, { v: 0.035, cut: 900, cut2: 500, a: B * 0.8, det: d }))); if (q % 2 === 0) kick(t, 0.35, 52); hat(t + B / 2, 0.045); note(t, c[(b * 3) % c.length] + 12, 0.6, { type: "sine", v: 0.07, cut: 2400, cut2: 900 });
    }
  }
  const buf = await ctx.startRendering(); let pk = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i += 3) pk = Math.max(pk, Math.abs(d[i])); }
  const k = pk ? 0.86 / pk : 1; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; } return buf;
}

// tempo and first beat of an uploaded song: low-band onsets, autocorrelated
export function findBeat(x) {
  const hop = 480, n = Math.min(Math.floor(x.length / hop), 6000); if (n < 300) return { bpm: 120, offset: 0 };
  const on = new Float32Array(n); let lp = 0, prev = 0; for (let i = 0; i < n; i++) { let e = 0; for (let j = 0; j < hop; j += 2) { lp += 0.045 * (x[i * hop + j] - lp); e += lp * lp; } e = Math.log1p(e * 40); on[i] = Math.max(0, e - prev); prev = e; }
  const rate = SR / hop; let best = [0, 120, 0];
  const score = (bpm, ph) => { const p = (60 / bpm) * rate; let s = 0, c = 0; for (let k = ph; k < n - 1; k += p) { const i = Math.round(k); s += Math.max(on[i], on[i + 1] || 0, on[i - 1] || 0); c++; } return s / c; };
  for (let bpm = 76; bpm <= 160; bpm += 0.5) { const p = (60 / bpm) * rate; for (let ph = 0; ph < p; ph += 2) { const s = score(bpm, ph) * (1 - 0.12 * Math.abs(Math.log2(bpm / 118))); if (s > best[0]) best = [s, bpm, ph]; } }
  let fine = best; for (let bpm = best[1] - 0.6; bpm <= best[1] + 0.6; bpm += 0.05) for (let ph = Math.max(0, best[2] - 3); ph <= best[2] + 3; ph += 0.5) { const s = score(bpm, ph); if (s > fine[0] || fine === best) fine = [s, bpm, ph]; }
  let sum = 0; for (let i = 0; i < n; i++) sum += on[i]; return { bpm: Math.round(fine[1] * 20) / 20, offset: fine[2] / rate, sure: score(fine[1], fine[2]) / Math.max(1e-6, sum / n) };
}
