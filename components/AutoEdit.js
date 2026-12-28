"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LiveTemplate from "@/components/LiveTemplate";
import { usePlayer } from "@/components/usePlayer";
import { LOOKS, FIELDS, lookById } from "@/lib/templates/fields";
import { STYLES, GROUPS, styleById, placed, card } from "@/lib/templates/capstyles";
import { ACCENTS } from "@/lib/templates/list";
import { loadFonts } from "@/lib/templates/kit";
import { FORMATS, openFile, clipAudio, mixdown, exportMp4 } from "@/lib/templates/media";
import { renderTrack } from "@/lib/templates/sound";
import { mono, retext, spread } from "@/lib/templates/captions";
import { listen, loudness } from "@/lib/auto/listen";
import { plan, lengthOf, toSource, moveWords, toEdit, linesOf, rewrite, markKeys, plainPlan } from "@/lib/auto/edit";
import { hasAudio } from "@/lib/templates/reader";
import { SR } from "@/lib/engine/audio";

const MAX = 180, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const LANGS = [["original", "Spoken"], ["roman", "Roman Urdu"], ["urdu", "اردو"], ["english", "English"]];
const HEAR = [["", "Detect"], ["ur", "Urdu"], ["en", "English"], ["hi", "Hindi"], ["pa", "Punjabi"], ["ar", "Arabic"]];
const CARDS = Object.fromEntries(STYLES.map((s) => [s.id, card(s)])), PLACES = [["Top", 0.16], ["Middle", 0.5], ["Bottom", 0.78]], SIZES = [["Small", 0.78], ["Medium", 1], ["Large", 1.28]];
// keep the visitor's own shape: short side 720 to 1080, long side at most 1920
const own = (m) => { const a = Math.min(m.w, m.h), k = Math.min(Math.min(1080, Math.max(720, a)) / a, 1920 / Math.max(m.w, m.h)); return [m.w, m.h].map((v) => Math.round((v * k) / 2) * 2); };
const T0 = { kicker: "", title: "", name: "", cta: "" }, EMPTY = [];
const ask = async (body) => { const r = await fetch("/api/edit-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "The AI did not answer."); return j; };

export default function AutoEdit() {
  const [clip, setClip] = useState(null), [stage, setStage] = useState(null), [err, setErr] = useState(""), [note, setNote] = useState(""), [field, setField] = useState("all"), [suggested, setSuggested] = useState(null), [lookId, setLookId] = useState("big-news"), [hear, setHear] = useState("");
  const [src, setSrc] = useState(null);                 // { words, by } in source time, as heard
  const [caps, setCaps] = useState({});                 // caption versions by language, source time
  const [lang, setLang] = useState("original"), [texts, setTexts] = useState(T0), [pts, setPts] = useState(EMPTY), [cut, setCut] = useState(false), [zoom, setZoom] = useState(true), [marks, setMarks] = useState(true);
  const [accent, setAccent] = useState(null), [format, setFormat] = useState("source"), [bed, setBed] = useState(true), [busy, setBusy] = useState(""), [prog, setProg] = useState(0), [out, setOut] = useState(null), [raw, setRaw] = useState(null);
  const [mode, setMode] = useState("captions"), [styleId, setStyleId] = useState("pop"), [group, setGroup] = useState("all"), [posY, setPosY] = useState(null), [size, setSize] = useState(1), [typed, setTyped] = useState("");
  const seekRef = useRef(null), pick = useRef(null), abort = useRef(null), run = useRef(0), tracks = useRef({}), chosen = useRef(false), modeRef = useRef(mode); modeRef.current = mode;
  const caption = mode === "captions", base = caption ? styleById(styleId) : lookById(lookId), y = posY ?? (caption && format === "source" && clip && clip.m.w > clip.m.h ? Math.max(0.8, base.y) : base.y), look = useMemo(() => (caption ? placed(base, y, size) : base), [caption, base, y, size]), color = accent || look.accent, words0 = caps[lang] || EMPTY;

  const fresh = () => { setErr(""); setNote(""); setOut(null); setCaps({}); setSrc(null); setTexts(T0); setPts(EMPTY); setRaw(null); setSuggested(null); setLang("original"); setTyped(""); };
  const switchMode = (m) => { if (m === mode) return; setMode(m); setOut(null); setAccent(null); setCut(m === "design"); setFormat(m === "design" ? "9:16" : "source"); };
  useEffect(() => { if (new URLSearchParams(window.location.search).get("mode") === "design") switchMode("design"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const applyPlan = useCallback((p, lines) => { setTexts({ kicker: p.kicker, title: p.title, name: p.name, cta: p.cta || "Follow for more" }); setPts(p.points.map((q) => ({ text: q.text, s: lines[q.line].s }))); }, []);

  async function start(file, language = hear) {
    const id = ++run.current, live = () => id === run.current; fresh(); setStage({ k: "open" });
    try {
      const m = file.el ? file : await openFile(file); if (!live()) return; if (m.kind !== "video") throw new Error("Pick a video. For photos, use Templates.");
      const D = Math.min(m.dur, MAX), c = document.createElement("canvas"); c.width = 540; c.height = Math.round((540 * m.h) / m.w); c.getContext("2d").drawImage(m.el, 0, 0, c.width, c.height); setClip({ m, D, still: [{ id: `s${m.id}`, kind: "photo", el: c, w: c.width, h: c.height }] });
      if (m.dur > MAX + 1) setNote(`Using the first ${MAX / 60} minutes.`);
      setStage({ k: "sound" }); const buf = await clipAudio(m); if (!live()) return; if (!buf) { setStage(null); setRaw({ buf: null, env: null }); if (!chosen.current) setField("vlog"), setLookId("camcorder"); setNote(m.file && (await hasAudio(m.file)) ? "This browser cannot read the sound in this file. Save it as MP4 with AAC sound and try again." : "This video has no sound. Type your words below to put them on screen."); return; }
      const x = mono(buf, 0, D), env = loudness(x); setRaw({ buf, env });
      setStage({ k: "listen" }); let got; try { got = await listen(x, env, { language, onStage: (k, p) => live() && setStage({ k: k === "local" ? "local" : "listen", p }) }); } catch { if (live()) { setStage(null); setErr("Automatic captions are not available right now. Your video is still here: try again, or type the words below."); } return; } if (!live()) return; const { words, by } = got;
      if (!words.length) { setStage(null); if (!chosen.current) setField("vlog"), setLookId("camcorder"); setNote("We could not hear any speech. Choose the spoken language and try again, or type the words below."); return; }
      setSrc({ words, by }); const plainWords = markKeys(words, plainPlan(linesOf(words)).keys), quick = modeRef.current === "captions"; if (quick) { setCaps({ original: plainWords }); setStage(null); seekRef.current?.(Math.min(words[0].e + 0.1, D)); } else setStage({ k: "plan" }); const lines = linesOf(words); let p; try { p = await ask({ mode: "plan", lines: lines.map((l) => l.text), to: "original" }); } catch { p = plainPlan(lines); if (!quick) setNote("The free AI writers are busy, so the title is taken from your first words. Change it below."); } if (!live()) return;
      setCaps((c) => (quick ? { ...c, original: c.original === plainWords ? markKeys(words, p.keys) : c.original } : { original: markKeys(words, p.keys) })); applyPlan(p, lines); setSuggested(p.field); if (!chosen.current) { setField(p.field); setLookId(LOOKS.find((l) => l.field === p.field).id); } if (!quick) { setStage(null); seekRef.current?.(2.7); }
    } catch (e) { if (live()) { setErr(e.message || "That video could not be read."); setStage(null); if (!file.el) setClip(null); } }
  }
  function applyTyped() {
    if (!typed.trim() || !clip) return; const ws = spread(typed, raw?.buf ? mono(raw.buf, 0, clip.D) : null, clip.D), lines = linesOf(ws), p = plainPlan(lines); setErr(""); setNote("Your words are spread over the speech. Tap a line to edit it."); setSrc({ words: ws, by: "Your text" }); setCaps({ original: markKeys(ws, p.keys) }); setLang("original"); applyPlan(p, lines); setTimeout(() => seekRef.current?.(Math.min(ws[0].e + 0.1, clip.D)), 60);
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
  const env = useMemo(() => { if (!raw?.env || !cuts) return null; const n = Math.max(400, Math.round(D * 25)), o = []; for (let i = 0; i < n; i++) { const t = (i / n) * D; o.push(t < speech ? raw.env[Math.floor(toSource(cuts.keeps, t) * 50)] || 0 : 0); } return o; }, [raw, cuts, D, speech]);
  useEffect(() => { loadFonts([...Object.values(texts), ...words0.slice(0, 40).map((w) => w.w)].join(" ")).then(() => player.refresh()); }, [texts, words0]); // eslint-disable-line react-hooks/exhaustive-deps
  const music = useCallback(async () => { if (!bed || !look.music) return null; const k = `${look.music}-${look.bpm}-${Math.ceil(D)}`; return (tracks.current[k] ||= renderTrack(look.music, look.bpm, D)); }, [bed, look, D]);
  const [W, H] = useMemo(() => (format === "source" ? (clip ? own(clip.m) : FORMATS["9:16"]) : FORMATS[format]), [format, clip]), native = caption && !!cuts && cuts.keeps.length === 1 && cuts.keeps[0].s === 0, level = voice ? 0.13 : 0.6;
  const player = usePlayer({ look, W, H, media, texts, accent: color, words, points, env, D, noZoom: !zoom, music, voice, level, locked: !!busy || !!stage, native });

  seekRef.current = player.seek;

  async function render() {
    player.setPlay(false); setErr(""); setOut(null); setProg(0); setBusy("Mixing the sound"); abort.current = new AbortController(); const t0 = performance.now();
    try { await loadFonts([...Object.values(texts), ...words0.map((w) => w.w)].join(" ")); const audio = await mixdown({ D, music: await music(), musicGain: level, voice }); setBusy("Drawing every frame"); const tpl = zoom ? look : { ...look, draw: (S) => { S.noZoom = true; look.draw(S); } }; const r = await exportMp4({ tpl, format, size: [W, H], media, texts, accent: color, bpm: look.bpm, words, points, tail: look.tail, env, D, audio, onProgress: setProg, signal: abort.current.signal }); setOut({ url: URL.createObjectURL(r.blob), mb: (r.blob.size / 1e6).toFixed(1), size: `${r.W}×${r.H}`, s: Math.round((performance.now() - t0) / 1000) }); if (r.noAudio) setNote("This browser cannot write sound into MP4. Chrome or Edge will include it."); }
    catch (e) { if (e.message !== "Stopped.") setErr(e.message || "Export failed."); } setBusy("");
  }
  const setWords = (fn) => { setOut(null); setCaps((c) => ({ ...c, [lang]: fn(c[lang] || []) })); };
  const pickField = (f) => { chosen.current = f !== "all"; setField(f); if (f !== "all") setLookId(LOOKS.find((l) => l.field === f).id); setOut(null); };
  const lines = useMemo(() => linesOf(words0, 9), [words0]), shown = LOOKS.filter((l) => field === "all" || l.field === field);
  const chooseStyle = (id) => { setStyleId(id); setAccent(null); setPosY(null); setOut(null); if (clip && words0.length && !stage && !busy) player.setPlay(true); };
  const styles = STYLES.filter((x) => group === "all" || x.group === group), grab = useRef(null);
  const modes = <div className="cu-seg te-seg ae-mode" role="radiogroup" aria-label="What to make">{[["captions", "Captions only"], ["design", "Full design"]].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} className={mode === k ? "on" : ""} disabled={!!busy || !!stage} onClick={() => switchMode(k)} data-testid={`ae-mode-${k}`}>{l}</button>)}</div>;
  const groups = <div className="tp-cats ae-fields" role="tablist" aria-label="Style group">{GROUPS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={group === k} className={group === k ? "on" : ""} onClick={() => setGroup(k)}>{l}</button>)}</div>;
  const spoken = (id) => <select id={id} value={hear} onChange={(e) => { setHear(e.target.value); if (clip) start(clip.m, e.target.value); }} disabled={!!busy || !!stage} data-testid="ae-hear">{HEAR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  // drag the words up or down with the mouse; a plain click plays
  const hold = { onPointerDown: (e) => { grab.current = { y: e.clientY, moved: false }; if (caption && e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId); }, onPointerMove: (e) => { const q = grab.current; if (!q || !caption || e.pointerType !== "mouse" || busy || stage) return; if (Math.abs(e.clientY - q.y) > 6) q.moved = true; if (q.moved) { const b = e.currentTarget.getBoundingClientRect(); setPosY(Math.min(0.94, Math.max(0.06, (e.clientY - b.top) / b.height))); } }, onPointerUp: () => { const q = grab.current; grab.current = null; if (q && !q.moved && !busy && !stage) player.setPlay((p) => !p); }, onPointerCancel: () => { grab.current = null; } };
  useEffect(() => { import("@/lib/engine/store").then((m) => m.takeHandoff("captions")).then((h) => { if (h?.files?.[0]) start(h.files[0]); }).catch(() => {}); }, []); // a video picked on the start page
  const drop = { onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) start(f); } };
  const input = <input ref={pick} type="file" hidden accept="video/mp4,video/quicktime,video/webm" data-testid="ae-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) start(f); }} />;
  const tabs = <div className="tp-cats ae-fields" role="tablist" aria-label="Field">{[...(clip ? [] : [["all", "Let AI decide"]]), ...FIELDS].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={field === k} className={field === k ? "on" : ""} onClick={() => pickField(k)} data-testid={`ae-field-${k}`}>{l}{suggested === k && <em>AI pick</em>}</button>)}</div>;

  if (!clip) return (
    <main className="tp" data-testid="auto-edit" {...drop}>
      <header className="cu-head"><h1>{caption ? "Add captions to a video" : "Edit a talking video"}</h1><p>{caption ? "Your video and your voice stay exactly as they are. Editside hears every word and animates it in the style you pick." : "Editside listens, writes the captions, cuts the silences and designs it for your field. You keep the last word."}</p></header>
      {modes}
      <button type="button" className="ae-drop" onClick={() => pick.current.click()} disabled={!!stage}><i className="dz" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V5 M7 9.5L12 4.5l5 5 M5 19.5h14" /></svg></i><b>{stage ? "Opening your video…" : "Choose a video"}</b><span>MP4, MOV or WebM, up to {MAX / 60} minutes. The video stays on your device; only its sound is sent for captions.</span></button>{input}
      <p className="ae-hear ae-hear0"><label htmlFor="ae-h0">Spoken language</label> {spoken("ae-h0")}</p>
      {err && <p className="cu-err" role="alert">{err}</p>}
      {caption && <><h2 className="ae-h2">Pick a caption style</h2>{groups}<div className="ae-demos ae-caps">{styles.map((l) => <button key={l.id} type="button" className={l.id === styleId ? "on" : ""} onClick={() => { setStyleId(l.id); pick.current.click(); }} data-testid={`ae-demo-${l.id}`}><span className="tp-screen"><LiveTemplate tpl={CARDS[l.id]} ratio={5 / 4} w={300} /></span><b>{l.name}</b><p>{l.desc}</p></button>)}</div></>}
      {!caption && <><h2 className="ae-h2">What is it for?</h2>{tabs}
      <div className="ae-demos" key={field}>{shown.map((l) => <button key={l.id} type="button" onClick={() => { chosen.current = true; setField(l.field); setLookId(l.id); pick.current.click(); }} data-testid={`ae-demo-${l.id}`}><span className="tp-screen"><LiveTemplate tpl={l} /></span><b>{l.name}</b><p>{FIELDS.find(([k]) => k === l.field)[1]}. {l.desc}</p></button>)}</div></>}
    </main>
  );
  const STEPS = [["sound", "Reading the sound"], [stage?.k === "local" ? "local" : "listen", stage?.k === "local" ? "Writing captions on your device" : "Writing captions"], ["plan", "Planning the edit"]], at = STEPS.findIndex(([k]) => k === stage?.k);
  return (
    <main className="te ae" data-testid="auto-edit" {...drop}>
      <header className="te-head ae-head"><div><h1>{base.name}</h1><p>{base.desc}</p></div><button type="button" className="cu-sec" onClick={() => pick.current.click()} disabled={!!busy}>New video</button>{input}</header>
      <section className="te-stage">
        <div className="te-frame" style={{ aspectRatio: `${W}/${H}`, ...(W > H ? { width: "100%", height: "auto" } : {}) }}>
          <canvas ref={player.ref} width={W / 2} height={H / 2} hidden={!!out} data-testid="ae-canvas" className={caption ? "drag" : ""} {...hold} />
          {out && <video src={out.url} controls autoPlay loop playsInline data-testid="ae-result" />}
          {stage && <div className="ae-work" role="status"><ol>{STEPS.slice(0, caption ? 2 : 3).map(([k, l], i) => <li key={k} className={i < at ? "done" : i === at ? "on" : ""}>{l}{i === at && stage.p > 0 && <span>{Math.round(stage.p * 100)}%</span>}</li>)}</ol>{stage.k === "local" && <p>The free online quota is busy, so the speech model is loading here instead. About 77 MB, one time only.</p>}</div>}
          {busy && <div className="cu-busy" role="status"><b>{busy}…</b>{abort.current && busy !== "Rewriting captions" && <><i style={{ "--p": prog }} /><span>{Math.round(prog * 100)}%</span><button type="button" className="cu-stop" onClick={() => abort.current.abort()}>Stop</button></>}</div>}
        </div>
        {!out && !stage && <div className="te-transport"><button type="button" onClick={() => player.setPlay((p) => !p)} disabled={!!busy || !player.ready} aria-label={player.play ? "Pause" : "Play"} data-testid="ae-play">{player.play ? <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>}</button><input type="range" min="0" max={D} step="0.01" value={Math.min(player.t, D)} onChange={(e) => player.seek(+e.target.value)} aria-label="Timeline" disabled={!!busy} data-testid="ae-time" /><span>{mmss(Math.min(player.t, D))} / {mmss(D)}</span></div>}
        {cuts && src && cut && <Strip env={raw?.env} keeps={cuts.keeps} D={clip.D} />}
        {(note || err) && <p className={err ? "cu-err" : "cu-note"} role="status" data-testid="ae-note">{err || note}</p>}
        <div className="te-go">{out ? <><a className="cu-go" href={out.url} download={`editside-${base.id}.mp4`} data-testid="ae-download">Download MP4</a><p className="cu-policy">{out.size}, {out.mb} MB, made in {out.s}s. No watermark.</p><button type="button" className="cu-sec" onClick={() => setOut(null)}>Keep editing</button></> : <><button type="button" className="cu-go" onClick={render} disabled={!!busy || !!stage || !player.ready} data-testid="ae-render">{busy ? "Working…" : "Export MP4"}</button><p className="cu-policy">{caption ? `${W}×${H}` : "1080p"}, no watermark, free. Made on your device.</p></>}</div>
      </section>
      <aside className="te-side" aria-busy={!!stage}>
        {modes}
        {caption && <section><h2>Caption style</h2>{groups}<div className="ae-looks ae-styles">{styles.map((l) => <button key={l.id} type="button" className={l.id === styleId ? "on" : ""} aria-pressed={l.id === styleId} onClick={() => chooseStyle(l.id)} data-testid={`ae-style-${l.id}`}><LiveTemplate tpl={CARDS[l.id]} media={clip.still} words={words.length ? words : null} ratio={1} w={220} /><span>{l.name}</span></button>)}</div></section>}
        {caption && <section><h2>Position and size</h2><div className="cu-seg te-seg" role="radiogroup" aria-label="Position">{PLACES.map(([l, v]) => <button key={l} type="button" role="radio" aria-checked={Math.abs(y - v) < 0.06} className={Math.abs(y - v) < 0.06 ? "on" : ""} onClick={() => { setPosY(v); setOut(null); }} data-testid={`ae-pos-${l}`}>{l}</button>)}</div><div className="cu-seg te-seg" role="radiogroup" aria-label="Size">{SIZES.map(([l, v]) => <button key={l} type="button" role="radio" aria-checked={size === v} className={size === v ? "on" : ""} onClick={() => { setSize(v); setOut(null); }}>{l}</button>)}</div><p className="cu-note">On a computer you can also drag the words on the video.</p></section>}
        {!src && !stage && <section><h2>Type the words</h2><textarea dir="auto" rows="4" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Write what is said in the video" aria-label="What is said in the video" data-testid="ae-typed" /><button type="button" className="cu-sec" onClick={applyTyped} disabled={!typed.trim()} data-testid="ae-use-typed">Add these captions</button><p className="ae-hear"><label htmlFor="ae-h1">Or listen again in</label> {spoken("ae-h1")}</p></section>}
        {!caption && <section><h2>Field</h2>{tabs}<div className="ae-looks">{shown.map((l) => <button key={l.id} type="button" className={l.id === lookId ? "on" : ""} aria-pressed={l.id === lookId} onClick={() => { chosen.current = true; setLookId(l.id); setAccent(null); setOut(null); }} data-testid={`ae-look-${l.id}`}><LiveTemplate tpl={l} media={clip.still} words={words.length ? words : null} texts={texts.title ? texts : null} points={texts.title ? points : null} w={270} /><span>{l.name}</span></button>)}</div></section>}
        {src && <section><div className="te-row"><h2>Captions</h2></div>
          <div className="cu-seg te-seg" role="radiogroup" aria-label="Caption language">{LANGS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={lang === k} className={lang === k ? "on" : ""} disabled={!!busy || !!stage} onClick={() => speak(k)} data-testid={`ae-lang-${k}`}>{l}</button>)}</div>
          <p className="cu-note">Tap a word to highlight it. Edit a line to fix it.</p>
          <ol className="ae-lines" data-testid="ae-lines">{lines.map((l) => <Line key={`${lang}-${l.from}-${l.n}`} line={l} words={words0.slice(l.from, l.from + l.n)} onSeek={() => player.seek(toEdit(cuts.keeps, l.s) + 0.3)} onMark={(i) => setWords((w) => w.map((q, k) => (k === l.from + i ? { ...q, k: !q.k } : q)))} onText={(v) => setWords((w) => [...w.slice(0, l.from), ...(v.trim() ? retext(w.slice(l.from, l.from + l.n), v) : []), ...w.slice(l.from + l.n)])} />)}</ol>
          <p className="ae-hear"><label htmlFor="ae-h2">Captions wrong? The video is in</label> {spoken("ae-h2")}</p></section>}
        <section><h2>AI edits</h2>
          <label className="te-check"><input type="checkbox" checked={cut} disabled={!src} onChange={(e) => { setCut(e.target.checked); setOut(null); }} data-testid="ae-cut" />Cut silences and fillers{cuts?.removed > 0.2 && <em>{cuts.removed.toFixed(1)}s removed</em>}</label>
          <label className="te-check"><input type="checkbox" checked={marks} onChange={(e) => { setMarks(e.target.checked); setOut(null); }} />Highlight important words</label>
          {!caption && <label className="te-check"><input type="checkbox" checked={zoom} onChange={(e) => { setZoom(e.target.checked); setOut(null); }} />Zoom on important words</label>}</section>
        {!caption && <section><h2>On-screen text</h2>{[["title", "Title"], ["kicker", "Label"], ["name", "Name or brand"], ["cta", "Closing line"]].map(([k, l]) => <label key={k} className="te-field"><span>{l}</span><input dir="auto" value={texts[k]} maxLength={90} onChange={(e) => { setTexts((x) => ({ ...x, [k]: e.target.value })); setOut(null); }} data-testid={`ae-${k}`} /></label>)}
          {pts.length > 0 && <div className="te-field"><span>Main points</span>{pts.map((p, i) => <div key={i} className="ae-point"><input dir="auto" value={p.text} maxLength={60} aria-label={`Point ${i + 1}`} onChange={(e) => setPts((q) => q.map((o, k) => (k === i ? { ...o, text: e.target.value } : o)))} /><button type="button" onClick={() => setPts((q) => q.filter((_, k) => k !== i))} aria-label="Remove point">×</button></div>)}</div>}</section>}
        <section><h2>{caption ? "Colour and shape" : "Look"}</h2><div className="te-colors" role="radiogroup" aria-label="Colour">{[...new Set([look.accent, ...ACCENTS])].slice(0, 8).map((c) => <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} style={{ background: c }} className={color === c ? "on" : ""} onClick={() => { setAccent(c); setOut(null); }} />)}<label className="te-custom"><input type="color" value={color} onChange={(e) => { setAccent(e.target.value); setOut(null); }} aria-label="Your brand colour" />+</label></div>
          <div className="cu-seg te-seg" role="radiogroup" aria-label="Format">{[...(caption ? ["source"] : []), ...Object.keys(FORMATS)].map((f) => <button key={f} type="button" role="radio" aria-checked={format === f} className={format === f ? "on" : ""} onClick={() => { setFormat(f); setOut(null); }} data-testid={`ae-f-${f}`}>{f === "source" ? "Original" : f}</button>)}</div>
          {caption ? <p className="cu-note">No music is added. Only your own sound.</p> : look.music ? <label className="te-check"><input type="checkbox" checked={bed} onChange={(e) => { setBed(e.target.checked); setOut(null); }} />Soft music under the voice</label> : <p className="cu-note">This look has no music, only your voice.</p>}</section>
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
