"use client";
import { useRef, useState } from "react";
import { VOICES } from "@/lib/shared/voices";
import { FEED } from "@/components/home/Phone";
import { px, U } from "@/components/home/media";

// Builds the remover's guide video in this browser (real footage + real remover + Gemini voice).
// Download the MP4 and it can be shipped as /public/promo/remover-guide.mp4 for the landing page.
function loadClip(src) {
  return new Promise((ok, no) => {
    const v = document.createElement("video"); v.crossOrigin = "anonymous"; v.muted = true; v.playsInline = true; v.preload = "auto";
    v.onloadeddata = () => { try { const c = document.createElement("canvas"); c.width = c.height = 4; const g = c.getContext("2d"); g.drawImage(v, 0, 0, 4, 4); g.getImageData(0, 0, 1, 1); ok(v); } catch { no(new Error("cors")); } };
    v.onerror = () => no(new Error("load")); v.src = src;
  });
}
// still photo with a slow push-in, used if a video host does not allow canvas access
async function stillClip(src) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const c = document.createElement("canvas"); c.width = 540; c.height = 960; const g = c.getContext("2d");
  let t = 0;
  const draw = () => { const z = 1 + 0.08 * (t / 12), iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(540 / iw, 960 / ih) * z; g.drawImage(img, (540 - iw * s) / 2, (960 - ih * s) / 2, iw * s, ih * s); };
  Object.defineProperties(c, { videoWidth: { value: 540 }, videoHeight: { value: 960 }, duration: { value: 12 },
    currentTime: { get: () => t, set: (v) => { t = v; draw(); setTimeout(() => c.dispatchEvent(new Event("seeked")), 0); } } });
  draw(); return c;
}

export default function GuideMaker() {
  const [voice, setVoice] = useState("Achird"), [busy, setBusy] = useState(""), [prog, setProg] = useState(0), [out, setOut] = useState(null), [err, setErr] = useState(""), [notes, setNotes] = useState([]);
  const abort = useRef(null);
  async function make() {
    setErr(""); setOut(null); setNotes([]); abort.current = new AbortController();
    const t0 = performance.now();
    try {
      const { SCRIPT, renderGuide } = await import("@/lib/cleanup/guide");
      setBusy("Recording the voiceover");
      const r = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: SCRIPT.map((s) => s.line), voice, tone: "friendly" }) });
      if (!r.ok) throw new Error(`Voice failed: ${(await r.json().catch(() => ({}))).error || r.status}`);
      const vm = r.headers.get("X-Voice-Model") || "gemini";
      const ac = new AudioContext(); const buffer = await ac.decodeAudioData(await r.arrayBuffer()); ac.close();
      setBusy("Loading real footage");
      const picks = [[FEED[1].m, U.perfHand], [FEED[10].m, U.holdBottle]], clips = [], used = [];
      for (const [vid, still] of picks) {
        try { clips.push(await loadClip(vid)); used.push("Pexels video"); }
        catch { clips.push(await stillClip(px(still, 1080))); used.push("Unsplash photo (video host blocked canvas access)"); }
      }
      setNotes([`Voice: ${vm}`, ...used.map((u, i) => `Clip ${i + 1}: ${u}`)]);
      setBusy("Rendering"); setProg(0);
      const res = await renderGuide({ clips, voice: { buffer }, onProgress: setProg, signal: abort.current.signal });
      setOut({ url: URL.createObjectURL(res.blob), s: res.seconds, ms: performance.now() - t0, size: res.blob.size });
    } catch (e) { setErr(e.message || String(e)); }
    setBusy("");
  }
  return (
    <main className="cu" data-testid="guide-maker">
      <header className="cu-head"><span className="cu-kicker">Guide video</span><h1>Make the watermark remover guide.</h1>
        <p>Real ad footage, the real remover, an AI voice and word-by-word captions, rendered here as an MP4.</p></header>
      <div className="cu-side" style={{ maxWidth: 640 }}>
        <label className="cu-tools" style={{ gridTemplateColumns: "auto 1fr" }}><span>Voice</span>
          <select value={voice} onChange={(e) => setVoice(e.target.value)} data-testid="gm-voice">{VOICES.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.style} · {v.gender}</option>)}</select></label>
        <button type="button" className="cu-go" onClick={make} disabled={!!busy} data-testid="gm-make">{busy ? `${busy}… ${busy === "Rendering" ? Math.round(prog * 100) + "%" : ""}` : "Make the video"}</button>
        {busy && <button type="button" className="cu-stop" onClick={() => abort.current?.abort()}>Stop</button>}
        {notes.map((n) => <p className="cu-hint" key={n}>{n}</p>)}
        {err && <p className="cu-err" role="alert">{err}</p>}
        {out && <>
          <video src={out.url} controls playsInline style={{ width: "100%", borderRadius: 14 }} data-testid="gm-video" />
          <p className="cu-hint" data-testid="gm-done">{out.s.toFixed(1)} s · {(out.size / 1e6).toFixed(1)} MB · made in {(out.ms / 1000).toFixed(0)} s</p>
          <a className="cu-go" href={out.url} download="remover-guide.mp4" data-testid="gm-download">Download MP4</a>
        </>}
      </div>
    </main>
  );
}
