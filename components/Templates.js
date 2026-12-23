"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LiveTemplate, { planOf } from "@/components/LiveTemplate";
import { TEMPLATES, CATS, ACCENTS, byId, defaults } from "@/lib/templates/list";
import { loadFonts } from "@/lib/templates/kit";
import { FORMATS, MAX_TALK, openFile, openDemo, openVideo, openImage, makeState, paint, demoMask, getCutter, clipAudio, mixdown, exportMp4 } from "@/lib/templates/media";
import { renderTrack, findBeat } from "@/lib/templates/sound";
import { mono, energy, transcribe, spread, retext } from "@/lib/templates/captions";
import { decodeToMono } from "@/lib/engine/audio";

const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm";

export default function Templates() {
  const [id, setId] = useState(null), [cat, setCat] = useState("all"), [mine, setMine] = useState([]), [err, setErr] = useState(""), [opening, setOpening] = useState(false);
  const pick = useRef(null);
  const add = useCallback(async (files) => {
    setErr(""); setOpening(true); const ok = [];
    for (const f of [...files].slice(0, 15)) { try { ok.push(await openFile(f)); } catch (e) { setErr(`${f.name}: ${e.message}`); } }
    setMine((m) => [...m, ...ok].slice(0, 15)); setOpening(false); return ok;
  }, []);
  useEffect(() => {
    const read = () => { const t = new URLSearchParams(location.search).get("t"); setId(byId(t) ? t : null); }; read(); window.addEventListener("popstate", read);
    (async () => { const st = await import("@/lib/engine/store"); const h = await st.takeHandoff("template").catch(() => null); if (h?.files?.length) add(h.files); })();
    return () => window.removeEventListener("popstate", read);
  }, [add]);
  const go = (t) => { history.pushState(null, "", t ? `/templates?t=${t}` : "/templates"); setId(t); window.scrollTo(0, 0); };
  if (id) return <Editor key={id} tpl={byId(id)} mine={mine} setMine={setMine} add={add} opening={opening} openErr={err} go={go} />;
  const shown = TEMPLATES.filter((t) => cat === "all" || t.cat === cat);
  return (
    <main className="tp" data-testid="templates" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
      <header className="cu-head"><h1>Pick an edit. Drop in your footage.</h1><p>Every preview below is the real template, playing live. Add your photos or clips and all of them switch to yours.</p></header>
      <div className="tp-bar">
        <div className="tp-cats" role="tablist" aria-label="Template type">{CATS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={cat === k} className={cat === k ? "on" : ""} onClick={() => setCat(k)}>{l}</button>)}</div>
        <div className="tp-mine">
          {mine.length > 0 && <><span className="tp-thumbs">{mine.slice(0, 5).map((m) => <img key={m.id} src={m.thumb} alt="" />)}</span><button type="button" className="tp-link" onClick={() => setMine([])}>Clear</button></>}
          <button type="button" className="ed-go" onClick={() => pick.current.click()} disabled={opening}>{opening ? "Opening…" : mine.length ? "Add more" : "Preview with my footage"}</button>
          <input ref={pick} type="file" multiple hidden accept={ACCEPT} data-testid="tp-files" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </div>
      </div>
      {err && <p className="cu-err" role="alert">{err}</p>}
      <div className="tp-grid">
        {shown.map((t) => <a key={t.id} className="tp-card" href={`/templates?t=${t.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(t.id); }} data-testid={`tp-${t.id}`}>
          <span className="tp-screen"><LiveTemplate tpl={t} media={mine.length ? mine : null} /></span><b>{t.name}</b><p>{t.desc}</p></a>)}
      </div>
    </main>
  );
}

function Stock({ onPick, talk }) {
  const [q, setQ] = useState(""), [kind, setKind] = useState("video"), [r, setR] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/stock").then((x) => x.json()).then(setR).catch(() => {}); }, []);
  if (!r?.enabled) return null;
  const find = async (e) => { e.preventDefault(); if (!q.trim()) return; setBusy(true); try { setR(await (await fetch(`/api/stock?${new URLSearchParams({ q, kind })}`)).json()); } catch { setR({ enabled: true, items: [], error: "Stock search did not answer." }); } setBusy(false); };
  return (
    <details className="te-stock"><summary>Free stock from Pexels</summary>
      <form onSubmit={find}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="coffee, sneakers, skincare" aria-label="Search stock" data-testid="stock-q" />{!talk && <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Stock type"><option value="video">Clips</option><option value="photo">Photos</option></select>}<button type="submit" className="cu-sec" disabled={busy}>{busy ? "…" : "Search"}</button></form>
      {r.error && <p className="cu-err">{r.error}</p>}
      {r.items?.length > 0 && <div className="te-stockgrid">{r.items.map((x) => <figure key={x.id}><button type="button" onClick={() => onPick(x)} aria-label={`Add ${x.kind} by ${x.by}`}><img src={x.thumb} alt="" loading="lazy" /></button><figcaption><a href={x.page} target="_blank" rel="noreferrer">{x.by}</a></figcaption></figure>)}</div>}
      <small>Photos and videos provided by <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a></small>
    </details>
  );
}

function Editor({ tpl, mine, setMine, add, opening, openErr, go }) {
  const [demo, setDemo] = useState([]), [texts, setTexts] = useState(() => defaults(tpl)), [accent, setAccent] = useState(tpl.accent), [format, setFormat] = useState("9:16");
  const [sound, setSound] = useState("track"), [song, setSong] = useState(null), [clipOn, setClipOn] = useState(!!tpl.talk), [words, setWords] = useState(tpl.script || []), [script, setScript] = useState("");
  const [play, setPlay] = useState(false), [t, setT] = useState(0), [busy, setBusy] = useState(""), [prog, setProg] = useState(0), [out, setOut] = useState(null), [err, setErr] = useState(""), [note, setNote] = useState(""), [voice, setVoice] = useState(null), [ready, setReady] = useState(false);
  const cv = useRef(null), pick = useRef(null), songPick = useRef(null), live = useRef({ t: 0 }), abort = useRef(null), music = useRef({});
  const own = mine.length > 0, media = useMemo(() => (own ? mine.slice(0, tpl.max) : demo), [own, mine, demo, tpl]);
  useEffect(() => { let a = true; Promise.all([loadFonts(), ...tpl.demo.map((d) => openDemo(d, true).catch(() => null))]).then(([, ...m]) => { if (a) { setDemo(m.filter(Boolean)); setReady(true); } }); return () => { a = false; }; }, [tpl]);
  useEffect(() => { loadFonts(Object.values(texts).join(" ") + words.map((w) => w.w).join(" ")).then(() => { live.current.dirty = true; }); }, [texts, words]);

  const first = media[0], bpm = sound === "song" && song ? song.bpm : tpl.bpm;
  const D = useMemo(() => { if (!tpl.talk) return planOf(tpl, media.length, texts, bpm); if (!own) return planOf(tpl, 1, texts); if (first?.kind !== "video") return 8; return Math.max(1, Math.min(first.dur - first.start, MAX_TALK) - 0.05); }, [tpl, media.length, texts, bpm, own, first, first?.start]); // eslint-disable-line react-hooks/exhaustive-deps

  // speech: decode once per clip, then ask for captions
  const talkId = tpl.talk && own ? `${first?.id}:${first?.start}` : "";
  const doCaptions = useCallback(async (x) => { setNote("Writing captions from the voice…"); try { const w = await transcribe(x); setWords(w); setScript(w.map((q) => q.w).join(" ")); setNote(w.length ? "" : "No speech found in this clip. Paste a script if you want captions."); } catch (e) { setNote(e.message); } }, []);
  useEffect(() => {
    if (!tpl.talk) return; if (!own) { setWords(tpl.script); setVoice(null); setScript(tpl.script.map((w) => w.w).join(" ")); return; }
    let a = true; setWords([]); setVoice(null); setScript(""); if (first?.kind !== "video") { setNote(tpl.needsMask ? "A photo works too. Add a video with a voice to get captions." : "Add a video with a voice to get captions."); return; }
    setNote("Reading the sound…"); (async () => { const buf = await clipAudio(first); if (!a) return; if (!buf) { setNote("This clip has no sound we can read. Paste a script for captions."); return; } const x = mono(buf, first.start, Math.min(first.dur - first.start, MAX_TALK)); setVoice({ buf, x, env: energy(x) }); await doCaptions(x); })();
    return () => { a = false; };
  }, [talkId, tpl]); // eslint-disable-line react-hooks/exhaustive-deps
  // sound of the first clip for non-talking templates, only when asked for
  useEffect(() => { if (tpl.talk || !clipOn || !own || first?.kind !== "video") return; let a = true; clipAudio(first).then((b) => { if (a) { setVoice(b ? { buf: b, x: null, env: null } : null); if (!b) setNote("The first clip has no sound."); } }); return () => { a = false; }; }, [clipOn, first, own, tpl]);

  // preview state
  const [W, H] = FORMATS[format];
  const S = useMemo(() => { if (typeof document === "undefined" || !cv.current || !ready) return null; const g = cv.current.getContext("2d", { alpha: false }); return makeState({ tpl, g, W: W / 2, H: H / 2, media, texts, accent, bpm, words, env: voice?.env, D, mask: live.current.S?.mask && live.current.mk === first?.id ? live.current.S.mask : null }); }, [ready, tpl, media, texts, accent, bpm, words, voice, D, W, H, first]);
  useEffect(() => { live.current.S = S; live.current.dirty = true; if (live.current.t > D) live.current.t = 0; }, [S, D]);
  // cut-out for the preview
  useEffect(() => {
    if (!tpl.needsMask || !first || !S) return; if (!own) { live.current.S.mask = demoMask(first); live.current.mk = first.id; live.current.dirty = true; return; }
    let a = true; setNote((n) => n || "Loading the cut-out model (6 MB, first time only)…"); (async () => { try { const cut = await getCutter(); if (a) setNote((n) => (n.startsWith("Loading") ? "" : n)); let lastT = -1; while (a) { const ct = first.el.currentTime ?? 0; if (ct !== lastT || !live.current.S?.mask) { lastT = ct; const m = await cut(first); if (!a) return; const s = live.current.S; if (s) { s.mask = m; live.current.mk = first.id; live.current.dirty = true; } if (first.kind === "photo") return; } await new Promise((r) => setTimeout(r, 30)); } } catch { if (a) setNote("The cut-out model could not load, so the word stays in front."); } })(); return () => { a = false; };
  }, [tpl, first, own, !!S]); // eslint-disable-line react-hooks/exhaustive-deps

  const getMusic = useCallback(async () => { if (sound === "none") return null; if (sound === "song" && song) return song.buf; const k = `${tpl.music}-${tpl.bpm}-${Math.ceil(D)}`; return (music.current[k] ||= renderTrack(tpl.music, tpl.bpm, D)); }, [sound, song, tpl, D]);
  const level = tpl.talk ? (own && voice ? 0.16 : 0.5) : clipOn && voice ? 0.45 : 1;

  // transport: the audio clock leads, pictures follow
  useEffect(() => {
    if (!play || !S) return; let a = true, raf = 0, ac = null, base = 0, nodes = []; const L = live.current;
    const startAt = (from) => { nodes.forEach((n) => { try { n.stop(); } catch {} }); nodes = []; base = ac.currentTime - from; const go1 = (buf, gain, off, loop) => { if (!buf || off >= buf.duration) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = loop; g.gain.value = gain; s.connect(g).connect(ac.destination); s.start(0, off); nodes.push(s); }; go1(L.music, level, (sound === "song" && song ? song.offset : 0) + from, sound === "song"); if (clipOn && voice) go1(voice.buf, 1, (first?.start || 0) + from, false); };
    (async () => {
      ac = new AudioContext(); L.music = await getMusic(); if (!a) { ac.close(); return; } await ac.resume().catch(() => {}); startAt(L.t); let shown = 0;
      const loop = () => { if (!a) return; let now = ac.currentTime - base; if (now >= D) { now = 0; startAt(0); } L.t = now; paint(L.S, now); S.want.size; for (const [m, w] of L.S.want) { if (m.el.paused) m.el.play().catch(() => {}); if (Math.abs(m.el.currentTime - w) > 0.22 && !m.el.seeking) m.el.currentTime = w; } media.forEach((m) => { if (m.kind === "video" && !L.S.want.has(m) && !m.el.paused) m.el.pause(); }); if (Math.abs(now - shown) > 0.1) { shown = now; setT(now); } raf = requestAnimationFrame(loop); }; loop();
    })();
    return () => { a = false; cancelAnimationFrame(raf); nodes.forEach((n) => { try { n.stop(); } catch {} }); ac?.close().catch(() => {}); media.forEach((m) => m.el.pause?.()); };
  }, [play, S, getMusic, clipOn, voice, level]); // eslint-disable-line react-hooks/exhaustive-deps
  // paused: redraw when something changes, with every clip on its exact frame
  useEffect(() => {
    if (play || !S || busy) return; let a = true, raf = 0; const L = live.current; L.dirty = true;
    const loop = () => { if (!a) return; if (L.dirty) { L.dirty = false; paint(L.S, L.t); for (const [m, w] of L.S.want) if (Math.abs(m.el.currentTime - w) > 0.03) { m.el.addEventListener("seeked", () => { L.dirty = true; }, { once: true }); m.el.currentTime = w; } } raf = requestAnimationFrame(loop); }; loop(); return () => { a = false; cancelAnimationFrame(raf); };
  }, [play, S, busy]);
  useEffect(() => { if (S && !live.current.seen) { live.current.seen = true; live.current.t = D * tpl.poster; setT(live.current.t); live.current.dirty = true; } }, [S, D, tpl]);
  const seekTo = (v) => { const was = play; setPlay(false); live.current.t = v; live.current.dirty = true; setT(v); if (was) setTimeout(() => setPlay(true), 0); };

  async function pickSong(f) { if (!f) return; setErr(""); setNote("Finding the beat…"); try { const x = await decodeToMono(await f.arrayBuffer()), b = findBeat(x), buf = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await f.arrayBuffer()); setSong({ buf, name: f.name, ...b }); setSound("song"); setNote(tpl.talk ? "" : `Found ${Math.round(b.bpm)} BPM. The edit now follows your track.`); } catch { setErr("Could not read that audio file. Try MP3, M4A or WAV."); setNote(""); } }
  async function stock(x) { setErr(""); setNote("Opening the clip…"); try { const m = x.kind === "video" ? await openVideo(x.src) : await openImage(x.src); setMine((q) => [...q, { ...m, name: `${x.by} on Pexels` }].slice(0, 15)); setNote(""); } catch (e) { setErr(e.message); setNote(""); } }
  const move = (i, d) => setMine((m) => { const o = [...m], j = i + d; if (j < 0 || j >= o.length) return m; [o[i], o[j]] = [o[j], o[i]]; return o; });
  const startOf = (i, v) => setMine((m) => m.map((x, k) => (k === i ? { ...x, start: v } : x)));

  async function render() {
    setPlay(false); setErr(""); setOut(null); setBusy("Making the soundtrack"); setProg(0); abort.current = new AbortController(); const t0 = performance.now();
    try {
      const mus = await getMusic(), audio = await mixdown({ D, music: mus, musicGain: level, musicOffset: sound === "song" && song ? song.offset : 0, voice: clipOn && voice ? voice.buf : null, voiceStart: first?.start || 0 });
      setBusy(tpl.needsMask ? "Cutting out and drawing every frame" : "Drawing every frame"); const r = await exportMp4({ tpl, format, media, texts, accent, bpm, words, env: voice?.env, D, audio, onProgress: setProg, signal: abort.current.signal });
      setOut({ url: URL.createObjectURL(r.blob), mb: (r.blob.size / 1e6).toFixed(1), size: `${r.W}×${r.H}`, s: Math.round((performance.now() - t0) / 1000) }); if (r.noAudio) setNote("This browser cannot write sound into MP4, so the video is silent. Chrome or Edge will include it."); else if (r.cutErr) setNote("The cut-out model could not load, so the word stays in front.");
    } catch (e) { if (e.message !== "Stopped.") setErr(e.message || "Export failed."); }
    setBusy("");
  }
  const short = own && mine.length < tpl.min;
  return (
    <main className="te" data-testid="template-editor" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
      <header className="te-head"><button type="button" className="tp-link" onClick={() => go(null)}>← All templates</button><h1>{tpl.name}</h1><p>{tpl.desc}</p></header>
      <section className="te-stage">
        <div className="te-frame" style={{ aspectRatio: `${W}/${H}` }}>
          <canvas ref={cv} width={W / 2} height={H / 2} hidden={!!out} data-testid="te-canvas" onClick={() => !busy && setPlay((p) => !p)} />
          {out && <video src={out.url} controls autoPlay loop playsInline data-testid="te-result" />}
          {!ready && <div className="cu-busy"><b>Loading the template…</b></div>}
          {busy && <div className="cu-busy" role="status"><b>{busy}…</b><i style={{ "--p": prog }} /><span>{Math.round(prog * 100)}%</span><button type="button" className="cu-stop" onClick={() => abort.current?.abort()}>Stop</button></div>}
        </div>
        {!out && <div className="te-transport"><button type="button" onClick={() => setPlay((p) => !p)} disabled={!!busy || !S} aria-label={play ? "Pause" : "Play"} data-testid="te-play">{play ? <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" /></svg>}</button><input type="range" min="0" max={D} step="0.01" value={Math.min(t, D)} onChange={(e) => seekTo(+e.target.value)} aria-label="Timeline" disabled={!!busy} /><span>{mmss(Math.min(t, D))} / {mmss(D)}</span></div>}
      </section>
      <aside className="te-side">
        <section><div className="te-row"><h2>Footage</h2><span>{tpl.max === 1 ? "1 clip or photo" : `${tpl.min} to ${tpl.max} photos or clips`}</span></div>
          <button type="button" className="te-drop" onClick={() => pick.current.click()} disabled={opening}><b>{opening ? "Opening…" : own ? (tpl.max === 1 ? "Replace" : "Add more") : tpl.max === 1 ? "Add your clip or photo" : "Add your photos or clips"}</b><span>{own ? "Stays on your device" : "Showing sample footage. Yours stays on your device."}</span></button>
          <input ref={pick} type="file" hidden multiple={tpl.max > 1} accept={ACCEPT} data-testid="te-files" onChange={async (e) => { const fs = [...e.target.files]; e.target.value = ""; if (tpl.max === 1) setMine([]); await add(fs); }} />
          {own && <ol className="te-media">{media.map((m, i) => <li key={m.id}><img src={m.thumb} alt="" /><div><b>{m.name || `Item ${i + 1}`}</b>{m.kind === "video" && m.dur > 1.5 ? <label><span>Start {m.start.toFixed(1)}s</span><input type="range" min="0" max={Math.max(0.1, m.dur - 1)} step="0.1" value={m.start} onChange={(e) => startOf(i, +e.target.value)} /></label> : <span>{m.kind === "photo" ? "Photo" : "Clip"}</span>}</div>{media.length > 1 && <button type="button" onClick={() => move(i, -1)} disabled={!i} aria-label="Move earlier">↑</button>}<button type="button" onClick={() => setMine((q) => q.filter((x) => x.id !== m.id))} aria-label="Remove">×</button></li>)}</ol>}
          {short && <p className="cu-note">This edit looks best with {tpl.min} or more. We repeat what you have until then.</p>}{own && mine.length > tpl.max && <p className="cu-note">Using the first {tpl.max}.</p>}
          <Stock onPick={stock} talk={tpl.talk} />
        </section>
        {tpl.talk && <section><div className="te-row"><h2>Captions</h2>{voice?.x && <button type="button" className="tp-link" onClick={() => doCaptions(voice.x)}>Listen again</button>}</div>
          <textarea rows={4} value={script} disabled={!own} onChange={(e) => { const v = e.target.value; setScript(v); setWords((w) => (w.length ? retext(w, v) : spread(v, voice?.x, D))); }} placeholder="Captions appear here. Fix any word, or paste your script." aria-label="Captions" data-testid="te-script" /></section>}
        {tpl.fields.length > 0 && <section><h2>Words</h2>{tpl.fields.map((f) => <label key={f.k} className="te-field"><span>{f.label}</span><input value={texts[f.k]} maxLength={140} onChange={(e) => setTexts((x) => ({ ...x, [f.k]: e.target.value }))} data-testid={`te-${f.k}`} /></label>)}</section>}
        <section><h2>Look</h2><div className="te-colors" role="radiogroup" aria-label="Colour">{[...new Set([tpl.accent, ...ACCENTS])].map((c) => <button key={c} type="button" role="radio" aria-checked={accent === c} aria-label={c} style={{ background: c }} className={accent === c ? "on" : ""} onClick={() => setAccent(c)} />)}<label className="te-custom" title="Your brand colour"><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} aria-label="Your brand colour" />+</label></div>
          <div className="cu-seg te-seg" role="radiogroup" aria-label="Format">{Object.keys(FORMATS).map((f) => <button key={f} type="button" role="radio" aria-checked={format === f} className={format === f ? "on" : ""} onClick={() => setFormat(f)} data-testid={`te-f-${f.replace(":", "")}`}>{f}</button>)}</div></section>
        <section><h2>Sound</h2><div className="cu-seg te-seg">{[["track", "Editside track"], ["song", song ? "My track" : "Upload track"], ["none", "No music"]].map(([k, l]) => <button key={k} type="button" aria-pressed={sound === k} className={sound === k ? "on" : ""} onClick={() => (k === "song" && !song ? songPick.current.click() : setSound(k))}>{l}</button>)}</div>
          <input ref={songPick} type="file" accept="audio/*" hidden data-testid="te-song" onChange={(e) => { pickSong(e.target.files?.[0]); e.target.value = ""; }} />
          {sound === "song" && song && <p className="cu-note">{song.name}, {Math.round(song.bpm)} BPM. <button type="button" className="tp-link" onClick={() => songPick.current.click()}>Change</button></p>}
          {own && first?.kind === "video" && <label className="te-check"><input type="checkbox" checked={clipOn} onChange={(e) => setClipOn(e.target.checked)} />{tpl.talk ? "Keep the voice" : "Keep the sound of the first clip"}</label>}</section>
        {(note || err || openErr) && <p className={err || openErr ? "cu-err" : "cu-note"} role="status" data-testid="te-note">{err || openErr || note}</p>}
        <div className="te-go">{out ? <><a className="cu-go" href={out.url} download={`editside-${tpl.id}.mp4`} data-testid="te-download">Download MP4</a><p className="cu-policy">{out.size}, {out.mb} MB, made in {out.s}s. No watermark.</p><button type="button" className="cu-sec" onClick={() => setOut(null)}>Keep editing</button></> : <><button type="button" className="cu-go" onClick={render} disabled={!!busy || !S} data-testid="te-render">{busy ? "Exporting…" : "Export MP4"}</button><p className="cu-policy">1080p, no watermark, free. Rendered on your device. Use footage and music you have the rights to.</p></>}</div>
      </aside>
      <section className="te-more"><h2>Same footage, another edit</h2><div>{TEMPLATES.filter((x) => x.id !== tpl.id).map((x) => <button key={x.id} type="button" onClick={() => go(x.id)}><LiveTemplate tpl={x} media={own ? mine : null} still w={180} /><span>{x.name}</span></button>)}</div></section>
    </main>
  );
}
