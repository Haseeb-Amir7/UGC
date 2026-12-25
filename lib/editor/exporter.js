// Edit to MP4, on the visitor's own device. Same drawing code as the preview, frame by frame.
import { pickCodecs, createEncoder } from "@/lib/engine/encode";
import { openReader } from "@/lib/templates/reader";
import { getCutter } from "@/lib/templates/media";
import { total } from "./doc";
import { drawFrame, needs, needsMask, makeStage } from "./draw";

const seek = (v, t) => new Promise((ok) => { if (Math.abs(v.currentTime - t) < 0.004 && v.readyState >= 2 && !v.seeking) return ok(); const z = setTimeout(done, 4000); function done() { clearTimeout(z); v.removeEventListener("seeked", done); ok(); } v.addEventListener("seeked", done); v.currentTime = t; });
export async function exportEdit({ doc, assets, W, H, fps = 30, audio, env, trackOf, onProgress, signal }) {
  const codecs = await pickCodecs(W, H, fps); if (!audio) codecs.audio = null; const enc = createEncoder({ W, H, fps, codecs }), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { alpha: false }); g.imageSmoothingQuality = "high";
  const R = makeStage(W, H), D = total(doc), n = Math.max(1, Math.round(D * fps)), rd = new Map(), at = new Map(); let cutter = null, noCut = false, mask = null;
  const pull = async (q) => { const m = assets.get(q.a); if (!m) return null; if (m.kind === "photo") return m; const k = q.key === "main" ? `v${q.a}` : q.key; if (!rd.has(k)) { rd.set(k, await openReader(m)); m.el.pause?.(); } const r = rd.get(k), t = q.key === "main" ? q.src : q.src % Math.max(0.1, m.dur - 0.05); if (r) { if (at.get(k) !== t) { await r.frame(t); at.set(k, t); } return { el: r.el, w: m.w, h: m.h }; } await seek(m.el, t); return m; };
  try {
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) throw new Error("Stopped."); const t = i / fps, F = new Map(); for (const q of needs(doc, t)) F.set(q.key, await pull(q)); const main = F.get("main"); mask = null;
      if (main && !noCut && needsMask(doc, t, trackOf)) { try { cutter ||= await getCutter(); mask = await cutter({ ...main, w: main.el.width || main.w, h: main.el.height || main.h }, "out"); } catch { noCut = true; } }
      drawFrame(R, g, doc, t, { get: (k) => F.get(k), mask, trackOf, env }); await enc.addFrame(c, i); if (i % 4 === 0) { onProgress?.(i / n); await new Promise((r) => setTimeout(r, 0)); }
    }
  } finally { for (const r of rd.values()) r?.close(); R.free(); }
  if (audio && codecs.audio) enc.addAudio(audio.getChannelData(0), audio.getChannelData(1)); onProgress?.(1); return { blob: await enc.finish(), W, H, D, noCut, noAudio: !!audio && !codecs.audio };
}
