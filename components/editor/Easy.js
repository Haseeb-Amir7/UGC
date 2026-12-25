"use client";
import "./shelf.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Mini from "./Mini";
import { sample } from "./Panels";
import { MONTAGE, dress } from "@/lib/editor/montage";
import { SCENES, sceneById, applyScene } from "@/lib/editor/scenes";
import { MUSIC } from "@/lib/editor/sound";
import { renderTrack } from "@/lib/templates/sound";
import { findSongs } from "@/lib/editor/song";

/* One box for everything: attach, type, send. Used on the first screen and inside the chat. */
const Pill = ({ icon, label, name, onClick, onClear, busy, big, id }) => <span className={`cz-pill ${name ? "on" : ""}`}><button type="button" onClick={onClick} disabled={busy} title={label} data-testid={id}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d={icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>{name ? <b>{name}</b> : big ? label : <span className="sr">{label}</span>}</button>{name && <button type="button" className="x" onClick={onClear} aria-label={`Remove ${label}`}>×</button>}</span>;
const NOTE = "M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z", MIC = "M12 4a2.5 2.5 0 012.5 2.5v5a2.5 2.5 0 01-5 0v-5A2.5 2.5 0 0112 4zM6.5 11.5a5.5 5.5 0 0011 0M12 17v3";
export function Composer({ song, onSong, onSongClear, voice, onVoice, big, value, onChange, files, onFiles, onSend, busy, placeholder, children }) {
  const mic = useRef(null), pick = useRef(null), area = useRef(null), [urls, setUrls] = useState([]);
  useEffect(() => { const L = files.map((f) => URL.createObjectURL(f)); setUrls(L); return () => L.forEach((u) => URL.revokeObjectURL(u)); }, [files]);
  useEffect(() => { const e = area.current; if (!e) return; e.style.height = "0px"; e.style.height = `${Math.min(big ? 220 : 150, Math.max(big ? (innerWidth < 560 ? 112 : 84) : 48, e.scrollHeight))}px`; }, [value, big]);
  const ready = (value.trim() || files.length || (!big && voice)) && !busy;
  return <form className={`cz ${big ? "big" : ""}`} onSubmit={(e) => { e.preventDefault(); if (ready) onSend(); }}>
    {files.length > 0 && <ul className="cz-files">{files.map((f, i) => <li key={`${f.name}${i}`}>{f.type.startsWith("video/") ? <video src={urls[i]} muted playsInline preload="metadata" /> : <img src={urls[i]} alt="" />}<button type="button" onClick={() => onFiles(files.filter((_, k) => k !== i))} aria-label={`Remove ${f.name}`}>×</button></li>)}</ul>}
    <textarea ref={area} dir="auto" rows="1" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }} placeholder={placeholder} aria-label="Describe your video" data-testid={big ? "ve-want" : "ve-ask"} />
    <div className="cz-row"><button type="button" className="cz-add" onClick={() => pick.current.click()} disabled={busy} data-testid="cz-add"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>{big ? "Photo or video" : <span className="sr">Add photo or video</span>}</button>{onSong && <Pill big={big} icon={NOTE} label="Song" name={song} busy={busy} onClick={onSong} onClear={onSongClear} id={big ? "cz-song" : "cz-song2"} />}{onVoice && <Pill big={big} icon={MIC} label="Voice" name={voice?.name} busy={busy} onClick={() => mic.current.click()} onClear={() => onVoice(null)} id={big ? "cz-voice" : "cz-voice2"} />}{children}<span /><button type="submit" className="cz-go" disabled={!ready} aria-label="Create" data-testid={big ? "ve-go" : "ve-send"}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 19V5m0 0l-6 6m6-6l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button></div>
    <input ref={pick} type="file" multiple hidden accept="video/*,image/*" data-testid={big ? "ve-file" : "ve-file2"} onChange={(e) => { const L = [...e.target.files].filter((f) => /^(video|image)\//.test(f.type)); e.target.value = ""; onFiles([...files, ...L].slice(0, 30)); }} />
    <input ref={mic} type="file" hidden accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac" data-testid={big ? "ve-voice" : "ve-voice2"} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onVoice(f); }} />
  </form>;
}

const TALK = { song: ["Finding the beat of your song", 0.3, 0.4], look: ["Choosing the best shots", 0.42, 0.7], arrange: ["Cutting to the beat", 0.84, 0.98], write: ["Writing your script", 0.04, 0.12], photos0: ["Looking at your photos", 0.01, 0.05], voice: ["Recording the voice", 0.13, 0.22], cast: ["Finding your presenter", 0.23, 0.36], again: ["Fixing the product in the photo", 0.3, 0.4], photos: ["Setting up the scenes", 0.37, 0.48], film: ["Filming your video", 0.5, 0.92], cut: ["Editing it together", 0.93, 0.99], open: ["Opening your video", 0.02, 0.18], hear: ["Listening to every word", 0.2, 0.55], plan: ["Planning the edit", 0.57, 0.8], style: ["Cutting and styling", 0.82, 0.98] };
// The wait: the real script and the real scenes appear as they are made.
export function Making({ m, ratio, onStop }) {
  const [p, setP] = useState(0.01), t0 = useRef(performance.now()), [sec, setSec] = useState(0), [line, setLine] = useState(0), step = TALK[m.k] || TALK.write, n = m.scenes?.length || 0, of = m.of || 1, done = m.done || 0, shots = m.n || 0;
  useEffect(() => { const id = setInterval(() => { setSec((performance.now() - t0.current) / 1000); setP((v) => { const [, a, b] = step, lo = m.k === "film" ? a + ((b - a) * done) / of : m.p > 0 ? a + (b - a) * m.p : a, hi = m.k === "film" ? a + ((b - a) * Math.min(of, done + 1)) / of : b; return Math.max(v, lo, v + (hi - v) * 0.012); }); }, 250); return () => clearInterval(id); }, [step, m.k, m.p, of, done]);
  useEffect(() => { if (!n) return; const id = setInterval(() => setLine((i) => (i + 1) % n), 3800); return () => clearInterval(id); }, [n]);
  const urls = m.photos || {}, last = m.still || urls[Object.keys(urls).at(-1)], label = m.k === "film" && of > 1 ? `Filming take ${Math.min(of, done + 1)} of ${of}` : m.label || step[0];
  return <div className="mk" style={{ aspectRatio: ratio, "--r": ratio }} role="status" data-testid="ve-making">
    {last ? <img key={last} src={last} alt="" className="mk-bg" /> : <i className="mk-glow" />}<i className="mk-sweep" />
    {n > 0 && <p key={line} className="mk-say" dir="auto">{m.scenes[line]?.say}</p>}
    <div className="mk-foot">{shots > 0 && <ol>{Array.from({ length: shots }, (_, i) => <li key={i} className={urls[i] ? "ok" : ""}>{urls[i] && <img src={urls[i]} alt="" />}</li>)}</ol>}<b>{label}</b><span className="mk-bar"><i style={{ transform: `scaleX(${p})` }} /></span><small>{Math.round(p * 100)}%{sec > 12 ? `, ${sec < 90 ? `${Math.round(sec)} s` : `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s`} so far` : ""}<button type="button" onClick={onStop}>Stop</button></small></div>
  </div>;
}

/* ---------- templates, drawn on the visitor's own footage ---------- */
const DEMO = [{ g: "word" }, { g: "card", text: "Your idea, on screen", sub: "As you say it" }];
export const LOOKS = (group) => (group === "talk" || !group ? SCENES : MONTAGE.filter((m) => m.group === group));
const SAYS = "This is how your words look".split(" ").map((w, i) => ({ w, s: 0.2 + i * 0.42, e: 0.55 + i * 0.42, k: i === 4 }));
const demoDoc = (m, still, plain) => { const base = sample(still, plain ? [{ w: " ", s: 90, e: 91 }] : SAYS, null), one = { ...base, clips: [{ ...base.clips[0], s: 0, e: 6 }], words: { p: plain ? [] : [...SAYS, ...SAYS.map((w) => ({ ...w, s: w.s + 3, e: w.e + 3 }))] } }; if (sceneById(m.id)) return { ...applyScene(one, m.id, { beats: DEMO.map((b, i) => ({ text: m.name, line: m.desc, ...b, a: "p", s: i * 3, d: 2.8, i, hold: true })) }), music: { id: null, vol: 0 } }; return dress({ ...base, trans: { id: m.trans[0], d: 0.5, all: true } }, m, { plan: { title: m.name, facts: [] } }); };
export function Styles({ group, still, value, onPick, busy }) {
  const L = LOOKS(group), docs = useMemo(() => Object.fromEntries(L.map((m) => [m.id, demoDoc(m, still, true)])), [group, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef(null); useEffect(() => { const e = box.current?.querySelector(".on"); if (e) box.current.scrollTo({ left: e.offsetLeft - box.current.clientWidth / 2 + e.clientWidth / 2, behavior: "smooth" }); }, [value]);
  return <div className="st" ref={box} role="radiogroup" aria-label="Template" data-testid="styles">{L.map((m, i) => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className={value === m.id ? "on" : ""} disabled={busy} onClick={() => onPick(m.id)} title={m.desc} data-testid={`st-${m.id}`}>{still ? <Mini doc={docs[m.id]} frame={still} from={0.9 + (i % 3) * 0.3} /> : <canvas width="108" height="192" className="ve-mini" />}<b>{m.name}</b></button>)}</div>;
}
// the same templates as a 3D shelf: drag, swipe, use the arrow keys or click
export function Shelf({ group, still, value, onPick, onUse }) {
  const L = LOOKS(group), [at, setAt] = useState(0), drag = useRef(null), docs = useMemo(() => L.map((m) => demoDoc(m, still)), [group, still]), n = L.length, go = (d) => setAt((x) => (x + d + n) % n); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAt(0); }, [group]); const cur = L[at % n], near = (i) => { let d = i - (at % n); if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; };
  return <section className="kshelf" aria-label="Templates" data-testid="shelf">
    <div className="kshelf-stage" tabIndex="0" role="listbox" aria-label="Templates, use the arrow keys" aria-activedescendant={`sh-${cur.id}`} onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } if (e.key === "Enter") { e.preventDefault(); onPick(value === cur.id ? null : cur.id); } }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, moved: false }; }} onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 64) { go(dx < 0 ? 1 : -1); d.x = e.clientX; d.moved = true; } }} onPointerUp={() => setTimeout(() => { drag.current = null; })} onPointerLeave={() => { drag.current = null; }}>
      {L.map((m, i) => { const d = near(i), a = Math.abs(d), hide = a > 3; return <button key={m.id} id={`sh-${m.id}`} type="button" tabIndex="-1" role="option" aria-selected={value === m.id} className={`${d === 0 ? "mid" : ""} ${value === m.id ? "on" : ""}`} style={{ "--d": d, "--a": a, zIndex: 20 - a, opacity: hide ? 0 : 1, pointerEvents: hide ? "none" : "auto" }} onClick={() => { if (drag.current?.moved) return; if (d) setAt(i); else onPick(value === m.id ? null : m.id); }} aria-label={m.name} data-testid={`sh-${m.id}`}>{still && !hide ? <Mini doc={docs[i]} frame={still} w={d === 0 ? 270 : 108} h={d === 0 ? 480 : 192} still={a > 1 ? 1.4 : null} from={1} /> : <canvas width="108" height="192" className="ve-mini" />}</button>; })}
    </div>
    <div className="kshelf-cap"><button type="button" onClick={() => go(-1)} aria-label="Previous template"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button><div aria-live="polite"><b>{cur.name}</b><span>{cur.desc}</span></div><button type="button" onClick={() => go(1)} aria-label="Next template"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button></div>
    {onUse ? <a className="kshelf-use" href={onUse(cur.id)}>Edit my video like this</a> : <button type="button" className={`kshelf-use ${value === cur.id ? "on" : ""}`} onClick={() => onPick(value === cur.id ? null : cur.id)} data-testid="sh-use">{value === cur.id ? "Selected, tap to remove" : "Use this template"}</button>}
  </section>;
}
// a demo picture together with its cut-out, so previews show the person in front of the words
export async function withCut(still) { try { const [{ getCutter }, { follow, focusAt }] = await Promise.all([import("@/lib/templates/media"), import("@/lib/editor/assets")]), mask = await (await getCutter())(still, "still"), copy = (e) => { const c = document.createElement("canvas"); c.width = e.width; c.height = e.height; c.getContext("2d").drawImage(e, 0, 0); return c; }, own = { el: copy(mask.el), w: mask.w, h: mask.h, frame: { el: copy(mask.frame.el), w: mask.w, h: mask.h } }, tr = await follow({}, [{ t: 0, c: still.el }]); return tr ? { ...still, mask: own, track: focusAt(tr, 0, still, 1080, 1920) } : still; } catch { return still; } }

/* ---------- the song: your file, a free one, or a beat made here ---------- */
const beds = {};
export function SongPicker({ onClose, onFile, onBeat, onFree }) {
  const box = useRef(null), pick = useRef(null), au = useRef(null), ac = useRef(null), [q, setQ] = useState(""), [r, setR] = useState({ L: [], note: "" }), [on, setOn] = useState(null);
  const hush = () => { au.current?.pause(); try { ac.current?.close(); } catch {} ac.current = null; setOn(null); };
  useEffect(() => { const d = box.current; d.showModal(); return () => { au.current?.pause(); try { ac.current?.close(); } catch {} }; }, []);
  const hear = async (k, src) => { const same = on === k; hush(); if (same) return; setOn(k); if (src) { au.current = new Audio(src); au.current.onended = () => setOn(null); au.current.play().catch(() => { setOn(null); setR((x) => ({ ...x, note: "That song cannot be played here." })); }); return; } const c = (ac.current = new AudioContext()), m = MUSIC.find((x) => x.id === k), b = (beds[k] ||= await renderTrack(k, m.bpm, (32 * 60) / m.bpm)); if (ac.current !== c) return; const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.connect(c.destination); n.start(0, (4 * 60) / m.bpm); };
  const find = async (e) => { e.preventDefault(); if (!q.trim()) return; setR({ L: [], note: "Searching…" }); try { const L = await findSongs(q.trim(), AbortSignal.timeout(20000)); setR({ L, note: L.length ? "" : "Nothing free with that name. Try a mood, such as sitar, romantic or party." }); } catch (x) { setR({ L: [], note: x.name === "TimeoutError" ? "The free song library is slow right now. Try again." : x.message }); } };
  const Play = ({ k, src }) => <button type="button" className="sp-play" onClick={() => hear(k, src)} aria-label={on === k ? "Stop" : "Listen"}><svg viewBox="0 0 24 24" width="16" height="16"><path d={on === k ? "M7 6h4v12H7zM13 6h4v12h-4z" : "M8 5v14l11-7z"} fill="currentColor" /></svg></button>;
  return <dialog ref={box} className="sp" onClose={() => { hush(); onClose(); }} onClick={(e) => { if (e.target === box.current) box.current.close(); }} aria-label="Choose a song" data-testid="song-picker">
    <div className="sp-in"><header><h2>Choose a song</h2><button type="button" onClick={() => box.current.close()} aria-label="Close">×</button></header>
      <button type="button" className="sp-up" onClick={() => pick.current.click()} data-testid="song-upload"><b>Use your song file</b><span>Punjabi, Urdu, English, any song. Its best part is found and every cut lands on its beat.</span></button><input ref={pick} type="file" hidden accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" data-testid="song-file" onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { onFile(f); box.current.close(); } }} />
      <h3>Beats ready to use</h3><ul className="sp-beats">{[...MUSIC].sort((a, b) => ["bhangra", "desi", "qawwali", "desitrap"].includes(b.id) - ["bhangra", "desi", "qawwali", "desitrap"].includes(a.id)).map((m) => <li key={m.id}><Play k={m.id} /><button type="button" onClick={() => { onBeat(m.id); box.current.close(); }} data-testid={`beat-${m.id}`}>{m.name}</button></li>)}</ul>
      <h3>Search free songs</h3><form onSubmit={find}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="sitar, romantic, party" aria-label="Search free songs" data-testid="song-q" /><button type="submit" disabled={!q.trim()}>Search</button></form>{r.note && <p role="status">{r.note}</p>}
      {r.L.length > 0 && <ul className="sp-list" data-testid="song-list">{r.L.map((s) => <li key={s.id}><Play k={s.id} src={s.url} /><div><b>{s.title}</b><span>{s.by}, {s.license}</span></div><button type="button" onClick={() => { onFree(s); box.current.close(); }}>Use</button></li>)}</ul>}
      <p className="sp-note">Famous songs belong to their labels. Use a file you have the right to use, or download without music and add the song inside Instagram.</p></div></dialog>;
}
