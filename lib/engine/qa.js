// Quality checks on the exported MP4, done by decoding the file again in the browser.
import { canvasOf } from "./image";

function loadVideo(url) {
  return new Promise((res, rej) => {
    const v = document.createElement("video");
    v.muted = true; v.preload = "auto"; v.playsInline = true; v.src = url;
    v.onloadeddata = () => res(v);
    v.onerror = () => rej(new Error(v.error?.message || "video failed to load"));
  });
}
const seek = (v, t) => new Promise((res) => { v.onseeked = () => res(); v.currentTime = t; });

export async function runQa(blob, { W, H, duration, fps, scenes, samples, sampleTimes, hasVoice, expectAudio = true, audioCodec }) {
  const checks = [];
  const add = (check, ok, detail) => checks.push({ check, ok: Boolean(ok), detail });
  const url = URL.createObjectURL(blob);
  let realDuration = 0;
  try {
    const v = await loadVideo(url);
    realDuration = v.duration;
    add("playable", true, "decoded by the browser");
    add("duration", Math.abs(v.duration - duration) <= 0.15, `${v.duration.toFixed(3)}s vs ${duration}s`);
    add("resolution", v.videoWidth === W && v.videoHeight === H, `${v.videoWidth}x${v.videoHeight}`);
    // every scene: decoded frame must match the frame we rendered (catches encode/mux corruption,
    // missing scenes and a product that did not make it into the file)
    const diffs = [];
    for (let i = 0; i < sampleTimes.length; i++) {
      const f = Math.round(sampleTimes[i] * fps);
      await seek(v, (f + 0.5) / fps);
      const c = canvasOf(180, Math.round((180 * H) / W));
      const cx = c.getContext("2d", { willReadFrequently: true });
      cx.drawImage(v, 0, 0, c.width, c.height);
      const a = cx.getImageData(0, 0, c.width, c.height).data, b = samples[f];
      let s = 0, lum = 0;
      for (let k = 0; k < a.length; k += 4) { s += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); lum += a[k] + a[k + 1] + a[k + 2]; }
      diffs.push({ scene: i, purpose: scenes[i].purpose, mean_abs_diff: Math.round((s / (a.length * 0.75)) * 10) / 10, luma: Math.round(lum / (a.length * 0.75)) });
    }
    add("scenes_match_render", diffs.every((d) => d.mean_abs_diff < 14 && d.luma > 12), diffs);
  } catch (e) {
    add("playable", false, String(e.message || e));
  }
  if (!expectAudio) add("audio_present", true, "silent ad (no voice, music off): chosen by user");
  else if (audioCodec) {
    try {
      const ctx = new OfflineAudioContext(1, 48000, 48000);
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      const x = buf.getChannelData(0);
      let ss = 0; for (let i = 0; i < x.length; i++) ss += x[i] * x[i];
      const rms = Math.sqrt(ss / x.length);
      add("audio_present", rms > 0.01, `${audioCodec}, rms ${rms.toFixed(3)}, ${buf.duration.toFixed(2)}s`);
      if (hasVoice) {
        const r = scenes.map((s) => { const a = Math.floor((s.voiceStart + 0.05) * buf.sampleRate), b = Math.floor((s.voiceStart + Math.max(0.1, s.voiceDur - 0.05)) * buf.sampleRate);
          let q = 0; for (let i = a; i < b; i++) q += x[i] * x[i]; return Math.sqrt(q / Math.max(1, b - a)); });
        add("voice_in_each_scene", r.every((v) => v > 0.03), r.map((v) => v.toFixed(3)).join(", "));
      }
    } catch (e) {
      add("audio_present", false, `audio not decodable: ${e.message || e}`);
    }
  } else add("audio_present", false, "this browser cannot encode audio");
  URL.revokeObjectURL(url);
  return { passed: checks.every((c) => c.ok), checks, duration: realDuration };
}
