"use client";
import { useEffect, useRef, useState } from "react";
import Segmented from "./Segmented";
import { LANGUAGES, DURATIONS, ASPECTS, PREFERENCES, ANGLES, STATUS_LABELS, STATUS_ORDER, VOICE_MODES } from "@/lib/ui/options";
import { VOICES, DEFAULT_VOICE, DEFAULT_TONE } from "@/lib/shared/voices";
import { ANGLE_LIST } from "@/lib/shared/angles";
import { FRAMES } from "@/lib/shared/frames";

const PREVIEW_TEXT = { en: "Hi! This is how I will sound in your ad.", ur: "السلام علیکم! آپ کے اشتہار میں میری آواز ایسی ہوگی۔", hi: "नमस्ते! आपके विज्ञापन में मेरी आवाज़ ऐसी होगी।" };
const TONE_OPTIONS = [{ value: "polite", label: "Polite & calm" }, { value: "friendly", label: "Friendly" }, { value: "confident", label: "Confident" }];

const fmt = (ms) => new Date(ms).toLocaleTimeString([], { hour12: false });
const mb = (b) => (b / 1048576).toFixed(1) + " MB";

function StatusChip({ status }) {
  const cls = status === "completed" ? "completed" : status === "failed" ? "failed" : "active";
  return <span className={`status ${cls}`}><span className="dot" />{STATUS_LABELS[status] || status}</span>;
}

export default function Studio() {
  const fileRef = useRef(null);
  const voiceRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [voiceFile, setVoiceFile] = useState(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [events, setEvents] = useState([]);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", cta: "", accessCode: "" });
  const [opts, setOpts] = useState({ lang: "en", duration: 10, aspect: "9:16", preference: "balanced", angle: "", voiceMode: "ai", voice: DEFAULT_VOICE, tone: DEFAULT_TONE, music: "on" });
  const [views, setViews] = useState({});            // angle -> { file, url, ai, model }
  const [viewBusy, setViewBusy] = useState({});      // angle -> true while generating
  const [viewMsg, setViewMsg] = useState("");
  const [preview, setPreview] = useState({ busy: false, msg: "" });
  const previewCache = useRef(new Map());
  const [frame, setFrame] = useState({ people: "both", placement: "auto", format: "9:16", count: 12, picked: FRAMES.map((f) => f.id) });
  const [frameImgs, setFrameImgs] = useState([]);   // { id, url, blob, scene, frame, model, mode, format, selected }
  const [resultFilter, setResultFilter] = useState("all");
  const [frameProgress, setFrameProgress] = useState("");
  const [frameBusy, setFrameBusy] = useState(false);
  const [frameMsg, setFrameMsg] = useState("");
  const [sceneBg, setSceneBg] = useState(null);       // { blob, url, name }
  const set = (k) => (v) => setOpts((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
    try { setForm((f) => ({ ...f, accessCode: localStorage.getItem("ugc-access") || "" })); } catch {}
    refresh();
  }, []);

  async function refresh() {
    try { const { listAds } = await import("@/lib/engine/store"); setHistory(await listAds()); } catch { setHistory([]); }
  }

  function setView(angle, v) {
    setViews((p) => { const n = { ...p }; if (v) n[angle] = v; else delete n[angle]; return n; });
  }

  function pickView(angle, list) {
    const f = [...list].find((x) => /^image\/(jpeg|png|webp)$/.test(x.type));
    if (f) setView(angle, { file: f, url: URL.createObjectURL(f), ai: false });
  }

  async function aiViews(angles) {
    if (!files.length) return setViewMsg("Add the front photo first.");
    setViewMsg("");
    const { generateView } = await import("@/lib/engine/views");
    for (const a of angles) {
      setViewBusy((b) => ({ ...b, [a]: true }));
      try {
        const { blob, model } = await generateView(files[0].file, a, form.accessCode);
        const f = new File([blob], `${a}.png`, { type: "image/png" });
        setView(a, { file: f, url: URL.createObjectURL(f), ai: true, model });
      } catch (e) {
        setViewMsg(e.code === "quota" ? "Free AI image allowance for today is used up. Upload real photos instead, or try tomorrow." :
          e.code === "not_configured" ? "AI angles need CLOUDFLARE keys on the server. You can still upload real photos of each side." : `Could not generate ${a}: ${e.message}`);
        setViewBusy((b) => ({ ...b, [a]: false }));
        break;
      }
      setViewBusy((b) => ({ ...b, [a]: false }));
    }
  }

  const visibleFrames = FRAMES.filter((f) => frame.people === "both" || (frame.people === "model") === f.model);
  const togglePick = (id) => setFrame((x) => ({ ...x, picked: x.picked.includes(id) ? x.picked.filter((y) => y !== id) : [...x.picked, id] }));

  async function makeFrames() {
    setFrameMsg("");
    if (!files.length) return setFrameMsg("Add the product photo first (left panel).");
    if (!form.name.trim()) return setFrameMsg("Add the product name first.");
    const list = visibleFrames.filter((f) => frame.picked.includes(f.id));
    if (!list.length) return setFrameMsg("Select at least one frame.");
    setFrameBusy(true);
    const { generateFrameImage } = await import("@/lib/engine/frames");
    for (let i = 0; i < frame.count; i++) {
      const f = list[i % list.length];
      const mode = frame.placement === "auto" ? f.mode : frame.placement;
      setFrameProgress(`Creating ${i + 1} of ${frame.count}: ${f.name}`);
      try {
        const out = await generateFrameImage({ file: files[0].file, frameId: f.id, mode, format: frame.format, product: form.name.trim(),
          seed: Math.floor(Math.random() * 1e9), accessCode: form.accessCode });
        setFrameImgs((p) => [...p, { id: crypto.randomUUID(), url: URL.createObjectURL(out.image), blob: out.image, scene: out.scene, frame: f.name,
          model: f.model, mode: out.mode, format: frame.format, selected: true }]);
      } catch (e) {
        setFrameMsg((e.code === "quota" ? "Today's free AI image allowance is used up. The images made so far are kept below." :
          e.code === "not_configured" ? "Image frames need CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN on the server." : e.message));
        break;
      }
    }
    setFrameProgress(""); setFrameBusy(false);
  }

  const toggleImg = (id) => setFrameImgs((p) => p.map((x) => (x.id === id ? { ...x, selected: !x.selected } : x)));
  const shownImgs = frameImgs.filter((x) => resultFilter === "all" || (resultFilter === "model") === x.model);
  const selectedImgs = frameImgs.filter((x) => x.selected);

  function downloadSelected() {
    selectedImgs.forEach((im, i) => setTimeout(() => {
      const a = document.createElement("a"); a.href = im.url; a.download = `${form.name.trim().replace(/\W+/g, "_") || "ad"}_${i + 1}.png`; a.click();
    }, i * 350));
  }

  async function playPreview() {
    const key = `${opts.voice}|${opts.tone}|${opts.lang}`;
    try {
      let url = previewCache.current.get(key);
      if (!url) {
        setPreview({ busy: true, msg: "" });
        const r = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json", ...(form.accessCode ? { "x-access-code": form.accessCode } : {}) },
          body: JSON.stringify({ lines: [PREVIEW_TEXT[opts.lang]], lang: opts.lang, voice: opts.voice, tone: opts.tone }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.code === "quota" ? "Today's free voice limit is used up." : j.code === "not_configured" ? "AI voice is not configured on this server." : j.error || `HTTP ${r.status}`); }
        url = URL.createObjectURL(await r.blob());
        previewCache.current.set(key, url);
      }
      setPreview({ busy: false, msg: "" });
      new Audio(url).play();
    } catch (e) {
      setPreview({ busy: false, msg: e.message });
    }
  }

  function pick(list) {
    const imgs = [...list].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, 1);
    if (!imgs.length) { setError("Please add a JPG, PNG or WebP product photo."); return; }
    if (imgs[0].size > 15 * 1024 * 1024) { setError("Photo is larger than 15 MB."); return; }
    setError(""); setFiles(imgs.map((f) => ({ file: f, url: URL.createObjectURL(f) })));
  }

  async function generate(e, gallery = null) {
    e?.preventDefault?.();
    setError(""); setResult(null); setEvents([]);
    if (!files.length) return setError("Add a product photo.");
    if (!form.name.trim()) return setError("Add the product name.");
    if (opts.voiceMode === "upload" && !voiceFile) return setError("Choose your voiceover audio file, or pick another voice option.");
    try { localStorage.setItem("ugc-access", form.accessCode); } catch {}
    setBusy(true);
    try {
      const { generateAd } = await import("@/lib/engine/pipeline");
      const out = await generateAd({
        file: files[0].file, name: form.name, description: form.description, cta: form.cta.trim() || null,
        lang: opts.lang, duration: opts.duration, aspect: opts.aspect, angle: opts.angle || null, preference: opts.preference,
        voiceMode: opts.voiceMode, voiceFile, voice: opts.voice, tone: opts.tone, music: opts.music === "on",
        views: Object.entries(views).map(([angle, v]) => ({ angle, file: v.file, ai: v.ai })), accessCode: form.accessCode,
        sceneBackground: sceneBg ? { blob: sceneBg.blob, name: sceneBg.name } : null,
        gallery: gallery ? gallery.map((g) => g.blob) : null,
        aiBackgrounds: Boolean(status?.background?.cloudflare),
      }, (ev) => setEvents((p) => [...p, ev]));
      const id = crypto.randomUUID();
      const record = { id, createdAt: Date.now(), name: form.name.trim(), lang: opts.lang, duration: opts.duration, aspect: opts.aspect, ...out };
      setResult({ ...record, url: URL.createObjectURL(out.blob) });
      try { const { saveAd } = await import("@/lib/engine/store"); await saveAd(record); refresh(); } catch {}
      if (typeof window !== "undefined") window.__lastAd = { meta: out.meta, qa: out.qa, size: out.blob.size };
    } catch (err) {
      setEvents((p) => [...p, { status: "failed", message: err.message || String(err), at: Date.now() }]);
      setError(err.message || String(err));
      if (typeof window !== "undefined") window.__lastError = err.message || String(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    const { deleteAd } = await import("@/lib/engine/store"); await deleteAd(id); refresh();
    if (result?.id === id) setResult(null);
  }

  const current = events.length ? events[events.length - 1].status : null;
  const reached = new Set(events.map((e) => e.status));
  const idx = STATUS_ORDER.indexOf(current);
  const fileName = (r) => `${r.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "ad"}_${r.aspect.replace(":", "x")}_${r.duration}s_${r.lang}.mp4`;

  return (
    <main className="page">
      <div className="page-head">
        <div><h1>Studio</h1><p className="sub">Your real product, a 5 to 10 second ad, rendered to MP4 right here in your browser.</p></div>
      </div>
      <div className="grid-studio">
        <form className="card" onSubmit={generate}>
          <h2>New ad</h2>
          {error && <div className="error-box">{error}</div>}
          <div className="field">
            <label>Product photo</label>
            <div className={`drop ${over ? "over" : ""}`} onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
              <strong>Drop a product photo</strong> or click to browse
              <div className="hint">JPG, PNG or WebP. Plain backgrounds cut out best. Transparent PNGs skip background removal.</div>
              {files.length > 0 && <div className="thumbs">{files.map((f) => <img key={f.url} src={f.url} alt="" />)}</div>}
            </div>
            <input ref={fileRef} data-testid="photo" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files)} />
          </div>
          <div className="field">
            <label>More angles (optional)</label>
            <span className="hint">Add real photos of other sides, or let AI create them from your front photo. The ad will turn the product side to side and from bottom to top.</span>
            <div className="angles">
              {ANGLE_LIST.map((a) => {
                const v = views[a.id];
                return (
                  <div key={a.id} className="angle" data-testid={`angle-${a.id}`}>
                    <div className="angle-thumb">
                      {viewBusy[a.id] ? <span className="hint">Creating…</span> : v ? <img src={v.url} alt="" /> : <span className="hint">{a.label}</span>}
                      {v && <span className={`badge ${v.ai ? "ai" : ""}`}>{v.ai ? "AI" : "Photo"}</span>}
                    </div>
                    <div className="angle-actions">
                      <label className="mini">Upload<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pickView(a.id, e.target.files)} /></label>
                      {status?.views?.cloudflare && <button type="button" className="mini" disabled={viewBusy[a.id]} onClick={() => aiViews([a.id])}>AI</button>}
                      {v && <button type="button" className="mini" onClick={() => setView(a.id, null)} aria-label={`Remove ${a.label}`}>✕</button>}
                    </div>
                  </div>
                );
              })}
            </div>
            {status?.views?.cloudflare && <button type="button" className="btn" style={{ marginTop: 8 }} onClick={() => aiViews(ANGLE_LIST.filter((a) => !views[a.id]).map((a) => a.id))}>Create all missing angles with AI</button>}
            {Object.values(views).some((v) => v.ai) && <span className="hint">AI angles are guesses for the sides it cannot see (especially the back). Check them and remove any that do not match your product.</span>}
            {viewMsg && <span className="hint" style={{ color: "var(--err)" }}>{viewMsg}</span>}
          </div>
          <div className="field"><label htmlFor="name">Product name</label>
            <input id="name" className="input" maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. LUMA Glow Serum" /></div>
          <div className="field"><label htmlFor="description">What it does</label>
            <textarea id="description" className="textarea" maxLength={1200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Key benefits and who it is for. The script only claims what you write here." /></div>
          <div className="field"><label>Language</label><Segmented name="Language" options={LANGUAGES} value={opts.lang} onChange={set("lang")} /></div>
          <div className="row2">
            <div className="field"><label>Duration</label><Segmented name="Duration" options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))} value={opts.duration} onChange={set("duration")} /></div>
            <div className="field"><label>Format</label><Segmented name="Format" options={ASPECTS} value={opts.aspect} onChange={set("aspect")} /></div>
          </div>
          <div className="field"><label>Voiceover</label><Segmented name="Voice" options={VOICE_MODES} value={opts.voiceMode} onChange={set("voiceMode")} />
            <span className="hint">{VOICE_MODES.find((v) => v.value === opts.voiceMode)?.hint}{opts.voiceMode === "ai" && status && !status.voice.gemini ? " (not configured on this server: will fall back to no voice)" : ""}</span></div>
          {opts.voiceMode === "ai" && (
            <>
              <div className="field"><label htmlFor="voice">Voice</label>
                <div className="voice-row">
                  <select id="voice" className="select" value={opts.voice} onChange={(e) => set("voice")(e.target.value)}>
                    <optgroup label="Female">{VOICES.filter((v) => v.gender === "F").map((v) => <option key={v.id} value={v.id}>{v.id} · {v.style}</option>)}</optgroup>
                    <optgroup label="Male">{VOICES.filter((v) => v.gender === "M").map((v) => <option key={v.id} value={v.id}>{v.id} · {v.style}</option>)}</optgroup>
                  </select>
                  <button type="button" className="btn" onClick={playPreview} disabled={preview.busy}>{preview.busy ? "…" : "▶ Preview"}</button>
                </div>
                <span className="hint">{preview.msg || "Preview uses 1 of the free daily voice requests (heard once, then replayed for free)."}</span>
              </div>
              <div className="field"><label>Tone</label><Segmented name="Tone" options={TONE_OPTIONS} value={opts.tone} onChange={set("tone")} /></div>
            </>
          )}
          <div className="field"><label>Background music</label><Segmented name="Music" options={[{ value: "on", label: "Soft music" }, { value: "off", label: "Off" }]} value={opts.music} onChange={set("music")} /></div>
          {opts.voiceMode === "upload" && (
            <div className="field"><label>Your voiceover</label>
              <input ref={voiceRef} data-testid="voice" type="file" accept="audio/*" className="input" onChange={(e) => setVoiceFile(e.target.files[0] || null)} />
              <span className="hint">Read the script lines with a short pause between them. Any phone recording works.</span></div>
          )}
          <div className="row2">
            <div className="field"><label htmlFor="angle">Angle</label>
              <select id="angle" className="select" value={opts.angle} onChange={(e) => set("angle")(e.target.value)}>
                {ANGLES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select></div>
            <div className="field"><label htmlFor="cta">CTA (optional)</label>
              <input id="cta" className="input" maxLength={60} value={form.cta} onChange={(e) => setForm({ ...form, cta: e.target.value })} placeholder="Shop now" /></div>
          </div>
          {status?.accessCodeRequired && <div className="field"><label htmlFor="code">Access code</label>
            <input id="code" className="input" type="password" value={form.accessCode} onChange={(e) => setForm({ ...form, accessCode: e.target.value })} /></div>}
          {sceneBg && <div className="field"><label>Video background</label>
            <div className="voice-row"><span className="hint">“{sceneBg.name}” frame scene (your real product moves on top)</span><button type="button" className="mini" onClick={() => setSceneBg(null)}>Remove</button></div></div>}
          <button className="btn btn-primary" disabled={busy}>{busy ? "Generating…" : "Generate ad"}</button>
          <p className="hint" style={{ marginTop: 8 }}>Keep this tab open while the ad renders (about a minute).</p>
        </form>

        <section>
          <div className="card" data-testid="frames">
            <h2>Photo ads: create an image set</h2>
            <p className="hint" style={{ marginTop: -8, marginBottom: 12 }}>Uses the product photo and name from the left. Pick frames, create 10 to 12 images, select the ones you like, then turn them into a video ad.</p>
            <div className="field"><label>People</label>
              <Segmented name="People" options={[{ value: "both", label: "Both" }, { value: "model", label: "With model" }, { value: "none", label: "Without model" }]}
                value={frame.people} onChange={(v) => setFrame((x) => ({ ...x, people: v }))} /></div>
            <div className="frames">
              {visibleFrames.map((f) => {
                const on = frame.picked.includes(f.id);
                return (
                  <button type="button" key={f.id} className={`frame ${on ? "on" : ""}`} aria-pressed={on} onClick={() => togglePick(f.id)} data-testid={`frame-${f.id}`}>
                    <span className="frame-swatch" style={{ background: f.swatch }}>{on && <span className="check">✓</span>}</span>
                    <span className="frame-name">{f.name}</span>
                    <span className="frame-hint">{f.hint}</span>
                    <span className="frame-tag">{f.model ? "With model" : "Product only"}</span>
                  </button>
                );
              })}
            </div>
            <div className="row2" style={{ marginTop: 14 }}>
              <div className="field"><label>Product placement</label>
                <Segmented name="Placement" options={[{ value: "auto", label: "Auto" }, { value: "exact", label: "Exact" }, { value: "blend", label: "AI blend" }]} value={frame.placement} onChange={(v) => setFrame((x) => ({ ...x, placement: v }))} />
                <span className="hint">{frame.placement === "auto" ? "Exact product for product-only frames, AI blend where a model holds it." : frame.placement === "exact" ? "Your real photo is placed into every scene: label stays 100% correct." : "AI redraws the product in every scene: most natural, label text can change."}</span></div>
              <div className="field"><label>Size</label>
                <Segmented name="Frame size" options={[{ value: "9:16", label: "9:16" }, { value: "4:5", label: "4:5" }, { value: "1:1", label: "1:1" }]} value={frame.format} onChange={(v) => setFrame((x) => ({ ...x, format: v }))} />
                <span className="hint">Use the same size as the video format for no cropping.</span></div>
            </div>
            <div className="field"><label>How many images</label>
              <Segmented name="Variations" options={[{ value: 4, label: "4" }, { value: 8, label: "8" }, { value: 10, label: "10" }, { value: 12, label: "12" }]} value={frame.count} onChange={(v) => setFrame((x) => ({ ...x, count: v }))} /></div>
            <button type="button" className="btn btn-primary" onClick={makeFrames} disabled={frameBusy}>{frameBusy ? frameProgress || "Creating images…" : `Create ${frame.count} images`}</button>
            {frameMsg && <div className="error-box" style={{ marginTop: 10 }}>{frameMsg}</div>}

            {frameImgs.length > 0 && (
              <>
                <div className="set-bar">
                  <Segmented name="Show" options={[{ value: "all", label: `All (${frameImgs.length})` }, { value: "model", label: "With model" }, { value: "none", label: "Without model" }]} value={resultFilter} onChange={setResultFilter} />
                  <div className="actions" style={{ marginTop: 0 }}>
                    <button type="button" className="mini" onClick={() => setFrameImgs((p) => p.map((x) => ({ ...x, selected: shownImgs.some((y) => y.id === x.id) ? true : x.selected })))}>Select shown</button>
                    <button type="button" className="mini" onClick={() => setFrameImgs((p) => p.map((x) => ({ ...x, selected: false })))}>Clear</button>
                    <button type="button" className="mini" onClick={() => setFrameImgs([])}>Delete all</button>
                  </div>
                </div>
                <div className="frame-results">
                  {shownImgs.map((im) => (
                    <div key={im.id} className={`frame-result ${im.selected ? "sel" : ""}`} data-testid="frame-result" onClick={() => toggleImg(im.id)}>
                      <img src={im.url} alt="" style={{ aspectRatio: im.format.replace(":", "/") }} />
                      <span className="pick">{im.selected ? "✓" : ""}</span>
                      <div className="chips"><span className="chip">{im.frame}</span><span className="chip">{im.model ? "With model" : "Product only"}</span><span className="chip">{im.mode === "exact" ? "Exact" : "AI blend"}</span></div>
                    </div>
                  ))}
                </div>
                <div className="set-actions">
                  <button type="button" className="btn btn-primary" data-testid="make-video" disabled={busy || selectedImgs.length === 0}
                    onClick={() => generate(null, selectedImgs)}>{busy ? "Making video…" : `Make video ad from ${selectedImgs.length} selected`}</button>
                  <button type="button" className="btn" disabled={!selectedImgs.length} onClick={downloadSelected}>Download selected</button>
                </div>
                <p className="hint">The video uses the language, duration, format, voice and music from the left panel.</p>
              </>
            )}
          </div>

          {(busy || events.length > 0) && (
            <div className="two-col">
              <div className="card">
                <h2>Progress</h2>
                <ul className="steps">
                  {STATUS_ORDER.map((s, i) => {
                    const failed = current === "failed" && s === [...reached].filter((x) => x !== "failed").pop();
                    const cls = failed ? "failed" : current === s && busy ? "current" : reached.has(s) || i < idx || current === "completed" ? "done" : "";
                    return <li key={s} className={cls}><span className="tick">{cls === "done" ? "✓" : cls === "failed" ? "!" : ""}</span>{STATUS_LABELS[s]}</li>;
                  })}
                </ul>
              </div>
              <div className="card"><h2>Activity</h2>
                <div className="log" data-testid="log">{events.map((e, i) => <div key={i}><time>{fmt(e.at)}</time><span>{e.message}</span></div>)}</div>
              </div>
            </div>
          )}

          {result && (
            <div className="card" data-testid="result">
              <div className="grid-detail">
                <div>
                  <div className="player"><video src={result.url} controls playsInline autoPlay muted loop /></div>
                  <div className="actions"><a className="btn btn-accent" href={result.url} download={fileName(result)}>Download MP4</a></div>
                </div>
                <div>
                  <h2>Output</h2>
                  <dl className="kv">
                    <dt>Export</dt><dd>{result.meta.export_resolution} · {result.meta.fps}fps · H.264 · {result.meta.audio_codec?.toUpperCase() || "no audio"}</dd>
                    <dt>Duration</dt><dd>{result.meta.duration_s.toFixed(2)}s · {mb(result.meta.size_bytes)}</dd>
                    <dt>Script</dt><dd className="mono">{result.meta.script_source}</dd>
                    <dt>Voice</dt><dd className="mono">{result.meta.voice}{result.meta.voice_speed > 1 ? ` @ ${result.meta.voice_speed}x` : ""}</dd>
                    <dt>Visuals</dt><dd>Real product cutout{result.meta.views?.length ? ` + angles: ${result.meta.views.join(", ")}` : ""} · {result.meta.backgrounds[0]} backgrounds</dd>
                    <dt>Made in</dt><dd>{result.meta.total_s}s</dd>
                    <dt>QA</dt><dd className={result.qa.passed ? "ok" : "bad"}>{result.qa.passed ? "All checks passed" : "Some checks failed"}</dd>
                  </dl>
                  {result.meta.audio_codec === "opus" && <p className="hint" style={{ marginTop: 10 }}>This browser can only encode Opus audio. For best compatibility with Instagram and TikTok, make ads in Chrome or Edge on Windows or Mac (AAC audio).</p>}
                  <h2 style={{ marginTop: 18 }}>Scenes</h2>
                  <table className="tbl"><tbody>
                    {result.scenes.map((s, i) => <tr key={i}><td className="mono">{s.start.toFixed(1)}–{s.end.toFixed(1)}s</td><td>{s.purpose}</td><td className={result.lang === "ur" ? "rtl" : ""}>{s.voice}</td></tr>)}
                  </tbody></table>
                  <h2 style={{ marginTop: 18 }}>Quality checks</h2>
                  <table className="tbl"><tbody>
                    {result.qa.checks.map((c) => <tr key={c.check}><td className={c.ok ? "ok" : "bad"}>{c.ok ? "Pass" : "Fail"}</td><td>{c.check.replaceAll("_", " ")}</td>
                      <td className="hint mono">{typeof c.detail === "string" ? c.detail : `${c.detail.length} scenes checked`}</td></tr>)}
                  </tbody></table>
                </div>
              </div>
            </div>
          )}

          <h2 style={{ marginTop: 24 }}>Your ads (saved in this browser)</h2>
          {history.length === 0 ? <div className="empty">No ads yet. Upload a product photo to make your first ad.</div> : (
            <div className="ads-grid">
              {history.map((a) => (
                <div key={a.id} className="ad-card">
                  <div className="ad-thumb" style={{ aspectRatio: a.aspect.replace(":", "/") }}><img src={URL.createObjectURL(a.poster)} alt="" /></div>
                  <div className="ad-meta">
                    <div className="ad-title">{a.name}</div>
                    <div className="chips"><span className="chip">{a.aspect}</span><span className="chip">{a.duration}s</span><span className="chip">{a.lang.toUpperCase()}</span></div>
                    <div className="actions" style={{ marginTop: 8 }}>
                      <a className="btn" href={URL.createObjectURL(a.blob)} download={fileName(a)}>Download</a>
                      <button className="btn" onClick={() => remove(a.id)}>Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
