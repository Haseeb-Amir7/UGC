"use client";
import { plain } from "@/lib/ui/plain";
import { useEffect, useRef, useState } from "react";
const savedBrain = () => { try { return localStorage.getItem("lumio.brain") || "auto"; } catch { return "auto"; } };
import Segmented from "./Segmented";
import { LANGUAGES, DURATIONS, ASPECTS, PREFERENCES, ANGLES, STATUS_LABELS, STATUS_ORDER, VOICE_MODES } from "@/lib/ui/options";
import { VOICES, DEFAULT_VOICE, DEFAULT_TONE } from "@/lib/shared/voices";
import { ANGLE_LIST } from "@/lib/shared/angles";
import { FRAMES } from "@/lib/shared/frames";
import { POSES, CATEGORIES, BACKDROPS, detectCategory, rankBackdrops, getBackdrop } from "@/lib/shared/studio";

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
  const [opts, setOpts] = useState({ lang: "en", duration: 10, aspect: "9:16", preference: "balanced", angle: "", voiceMode: "ai", voice: DEFAULT_VOICE, tone: DEFAULT_TONE, music: "on", textStyle: "editorial" });
  const [views, setViews] = useState({});            // angle -> { file, url, ai, model }
  const [viewBusy, setViewBusy] = useState({});      // angle -> true while generating
  const [viewMsg, setViewMsg] = useState("");
  const [preview, setPreview] = useState({ busy: false, msg: "" });
  const previewCache = useRef(new Map());
  const [frame, setFrame] = useState({ pack: "studio", people: "both", placement: "auto", format: "9:16", count: 12, picked: FRAMES.map((f) => f.id),
    poses: POSES.map((p) => p.id), category: "auto", backdrop: "auto" });
  const [fromShoot, setFromShoot] = useState(0);
  const [frameImgs, setFrameImgs] = useState([]);   // { id, raw, url, blob, frame, model, mode, format, backdrop, selected }
  const [overlay, setOverlay] = useState({ on: true, headline: "", brand: "" });
  const [headlineIdeas, setHeadlineIdeas] = useState({ busy: false, list: [], msg: "" });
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
    // photos handed over from the Photoshoot page
    // a product photo and a line about it, from the start page
    if (new URLSearchParams(window.location.search).get("from") === "home") import("@/lib/engine/store").then((m) => m.takeHandoff("ad")).then((h) => { window.history.replaceState(null, "", "/video"); if (h?.files?.length) pick(h.files); if (h?.text) setForm((f) => ({ ...f, description: h.text })); }).catch(() => {});
    if (new URLSearchParams(window.location.search).get("from") === "photoshoot") import("@/lib/engine/store").then(async ({ takeHandoff }) => {
      const h = await takeHandoff();
      if (!h) return;
      setFiles([{ file: h.product, url: URL.createObjectURL(h.product) }]);
      setForm((f) => ({ ...f, name: h.name || f.name, description: h.description || f.description }));
      const fmt = ["9:16", "4:5", "1:1"].includes(h.aspect) ? h.aspect : "9:16";
      setFrameImgs(h.images.map((b) => ({ id: crypto.randomUUID(), raw: b, url: URL.createObjectURL(b), blob: b, frame: "Photoshoot", model: false, mode: "photoshoot", format: fmt, selected: true })));
      setOverlay((o) => ({ ...o, on: false }));
      setFromShoot(h.images.length);
    });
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
          e.code === "not_configured" ? "AI angles are not available right now. You can still upload real photos of each side." : `The ${a} side did not come through. ${plain(e)}`);
        setViewBusy((b) => ({ ...b, [a]: false }));
        break;
      }
      setViewBusy((b) => ({ ...b, [a]: false }));
    }
  }

  const peopleOk = (m) => frame.people === "both" || (frame.people === "model") === m;
  const visibleFrames = FRAMES.filter((f) => peopleOk(f.model));
  const visiblePoses = POSES.filter((p) => peopleOk(p.model));
  const togglePick = (id) => setFrame((x) => ({ ...x, picked: x.picked.includes(id) ? x.picked.filter((y) => y !== id) : [...x.picked, id] }));
  const togglePose = (id) => setFrame((x) => ({ ...x, poses: x.poses.includes(id) ? x.poses.filter((y) => y !== id) : [...x.poses, id] }));
  const detected = detectCategory(form.name, form.description);
  const category = frame.category === "auto" ? detected : frame.category;
  const brandText = (overlay.brand || form.name).trim();

  // headline and brand line are drawn on top of the raw images, so editing them never costs a new AI image
  useEffect(() => {
    if (!frameImgs.length) return;
    const h = setTimeout(async () => {
      const { withHeadline } = await import("@/lib/engine/studio");
      const text = overlay.on ? { brand: brandText, headline: overlay.headline.trim(), lang: opts.lang } : { brand: "", headline: "", lang: opts.lang };
      const key = JSON.stringify(text);
      const next = await Promise.all(frameImgs.map(async (im) => {
        if (im.textKey === key) return im;
        const blob = text.brand || text.headline ? await withHeadline(im.raw, text) : im.raw;
        return { ...im, blob, url: URL.createObjectURL(blob), textKey: key };
      }));
      setFrameImgs((cur) => cur.map((c) => next.find((n) => n.id === c.id && n.textKey) ? { ...next.find((n) => n.id === c.id), selected: c.selected } : c));
    }, 350);
    return () => clearTimeout(h);
  }, [overlay.on, overlay.headline, brandText, opts.lang, frameImgs.map((x) => x.id + (x.textKey || "")).join()]);

  async function suggestHeadlines() {
    if (!form.name.trim()) return setHeadlineIdeas({ busy: false, list: [], msg: "Add the product name first." });
    setHeadlineIdeas({ busy: true, list: [], msg: "" });
    try {
      const r = await fetch("/api/script", { method: "POST", headers: { "Content-Type": "application/json", ...(form.accessCode ? { "x-access-code": form.accessCode } : {}) },
        body: JSON.stringify({ mode: "headline", lang: opts.lang, brain: savedBrain(), product: { name: form.name, description: form.description } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setHeadlineIdeas({ busy: false, list: j.headlines, msg: j.source === "template" ? "No script AI available: built-in suggestions." : "" });
      if (!overlay.headline) setOverlay((o) => ({ ...o, headline: j.headlines[0] }));
    } catch (e) { setHeadlineIdeas({ busy: false, list: [], msg: e.message }); }
  }

  async function makeFrames() {
    setFrameMsg("");
    if (!files.length) return setFrameMsg("Add the product photo first (left panel).");
    if (!form.name.trim()) return setFrameMsg("Add the product name first.");
    if (frame.pack === "studio") return makeStudio();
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
        setFrameImgs((p) => [...p, { id: crypto.randomUUID(), raw: out.image, url: URL.createObjectURL(out.image), blob: out.image, scene: out.scene, frame: f.name,
          model: f.model, mode: out.mode, format: frame.format, selected: true }]);
      } catch (e) {
        setFrameMsg((e.code === "quota" ? "Today's free AI image allowance is used up. The images made so far are kept below." :
          e.code === "not_configured" ? "Image frames are not available right now." : plain(e)));
        break;
      }
    }
    setFrameProgress(""); setFrameBusy(false);
  }

  async function makeStudio() {
    const list = visiblePoses.filter((p) => frame.poses.includes(p.id));
    if (!list.length) return setFrameMsg("Select at least one shot.");
    setFrameBusy(true);
    const { generateStudioImage, productColors } = await import("@/lib/engine/studio");
    let backs;
    if (frame.backdrop !== "auto") backs = [frame.backdrop];
    else { setFrameProgress("Picking backdrop colors for your product"); backs = rankBackdrops(await productColors(files[0].file)).slice(0, 5); }
    // AI shots first in the order the user sees them, product-only shots mixed in
    for (let i = 0; i < frame.count; i++) {
      const pose = list[i % list.length];
      const backdrop = backs[(i + Math.floor(i / list.length)) % backs.length];
      setFrameProgress(`Creating ${i + 1} of ${frame.count}: ${pose.name}`);
      try {
        const out = await generateStudioImage({ file: files[0].file, pose: pose.id, poseAi: pose.ai, category, backdrop, format: frame.format,
          product: form.name.trim(), seed: Math.floor(Math.random() * 1e9), accessCode: form.accessCode });
        setFrameImgs((p) => [...p, { id: crypto.randomUUID(), raw: out.image, url: URL.createObjectURL(out.image), blob: out.image, frame: pose.name,
          model: pose.model, mode: out.mode, format: frame.format, backdrop, selected: true }]);
      } catch (e) {
        if (e.code === "not_configured" || e.code === "quota") {
          const rest = list.filter((p) => !p.ai);
          setFrameMsg(e.code === "quota" ? "Today's free AI image allowance is used up. Product-only shots (Floating hero, Color block, Long shadow) still work: they are made in your browser." :
            "Hand and model shots are not available right now. Product-only shots (Floating hero, Color block, Long shadow) still work.");
          if (!rest.length) break;
          list.splice(0, list.length, ...rest);   // keep going with the browser-made shots
          i--; continue;
        }
        setFrameMsg(e.message); break;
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
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.code === "quota" ? "Today's free voice limit is used up." : j.code === "not_configured" ? "The AI voice is not available right now." : j.error || `HTTP ${r.status}`); }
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
        gallery: gallery ? gallery.map((g) => g.raw || g.blob) : null, textStyle: opts.textStyle,
        aiBackgrounds: Boolean(status?.background?.cloudflare),
      }, (ev) => setEvents((p) => [...p, ev]));
      const id = crypto.randomUUID();
      const record = { id, createdAt: Date.now(), name: form.name.trim(), lang: opts.lang, duration: opts.duration, aspect: opts.aspect, ...out };
      setResult({ ...record, url: URL.createObjectURL(out.blob) });
      try { const { saveAd } = await import("@/lib/engine/store"); await saveAd(record); refresh(); } catch {}
      if (typeof window !== "undefined") window.__lastAd = { meta: out.meta, qa: out.qa, size: out.blob.size };
    } catch (err) {
      setEvents((p) => [...p, { status: "failed", message: plain(err), at: Date.now() }]);
      setError(plain(err));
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

  const [view, setView2] = useState("video"); useEffect(() => { if (busy) setView2("video"); }, [busy]); const voiceLine = opts.voiceMode === "ai" ? opts.voice : opts.voiceMode === "upload" ? "Your recording" : "No voice";
  return (
    <main className="wk va" data-testid="video-ads">
      <form className="wk-side" onSubmit={generate} aria-label="Video ad settings">
        <div className="wk-scroll">
          <h1>Video ad</h1>
          <section className="wk-s"><h2>Product</h2>
            <button type="button" className={`wk-drop ${over ? "over" : ""} ${files.length ? "has" : ""}`} onClick={() => fileRef.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
              {files.length > 0 ? <><span className="thumbs">{files.map((f) => <img key={f.url} src={f.url} alt="" />)}</span><span>Replace the photo</span></> : <><i><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></i><b>Add a product photo</b><span>A plain background cuts out best</span></>}
            </button>
            <input ref={fileRef} data-testid="photo" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files)} />
            <div className="field"><label htmlFor="name">Name</label><input id="name" className="input" maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="LUMA Glow Serum" /></div>
            <div className="field"><label htmlFor="description">What it does</label><textarea id="description" className="wk-text" rows={3} maxLength={1200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Main benefits and who it is for. The ad only claims what you write here." /></div>
          </section>
          <section className="wk-s"><h2>Format</h2><Segmented name="Format" options={ASPECTS} value={opts.aspect} onChange={set("aspect")} /></section>
          <section className="wk-s"><h2>Length</h2><Segmented name="Duration" options={DURATIONS.map((d) => ({ value: d, label: `${d} s` }))} value={opts.duration} onChange={set("duration")} /></section>
          <section className="wk-s"><h2>Language</h2><Segmented name="Language" options={LANGUAGES} value={opts.lang} onChange={set("lang")} /></section>
          <section className="wk-s wk-rows">
            <Fold name="Voice and music" value={`${voiceLine}${opts.music === "on" ? ", soft music" : ""}`} id="voice">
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
            </Fold>
            <Fold name="Words on screen" value={opts.textStyle === "editorial" ? "Editorial" : "Bold captions"} id="words">
          <div className="field"><label>Text style</label><Segmented name="Text style" options={[{ value: "editorial", label: "Editorial" }, { value: "bold", label: "Bold captions" }]} value={opts.textStyle} onChange={set("textStyle")} />
            <span className="hint">{opts.textStyle === "editorial" ? "Small brand line, one serif headline, light captions, thin CTA. Premium brand look." : "Big outlined captions and a solid CTA button. Classic UGC look."}</span></div>
          <div className="row2">
            <div className="field"><label htmlFor="angle">Angle</label>
              <select id="angle" className="select" value={opts.angle} onChange={(e) => set("angle")(e.target.value)}>
                {ANGLES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select></div>
            <div className="field"><label htmlFor="cta">CTA (optional)</label>
              <input id="cta" className="input" maxLength={60} value={form.cta} onChange={(e) => setForm({ ...form, cta: e.target.value })} placeholder="Shop now" /></div>
          </div>
            </Fold>
            <Fold name="Other sides of the product" value={Object.keys(views).length ? `${Object.keys(views).length} added` : "None"} id="angles"><div className="field">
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
            </div></Fold>
          </section>
          {status?.accessCodeRequired && <div className="field"><label htmlFor="code">Access code</label>
            <input id="code" className="input" type="password" value={form.accessCode} onChange={(e) => setForm({ ...form, accessCode: e.target.value })} /></div>}
          {sceneBg && <div className="field"><label>Video background</label>
            <div className="voice-row"><span className="hint">“{sceneBg.name}” frame scene (your real product moves on top)</span><button type="button" className="mini" onClick={() => setSceneBg(null)}>Remove</button></div></div>}
        </div>
        <div className="wk-end">
          {error && <div className="toast2" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss">✕</button></div>}
          <button className="btn-go" disabled={busy} data-testid="make-ad">{busy ? STATUS_LABELS[current] || "Making your ad" : "Make the ad"}</button>
          <p className="wk-cost">{busy ? "Keep this tab open" : "Takes about a minute"}</p>
        </div>
      </form>

      <section className="wk-main">
        <div className="ws-bar"><div className="tabs" role="tablist"><button type="button" role="tab" aria-selected={view === "video"} className={view === "video" ? "on" : ""} onClick={() => setView2("video")} data-testid="va-video">Video</button><button type="button" role="tab" aria-selected={view === "photos"} className={view === "photos" ? "on" : ""} onClick={() => setView2("photos")} data-testid="va-photos">Photos for the ad{frameImgs.length > 0 && <span>{selectedImgs.length}</span>}</button></div>
          </div>
        <div className="cscroll">
        <div hidden={view !== "video"}>
          {fromShoot > 0 && !result && !busy && (
            <div className="handoff" data-testid="handoff"><div><b>{selectedImgs.length} photos from your photoshoot are ready.</b><div className="hint">Choose the language, length and voice on the left, or go straight ahead.</div></div>
              <button type="button" className="tbtn primary" data-testid="handoff-make" disabled={busy || !selectedImgs.length} onClick={() => generate(null, selectedImgs)}>Make the ad</button></div>
          )}
          <div className="va-stage" data-testid={result ? "result" : undefined}>
            <div className="va-frame" style={{ aspectRatio: (result?.aspect || opts.aspect).replace(":", "/") }} data-ar={result?.aspect || opts.aspect}>
              {result && !busy ? <video src={result.url} controls playsInline autoPlay muted loop /> : files[0] ? <><img src={files[0].url} alt="" />{busy ? <i className="va-sweep" /> : <span>{form.name || "Your product"}</span>}</> : <><video className="va-demo" src="/app/ad.mp4" muted loop autoPlay playsInline aria-hidden="true" /><button type="button" onClick={() => fileRef.current?.click()}><b>Your product goes here</b><small>{opts.aspect}, {opts.duration} seconds</small></button></>}
            </div>
            {(busy || (events.length > 0 && !result)) && <div className="va-steps"><h2>{busy ? "Making your ad" : "It stopped here"}</h2>
                <ul className="steps">
                  {STATUS_ORDER.map((s, i) => {
                    const failed = current === "failed" && s === [...reached].filter((x) => x !== "failed").pop();
                    const cls = failed ? "failed" : current === s && busy ? "current" : reached.has(s) || i < idx || current === "completed" ? "done" : "";
                    return <li key={s} className={cls}><span className="tick">{cls === "done" ? "✓" : cls === "failed" ? "!" : ""}</span>{STATUS_LABELS[s]}</li>;
                  })}
                </ul>
              <details><summary>Activity</summary><div className="log" data-testid="log">{events.map((e, i) => <div key={i}><time>{fmt(e.at)}</time><span>{e.message}</span></div>)}</div></details></div>}
            {result && !busy && <div className="va-out"><h2>{result.name || "Your ad"}</h2><p>{result.meta.export_resolution}, {result.meta.duration_s.toFixed(0)} seconds, {mb(result.meta.size_bytes)}. {result.qa.passed ? "Every check passed." : "Some checks did not pass, see the details."}</p>
              <a className="btn-go" href={result.url} download={fileName(result)} data-testid="va-download">Download MP4</a>
              <details><summary>Details and checks</summary>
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
              </details></div>}
          </div>
          {history.length > 0 && <div className="va-past"><h2>Your ads</h2><div className="lb-grid">{history.map((a) => (
            <article key={a.id} className="lb"><div className="lb-pic"><img src={URL.createObjectURL(a.poster)} alt="" /><div className="lb-do"><a href={URL.createObjectURL(a.blob)} download={fileName(a)} aria-label={`Download ${a.name}`}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg></a><button type="button" onClick={() => remove(a.id)} aria-label={`Delete ${a.name}`}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg></button></div></div><b>{a.name}</b><small>{a.aspect} · {a.duration} s · {a.lang.toUpperCase()}</small></article>))}</div></div>}
        </div>
        <div hidden={view !== "photos"} className="va-set" data-testid="frames">
          <h2>Make a set of photos, then turn the best into the ad</h2>
            <div className="field"><label>Style</label>
              <Segmented name="Pack" options={[{ value: "studio", label: "Studio (brand campaign)" }, { value: "classic", label: "Classic scenes" }]} value={frame.pack} onChange={(v) => setFrame((x) => ({ ...x, pack: v }))} />
              <span className="hint">{frame.pack === "studio" ? "One bold color backdrop, hands or a cropped model holding your product, hard flash light. Works for any product." : "Lifestyle sets: podium, splash, flowers, neon and more."}</span></div>
            {frame.pack === "studio" && (
              <div className="row2">
                <div className="field"><label htmlFor="ptype">Product type</label>
                  <select id="ptype" className="select" value={frame.category} onChange={(e) => setFrame((x) => ({ ...x, category: e.target.value }))}>
                    <option value="auto">Auto: {CATEGORIES.find((c) => c.id === detected).label}</option>
                    {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <span className="hint">Decides how hands hold it and how it is worn or used.</span></div>
                <div className="field"><label>Backdrop</label>
                  <div className="swatches">
                    <button type="button" className={`sw auto ${frame.backdrop === "auto" ? "on" : ""}`} onClick={() => setFrame((x) => ({ ...x, backdrop: "auto" }))} title="Auto: a few colors that suit your product">Auto</button>
                    {BACKDROPS.map((b) => <button type="button" key={b.id} aria-label={b.name} title={b.name} className={`sw ${frame.backdrop === b.id ? "on" : ""}`} style={{ background: b.hex }} onClick={() => setFrame((x) => ({ ...x, backdrop: b.id }))} />)}
                  </div>
                  <span className="hint">{frame.backdrop === "auto" ? "Auto picks colors that make your product stand out and varies them across the set." : `Every image on ${getBackdrop(frame.backdrop).name}.`}</span></div>
              </div>
            )}
            <div className="field"><label>People</label>
              <Segmented name="People" options={[{ value: "both", label: "Both" }, { value: "model", label: "With model" }, { value: "none", label: "Without model" }]}
                value={frame.people} onChange={(v) => setFrame((x) => ({ ...x, people: v }))} /></div>
            {frame.pack === "studio" ? (
              <div className="frames">
                {visiblePoses.map((p) => {
                  const on = frame.poses.includes(p.id);
                  const bg = getBackdrop(frame.backdrop)?.hex || "#6e1a22";
                  return (
                    <button type="button" key={p.id} className={`frame ${on ? "on" : ""}`} aria-pressed={on} onClick={() => togglePose(p.id)} data-testid={`pose-${p.id}`}>
                      <span className="frame-swatch" style={{ background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,.22), transparent 60%), ${bg}` }}>{on && <span className="check">✓</span>}</span>
                      <span className="frame-name">{p.name}</span>
                      <span className="frame-hint">{p.hint}</span>
                      <span className="frame-tag">{p.model ? "With model" : "Product only"}{p.ai ? "" : " · No AI"}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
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
                <div className="field" style={{ marginTop: 14 }}><label>Product placement</label>
                  <Segmented name="Placement" options={[{ value: "auto", label: "Auto" }, { value: "exact", label: "Exact" }, { value: "blend", label: "AI blend" }]} value={frame.placement} onChange={(v) => setFrame((x) => ({ ...x, placement: v }))} />
                  <span className="hint">{frame.placement === "auto" ? "Exact product for product-only frames, AI blend where a model holds it." : frame.placement === "exact" ? "Your real photo is placed into every scene: label stays 100% correct." : "AI redraws the product in every scene: most natural, label text can change."}</span></div>
              </>
            )}
            <div className="field" style={{ marginTop: 14 }}><label>Text on images</label>
              <Segmented name="Overlay" options={[{ value: "on", label: "Brand + headline" }, { value: "off", label: "No text" }]} value={overlay.on ? "on" : "off"} onChange={(v) => setOverlay((o) => ({ ...o, on: v === "on" }))} />
              {overlay.on && (
                <>
                  <div className="row2" style={{ marginTop: 8 }}>
                    <input className="input" data-testid="headline" maxLength={40} placeholder="Headline, e.g. Back in stock" value={overlay.headline} onChange={(e) => setOverlay((o) => ({ ...o, headline: e.target.value }))} />
                    <input className="input" maxLength={30} placeholder={`Brand line (default: ${form.name || "product name"})`} value={overlay.brand} onChange={(e) => setOverlay((o) => ({ ...o, brand: e.target.value }))} />
                  </div>
                  <div className="voice-row" style={{ marginTop: 6 }}>
                    <button type="button" className="mini" data-testid="suggest" disabled={headlineIdeas.busy} onClick={suggestHeadlines}>{headlineIdeas.busy ? "Thinking…" : "Suggest headlines"}</button>
                    {headlineIdeas.list.map((h) => <button type="button" key={h} className="mini" onClick={() => setOverlay((o) => ({ ...o, headline: h }))}>{h}</button>)}
                  </div>
                  <span className="hint">{headlineIdeas.msg || "Text is added on top, so you can change it any time without making new images. The video uses the clean images."}</span>
                </>
              )}
            </div>
            <div className="field"><label>Size</label>
              <Segmented name="Frame size" options={[{ value: "9:16", label: "9:16" }, { value: "4:5", label: "4:5" }, { value: "1:1", label: "1:1" }]} value={frame.format} onChange={(v) => setFrame((x) => ({ ...x, format: v }))} />
              <span className="hint">Use the same size as the video format for no cropping.</span></div>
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
                      <div className="chips"><span className="chip">{im.frame}</span><span className="chip">{im.model ? "With model" : "Product only"}</span><span className="chip">{im.mode === "exact" ? "Exact product" : "AI"}</span>{im.backdrop && <span className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: getBackdrop(im.backdrop).hex, display: "inline-block" }} />{im.backdrop}</span>}</div>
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
        </div>
      </section>
    </main>
  );
}

// a setting that stays closed and says its value, until somebody wants to change it
function Fold({ name, value, id, children }) {
  return <details className="fold" data-testid={`fold-${id}`}><summary><span>{name}</span><b>{value}</b></summary><div>{children}</div></details>;
}
