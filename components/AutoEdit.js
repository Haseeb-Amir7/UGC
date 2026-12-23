"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LiveTemplate from "@/components/LiveTemplate";
import { usePlayer } from "@/components/usePlayer";
import { LOOKS, FIELDS, lookById } from "@/lib/templates/fields";
import { ACCENTS } from "@/lib/templates/list";
import { loadFonts } from "@/lib/templates/kit";
import { FORMATS, openFile, clipAudio, mixdown, exportMp4 } from "@/lib/templates/media";
import { renderTrack } from "@/lib/templates/sound";
import { mono, retext } from "@/lib/templates/captions";
import { listen, loudness } from "@/lib/auto/listen";
import { plan, lengthOf, toSource, moveWords, toEdit, linesOf, rewrite, markKeys, plainPlan } from "@/lib/auto/edit";
import { SR } from "@/lib/engine/audio";

const MAX = 180, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const LANGS = [["original", "Spoken"], ["roman", "Roman Urdu"], ["urdu", "اردو"], ["english", "English"]];
const HEAR = [["", "Detect"], ["ur", "Urdu"], ["en", "English"], ["hi", "Hindi"], ["pa", "Punjabi"], ["ar", "Arabic"]];
const T0 = { kicker: "", title: "", name: "", cta: "" }, EMPTY = [];
const ask = async (body) => { const r = await fetch("/api/edit-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "The AI did not answer."); return j; };

export default function AutoEdit() {
  const [clip, setClip] = useState(null), [stage, setStage] = useState(null), [err, setErr] = useState(""), [note, setNote] = useState(""), [field, setField] = useState("all"), [suggested, setSuggested] = useState(null), [lookId, setLookId] = useState("big-news"), [hear, setHear] = useState("");
  const [src, setSrc] = useState(null);                 // { words, by } in source time, as heard
  const [caps, setCaps] = useState({});                 // caption versions by language, source time
  const [lang, setLang] = useState("original"), [texts, setTexts] = useState(T0), [pts, setPts] = useState(EMPTY), [cut, setCut] = useState(true), [zoom, setZoom] = useState(true), [marks, setMarks] = useState(true);
  const [accent, setAccent] = useState(null), [format, setFormat] = useState("9:16"), [bed, setBed] = useState(true), [busy, setBusy] = useState(""), [prog, setProg] = useState(0), [out, setOut] = useState(null), [raw, setRaw] = useState(null);
  const seekRef = useRef(null), pick = useRef(null), abort = useRef(null), run = useRef(0), tracks = useRef({}), chosen = useRef(false);
  const look = lookById(lookId), color = accent || look.accent, words0 = caps[lang] || EMPTY;

  const fresh = () => { setErr(""); setNote(""); setOut(null); setCaps({}); setSrc(null); setTexts(T0); setPts(EMPTY); setRaw(null); setSuggested(null); setLang("original"); };
  const applyPlan = useCallback((p, lines) => { setTexts({ kicker: p.kicker, title: p.title, name: p.name, cta: p.cta || "Follow for more" }); setPts(p.points.map((q) => ({ text: q.text, s: lines[q.line].s }))); }, []);

  async function start(file, language = hear) {
    const id = ++run.current, live = () => id === run.current; fresh(); setStage({ k: "open" });
    try {
      const m = file.el ? file : await openFile(file); if (!live()) return; if (m.kind !== "video") throw new Error("Pick a video. For photos, use Templates.");
      const D = Math.min(m.dur, MAX), c = document.createElement("canvas"); c.width = 540; c.height = Math.round((540 * m.h) / m.w); c.getContext("2d").drawImage(m.el, 0, 0, c.width, c.height); setClip({ m, D, still: [{ id: `s${m.id}`, kind: "photo", el: c, w: c.width, h: c.height }] });
      if (m.dur > MAX + 1) setNote(`Using the first ${MAX / 60} minutes.`);
      setStage({ k: "sound" }); const buf = await clipAudio(m); if (!live()) return; if (!buf) { setStage(null); setRaw({ buf: null, env: null }); if (!chosen.current) setField("vlog"), setLookId("camcorder"); setNote("This video has no sound, so there are no captions. You can still add text and pick a design."); return; }
      const x = mono(buf, 0, D), env = loudness(x); setRaw({ buf, env });
      setStage({ k: "listen" }); const { words, by } = await listen(x, env, { language, onStage: (k, p) => live() && setStage({ k: k === "local" ? "local" : "listen", p }) }); if (!live()) return;
      if (!words.length) { setStage(null); if (!chosen.current) setField("vlog"), setLookId("camcorder"); setNote("We could not hear any speech. You can still add text and pick a design."); return; }
      setSrc({ words, by }); setStage({ k: "plan" }); const lines = linesOf(words); let p; try { p = await ask({ mode: "plan", lines: lines.map((l) => l.text), to: "original" }); } catch { p = plainPlan(lines); setNote("The free AI writers are busy, so the title is taken from your first words. Change it below."); } if (!live()) return;
      setCaps({ original: markKeys(words, p.keys) }); applyPlan(p, lines); setSuggested(p.field); if (!chosen.current) { setField(p.field); setLookId(LOOKS.find((l) => l.field === p.field).id); } setStage(null); seekRef.current?.(2.7);
    } catch (e) { if (live()) { setErr(e.message || "That video could not be read."); setStage(null); if (!file.el) setClip(null); } }
  }
  async function speak(to) {
    if (to === lang || !src) return; setErr(""); setOut(null); if (caps[to]) { setCaps((c) => ({ ...c, [`${lang}T`]: { t: texts, p: pts } })); setLang(to); if (caps[`${to}T`]) { setTexts(caps[`${to}T`].t); setPts(caps[`${to}T`].p); } return; }
    const id = run.current; setBusy(to === "original" ? "" : "Rewriting captions"); try { const lines = linesOf(src.words), r = await ask({ mode: "caption", lines: lines.map((l) => l.text), to }), ws = rewrite(lines, r.lines); if (id !== run.current) return; let p; try { p = await ask({ mode: "plan", lines: r.lines, to }); } catch { p = null; } if (id !== run.current) return;
      setCaps((c) => ({ ...c, [to]: markKeys(ws, p?.keys || []), [`${lang}T`]: { t: texts, p: pts } })); if (p) applyPlan(p, lines); setLang(to); } catch (e) { setErr(e.message); } setBusy("");
  }

  // what stays, and everything re-timed to it
  const cuts = useMemo(() => (clip ? plan(src?.words || [], clip.D, { cut: cut && !!src, env: raw?.env }) : null), [clip, src, cut, raw]);
  const speech = cuts ? lengthOf(cuts.keeps) : 0, D = speech + look.tail;
  const words = useMemo(() => (cuts ? moveWords(words0, cuts.keeps).map((w) => (marks ? w : { ...w, k: false })) : EMPTY), [cuts, words0, marks]);
  const points = useMemo(() => (cuts ? pts.map((p) => ({ text: p.text, t: toEdit(cuts.keeps, p.s) })) : EMPTY), [cuts, pts]);
  const media = useMemo(() => (clip && cuts ? [{ ...clip.m, map: (t) => toSource(cuts.keeps, t) }] : EMPTY), [clip, cuts]);
  const voice = useMemo(() => { if (!raw?.buf || !cuts) return null; const n = Math.ceil(speech * SR), o = new AudioBuffer({ numberOfChannels: 2, length: Math.max(1, n), sampleRate: SR }), f = Math.round(0.008 * SR); for (let c = 0; c < 2; c++) { const a = raw.buf.getChannelData(Math.min(c, raw.buf.numberOfChannels - 1)), b = o.getChannelData(c); let at = 0; for (const k of cuts.keeps) { const s = Math.round(k.s * SR), len = Math.min(Math.round((k.e - k.s) * SR), a.length - s, n - at); for (let i = 0; i < len; i++) b[at + i] = a[s + i] * Math.min(1, i / f, (len - i) / f); at += Math.round((k.e - k.s) * SR); } } return o; }, [raw, cuts, speech]);
  const env = useMemo(() => { if (!raw?.env || !cuts) return null; const n = 400, o = []; for (let i = 0; i < n; i++) { const t = (i / n) * D; o.push(t < speech ? raw.env[Math.floor(toSource(cuts.keeps, t) * 50)] || 0 : 0); } return o; }, [raw, cuts, D, speech]);
  useEffect(() => { loadFonts([...Object.values(texts), ...words0.slice(0, 40).map((w) => w.w)].join(" ")).then(() => player.refresh()); }, [texts, words0]); // eslint-disable-line react-hooks/exhaustive-deps
  const music = useCallback(async () => { if (!bed || !look.music) return null; const k = `${look.music}-${look.bpm}-${Math.ceil(D)}`; return (tracks.current[k] ||= renderTrack(look.music, look.bpm, D)); }, [bed, look, D]);
  const [W, H] = FORMATS[format], level = voice ? 0.13 : 0.6;
  const player = usePlayer({ look, W, H, media, texts, accent: color, words, points, env, D, noZoom: !zoom, music, voice, level, locked: !!busy || !!stage });

  seekRef.current = player.seek;

  async function render() {
    player.setPlay(false); setErr(""); setOut(null); setProg(0); setBusy("Mixing the sound"); abort.current = new AbortController(); const t0 = performance.now();
    try { const audio = await mixdown({ D, music: await music(), musicGain: level, voice }); setBusy("Drawing every frame"); const tpl = zoom ? look : { ...look, draw: (S) => { S.noZoom = true; look.draw(S); } }; const r = await exportMp4({ tpl, format, media, texts, accent: color, bpm: look.bpm, words, points, tail: look.tail, env, D, audio, onProgress: setProg, signal: abort.current.signal }); setOut({ url: URL.createObjectURL(r.blob), mb: (r.blob.size / 1e6).toFixed(1), size: `${r.W}×${r.H}`, s: Math.round((performance.now() - t0) / 1000) }); if (r.noAudio) setNote("This browser cannot write sound into MP4. Chrome or Edge will include it."); }
    catch (e) { if (e.message !== "Stopped.") setErr(e.message || "Export failed."); } setBusy("");
  }
  const setWords = (fn) => { setOut(null); setCaps((c) => ({ ...c, [lang]: fn(c[lang] || []) })); };
  const pickField = (f) => { chosen.current = f !== "all"; setField(f); if (f !== "all") setLookId(LOOKS.find((l) => l.field === f).id); setOut(null); };
  const lines = useMemo(() => linesOf(words0, 9), [words0]), shown = LOOKS.filter((l) => field === "all" || l.field === field);
  const drop = { onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) start(f); } };
  const input = <input ref={pick} type="file" hidden accept="video/mp4,video/quicktime,video/webm" data-testid="ae-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) start(f); }} />;
  const tabs = <div className="tp-cats ae-fields" role="tablist" aria-label="Field">{[...(clip ? [] : [["all", "Let AI decide"]]), ...FIELDS].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={field === k} className={field === k ? "on" : ""} onClick={() => pickField(k)} data-testid={`ae-field-${k}`}>{l}{suggested === k && <em>AI pick</em>}</button>)}</div>;

  if (!clip) return (
    <main className="tp" data-testid="auto-edit" {...drop}>
      <header className="cu-head"><h1>Upload a talking video. Get it back edited.</h1><p>Lumio listens, writes the captions, cuts the silences and designs it for your field. You keep the last word.</p></header>
      <button type="button" className="ae-drop" onClick={() => pick.current.click()} disabled={!!stage}><b>{stage ? "Opening your video…" : "Choose a video"}</b><span>MP4, MOV or WebM, up to {MAX / 60} minutes. The video stays on your device; only its sound is sent for captions.</span></button>{input}
      {err && <p className="cu-err" role="alert">{err}</p>}
      <h2 className="ae-h2">What is it for?</h2>{tabs}
      <div className="ae-demos" key={field}>{shown.map((l) => <button key={l.id} type="button" onClick={() => { chosen.current = true; setField(l.field); setLookId(l.id); pick.current.click(); }} data-testid={`ae-demo-${l.id}`}><span className="tp-screen"><LiveTemplate tpl={l} /></span><b>{l.name}</b><p>{FIELDS.find(([k]) => k === l.field)[1]}. {l.desc}</p></button>)}</div>
    </main>
  );
  const STEPS = [["sound", "Reading the sound"], [stage?.k === "local" ? "local" : "listen", stage?.k === "local" ? "Writing captions on your device" : "Writing captions"], ["plan", "Planning the edit"]], at = STEPS.findIndex(([k]) => k === stage?.k);
  return (
    <main className="te ae" data-testid="auto-edit" {...drop}>
      <header className="te-head ae-head"><div><h1>{look.name}</h1><p>{look.desc}</p></div><button type="button" className="cu-sec" onClick={() => pick.current.click()} disabled={!!busy}>New video</button>{input}</header>
      <section className="te-stage">
        <div className="te-frame" style={{ aspectRatio: `${W}/${H}` }}>
          <canvas ref={player.ref} width={W / 2} height={H / 2} hidden={!!out} data-testid="ae-canvas" onClick={() => !busy && !stage && player.setPlay((p) => !p)} />
          {out && <video src={out.url} controls autoPlay loop playsInline data-testid="ae-result" />}
          {stage && <div className="ae-work" role="status"><ol>{STEPS.map(([k, l], i) => <li key={k} className={i < at ? "done" : i === at ? "on" : ""}>{l}{i === at && stage.p > 0 && <span>{Math.round(stage.p * 100)}%</span>}</li>)}</ol>{stage.k === "local" && <p>The free online quota is busy, so the speech model is loading here instead. About 77 MB, one time only.</p>}</div>}
          {busy && <div className="cu-busy" role="status"><b>{busy}…</b>{abort.current && busy !== "Rewriting captions" && <><i style={{ "--p": prog }} /><span>{Math.round(prog * 100)}%</span><button type="button" className="cu-stop" onClick={() => abort.current.abort()}>Stop</button></>}</div>}
        </div>
        {!out && !stage && <div className="te-transport"><button type="button" onClick={() => player.setPlay((p) => !p)} disabled={!!busy || !player.ready} aria-label={player.play ? "Pause" : "Play"} data-testid="ae-play">{player.play ? <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>}</button><input type="range" min="0" max={D} step="0.01" value={Math.min(player.t, D)} onChange={(e) => player.seek(+e.target.value)} aria-label="Timeline" disabled={!!busy} data-testid="ae-time" /><span>{mmss(Math.min(player.t, D))} / {mmss(D)}</span></div>}
        {cuts && src && cut && <Strip env={raw?.env} keeps={cuts.keeps} D={clip.D} />}
      </section>
      <aside className="te-side" aria-busy={!!stage}>
        <section><h2>Field</h2>{tabs}<div className="ae-looks">{shown.map((l) => <button key={l.id} type="button" className={l.id === lookId ? "on" : ""} aria-pressed={l.id === lookId} onClick={() => { chosen.current = true; setLookId(l.id); setAccent(null); setOut(null); }} data-testid={`ae-look-${l.id}`}><LiveTemplate tpl={l} media={clip.still} words={words.length ? words : null} texts={texts.title ? texts : null} points={texts.title ? points : null} w={270} /><span>{l.name}</span></button>)}</div></section>
        {src && <section><div className="te-row"><h2>Captions</h2><span>{src.by}</span></div>
          <div className="cu-seg te-seg" role="radiogroup" aria-label="Caption language">{LANGS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={lang === k} className={lang === k ? "on" : ""} disabled={!!busy || !!stage} onClick={() => speak(k)} data-testid={`ae-lang-${k}`}>{l}</button>)}</div>
          <p className="cu-note">Tap a word to highlight it. Edit a line to fix it.</p>
          <ol className="ae-lines" data-testid="ae-lines">{lines.map((l) => <Line key={`${lang}-${l.from}-${l.n}`} line={l} words={words0.slice(l.from, l.from + l.n)} onSeek={() => player.seek(toEdit(cuts.keeps, l.s) + 0.3)} onMark={(i) => setWords((w) => w.map((q, k) => (k === l.from + i ? { ...q, k: !q.k } : q)))} onText={(v) => setWords((w) => [...w.slice(0, l.from), ...(v.trim() ? retext(w.slice(l.from, l.from + l.n), v) : []), ...w.slice(l.from + l.n)])} />)}</ol>
          <label className="ae-hear">Captions wrong? The video is in <select value={hear} onChange={(e) => { setHear(e.target.value); start(clip.m, e.target.value); }} disabled={!!busy || !!stage} data-testid="ae-hear">{HEAR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></section>}
        <section><h2>AI edits</h2>
          <label className="te-check"><input type="checkbox" checked={cut} disabled={!src} onChange={(e) => { setCut(e.target.checked); setOut(null); }} data-testid="ae-cut" />Cut silences and fillers{cuts?.removed > 0.2 && <em>{cuts.removed.toFixed(1)}s removed</em>}</label>
          <label className="te-check"><input type="checkbox" checked={marks} onChange={(e) => { setMarks(e.target.checked); setOut(null); }} />Highlight important words</label>
          <label className="te-check"><input type="checkbox" checked={zoom} onChange={(e) => { setZoom(e.target.checked); setOut(null); }} />Zoom on important words</label></section>
        <section><h2>On-screen text</h2>{[["title", "Title"], ["kicker", "Label"], ["name", "Name or brand"], ["cta", "Closing line"]].map(([k, l]) => <label key={k} className="te-field"><span>{l}</span><input dir="auto" value={texts[k]} maxLength={90} onChange={(e) => { setTexts((x) => ({ ...x, [k]: e.target.value })); setOut(null); }} data-testid={`ae-${k}`} /></label>)}
          {pts.length > 0 && <div className="te-field"><span>Main points</span>{pts.map((p, i) => <div key={i} className="ae-point"><input dir="auto" value={p.text} maxLength={60} aria-label={`Point ${i + 1}`} onChange={(e) => setPts((q) => q.map((o, k) => (k === i ? { ...o, text: e.target.value } : o)))} /><button type="button" onClick={() => setPts((q) => q.filter((_, k) => k !== i))} aria-label="Remove point">×</button></div>)}</div>}</section>
        <section><h2>Look</h2><div className="te-colors" role="radiogroup" aria-label="Colour">{[...new Set([look.accent, ...ACCENTS])].slice(0, 8).map((c) => <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} style={{ background: c }} className={color === c ? "on" : ""} onClick={() => { setAccent(c); setOut(null); }} />)}<label className="te-custom"><input type="color" value={color} onChange={(e) => { setAccent(e.target.value); setOut(null); }} aria-label="Your brand colour" />+</label></div>
          <div className="cu-seg te-seg" role="radiogroup" aria-label="Format">{Object.keys(FORMATS).map((f) => <button key={f} type="button" role="radio" aria-checked={format === f} className={format === f ? "on" : ""} onClick={() => { setFormat(f); setOut(null); }}>{f}</button>)}</div>
          {look.music ? <label className="te-check"><input type="checkbox" checked={bed} onChange={(e) => { setBed(e.target.checked); setOut(null); }} />Soft music under the voice</label> : <p className="cu-note">This look has no music, only your voice.</p>}</section>
        {(note || err) && <p className={err ? "cu-err" : "cu-note"} role="status" data-testid="ae-note">{err || note}</p>}
        <div className="te-go">{out ? <><a className="cu-go" href={out.url} download={`lumio-${look.id}.mp4`} data-testid="ae-download">Download MP4</a><p className="cu-policy">{out.size}, {out.mb} MB, made in {out.s}s. No watermark.</p><button type="button" className="cu-sec" onClick={() => setOut(null)}>Keep editing</button></> : <><button type="button" className="cu-go" onClick={render} disabled={!!busy || !!stage || !player.ready} data-testid="ae-render">{busy ? "Working…" : "Export MP4"}</button><p className="cu-policy">1080p, no watermark, free. Rendered on your device.</p></>}</div>
      </aside>
    </main>
  );
}

function Line({ line, words, onMark, onText, onSeek }) {
  const [edit, setEdit] = useState(null);
  if (edit != null) return <li><input dir="auto" autoFocus value={edit} onChange={(e) => setEdit(e.target.value)} onBlur={() => { if (edit !== line.text) onText(edit); setEdit(null); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEdit(null); }} aria-label="Edit line" /></li>;
  return <li dir="auto"><p>{words.map((w, i) => <button key={i} type="button" className={w.k ? "k" : ""} aria-pressed={!!w.k} onClick={() => { onMark(i); onSeek(); }}>{w.w}</button>)}</p><button type="button" className="ed" onClick={() => setEdit(line.text)}>Edit</button></li>;
}
// the original recording: lime stays, dim goes
function Strip({ env, keeps, D }) {
  const ref = useRef(null);
  useEffect(() => { const c = ref.current; if (!c || !env) return; const g = c.getContext("2d"), n = 150, w = c.width / n; g.clearRect(0, 0, c.width, c.height); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * D, v = env[Math.floor(t * 50)] || 0, h = Math.max(3, v * c.height * 0.95), on = keeps.some((k) => t >= k.s && t <= k.e); g.fillStyle = on ? "#d4ff3a" : "rgba(255,255,255,.2)"; g.fillRect(i * w, (c.height - h) / 2, w * 0.55, h); } }, [env, keeps, D]);
  return <div className="ae-strip"><canvas ref={ref} width="920" height="72" aria-hidden="true" /><span>Your recording. Dim parts are cut.</span></div>;
}
