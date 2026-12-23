// Reads the visitor's own file frame after frame (mediabunny, MPL-2.0). The export used to seek a
// <video> for every single frame, which is slow and can land one frame off; this decodes in order.
const long = (w, h) => Math.min(1, 1920 / Math.max(w, h));
export async function openReader(m) {
  if (!m.file || m.kind !== "video" || typeof VideoDecoder === "undefined") return null;
  let input; try {
    const M = await import("mediabunny"); input = new M.Input({ source: new M.BlobSource(m.file), formats: M.ALL_FORMATS }); const tr = await input.getPrimaryVideoTrack(); if (!tr || !(await tr.canDecode())) { input.dispose(); return null; }
    const st = await tr.computePacketStats(120).catch(() => null), sink = new M.VideoSampleSink(tr), k = long(m.w, m.h), c = document.createElement("canvas"); c.width = Math.round(m.w * k); c.height = Math.round(m.h * k); const g = c.getContext("2d", { alpha: false });
    let it = null, cur = null, next = null, at = -1; const pull = async () => { const r = await it.next(); return r.done ? null : r.value; }, drop = async () => { cur?.close(); next?.close(); cur = next = null; await it?.return?.(); it = null; };
    return { el: c, fps: st?.averagePacketRate || 30, close: async () => { await drop().catch(() => {}); input.dispose(); }, async frame(t) {
      if (!it || t < at - 0.002 || t > at + 4) { await drop(); it = sink.samples(Math.max(0, t)); next = await pull(); } at = t; let fresh = false;
      while (next && (!cur || next.timestamp <= t + 0.002)) { cur?.close(); cur = next; next = await pull(); fresh = true; } if (fresh) cur.draw(g, 0, 0, c.width, c.height);
      if (!cur) throw new Error("no frame"); } };
  } catch { input?.dispose?.(); return null; }
}
// sound of files the browser's own decoder refuses
export async function readAudio(file, SR) {
  const M = await import("mediabunny"), input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }); try { const tr = await input.getPrimaryAudioTrack(); if (!tr || !(await tr.canDecode())) return null; const D = await tr.computeDuration(), ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(D * SR)), SR); for await (const { buffer, timestamp } of new M.AudioBufferSink(tr).buffers()) { const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(ctx.destination); s.start(Math.max(0, timestamp)); } return await ctx.startRendering(); } finally { input.dispose(); }
}
export async function hasAudio(file) { try { const M = await import("mediabunny"), input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }), t = await input.getPrimaryAudioTrack(); input.dispose(); return !!t; } catch { return false; } }
