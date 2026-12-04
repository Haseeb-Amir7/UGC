"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ASPECTS, CATEGORIES, STUDIO, ANGLES, UGC, MODEL_OPTIONS, CAST, KID_BLOCKED, ETHNICITY, getCategory, direct, planShots, shotTitle, buildPrompt, fallbackProfile, baseScene } from "@/lib/shared/shoot";
import { BACKDROPS, getBackdrop } from "@/lib/shared/studio";

const GROUPS = [
  { id: "studio", label: "Studio", hint: "Your exact product on a set. Unlimited, no AI." },
  { id: "angles", label: "Angles", hint: "Front is exact, other sides are AI interpretations." },
  { id: "lifestyle", label: "Lifestyle", hint: "Settings that fit this product." },
  { id: "model", label: "On model", hint: "Your cast wearing, holding or using it." },
  { id: "ugc", label: "UGC", hint: "Phone-shot, natural social content." },
];
const ENGINES = [
  { value: "fast", label: "Standard", hint: "FLUX klein 4B first: about 65 to 70 free images a day" },
  { value: "best", label: "High quality", hint: "Qwen Edit (Hugging Face, a few a day), then FLUX klein 9B (about 6 a day), then 4B. Uses the daily allowance about 10 times faster" },
  { value: "puter", label: "Nano Banana", hint: "Google's model through your own free Puter account" },
];
const COUNTS = [4, 6, 8, 12, 16];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const IDEAS = [
  "Girl at a sunny cafe table holding it, candid",
  "Floating on a bold red backdrop with a hard flash shadow",
  "Unboxing on white linen, top-down phone shot",
  "On a marble counter with soft morning window light",
];
const SHOWCASE = [
  { t: "Studio", d: "Exact product, seven sets", g: "linear-gradient(135deg,#2b2b30,#111)" },
  { t: "On model", d: "Woman, man, girl, boy, kid", g: "linear-gradient(135deg,#6e1a22,#a51f2d)" },
  { t: "UGC", d: "Selfie, in-hand, unboxing", g: "linear-gradient(135deg,#b4521e,#e8cf74)" },
  { t: "Lifestyle", d: "Settings picked per product", g: "linear-gradient(135deg,#24402f,#94a38e)" },
];

function Spark() { return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z" fill="url(#sg)" /><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8ab4f8" /><stop offset="1" stopColor="#c58af9" /></linearGradient></defs></svg>; }
function Glyph({ id }) {
  const d = { none: "M6 18h12M8 18V9l4-3 4 3v9", hands: "M7 14V8m3 6V6m3 8V7m3 7V9M6 14c0 4 3 6 6 6s6-2 6-6", woman: "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7 20l2-7h6l2 7", man: "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 20v-7h8v7", girl: "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 20l2-7h4l2 7M9 6c-2 1-2 4-1 6", boy: "M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 20v-7h6v7M9 5l6 0", kid: "M12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 20v-6h6v6", couple: "M8 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM16 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5 20v-7h6v7M13 20v-7h6v7" }[id];
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export default function Photoshoot() {
  const [file, setFile] = useState(null);
  const [extras, setExtras] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [analysis, setAnalysis] = useState({ status: "idle" });
  const [profile, setProfile] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dir, setDir] = useState(null);
  const [sel, setSel] = useState({ studio: [], angles: [], lifestyle: [], model: [], ugc: [] });
  const [on, setOn] = useState({ studio: true, angles: true, lifestyle: true, model: true, ugc: true });
  const [cast, setCast] = useState({ cast: "girl", age: "18-24", ethnicity: "any", look: "minimal", light: "daylight" });
  const castTouched = useRef(false);
  const [backdrop, setBackdrop] = useState("auto");
  const [opts, setOpts] = useState({ aspect: "4:5", count: 8, engine: "fast", studioMode: "exact", qa: true, retry: true, keepModel: true, oneSet: false });
  const [castRef, setCastRef] = useState(null);   // { sig, blob, url, own } the model's face and body for every people shot
  const [castBusy, setCastBusy] = useState(false);
  const ownRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [runs, setRuns] = useState([]);       // { id, title, meta, items: [...] }
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ text: "", done: 0, total: 0 });
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [panel, setPanel] = useState(true);
  const [pal, setPal] = useState(null);
  const fileRef = useRef(null), extraRef = useRef(null), stop = useRef(false), feedEnd = useRef(null);

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => {});
    import("@/lib/engine/store").then((m) => m.listProjects().then(setProjects)).catch(() => {});
    try { setAccessCode(localStorage.getItem("ugc-access") || ""); } catch {}
  }, []);
  useEffect(() => { feedEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [runs.length, analysis.status]);

  const validImage = async (f) => {
    if (!ACCEPT.includes(f.type)) return "Use a JPG, PNG or WebP image.";
    if (f.size > 15_000_000) return "Image is larger than 15 MB.";
    try { const b = await createImageBitmap(f); if (b.width < 200 || b.height < 200) return "Image is smaller than 200 px."; } catch { return "This file could not be read as an image."; }
    return null;
  };
  async function pickMain(list) {
    const f = list?.[0]; if (!f) return;
    const bad = await validImage(f); if (bad) return setError(bad);
    setError(""); setFile({ file: f, url: URL.createObjectURL(f) }); setAnalysis({ status: "idle" }); setProfile(null); setDir(null); setProjectId(null);
    const guess = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 60);
    setName((n) => n || guess);
    const { productCutout } = await import("@/lib/engine/shoot");
    productCutout(f).then((c) => setPal(c.pal)).catch(() => {});
  }
  async function pickExtras(list) {
    const add = [];
    for (const f of [...(list || [])].slice(0, 3 - extras.length)) { const bad = await validImage(f); if (bad) { setError(bad); continue; } add.push({ file: f, url: URL.createObjectURL(f) }); }
    setExtras((x) => [...x, ...add].slice(0, 3));
  }

  function applyProfile(p, keepCast = false) {
    setProfile(p);
    const d = direct(p, pal ? [pal.primary, pal.accent] : []);
    setDir(d);
    setSel({ studio: d.studio, angles: d.angles, lifestyle: d.lifestyle, model: d.model, ugc: d.ugc });
    const kidNotAllowed = KID_BLOCKED.includes(p.category);
    if (castTouched.current) setCast((c) => (c.cast === "kid" && kidNotAllowed ? { ...c, cast: "woman", age: "25-35" } : c));
    else if (!keepCast) setCast((c) => ({ ...c, ...d.modelOpts, age: d.modelOpts.cast === "girl" || d.modelOpts.cast === "boy" ? "18-24" : d.modelOpts.age }));
    return d;
  }
  async function analyze() {
    setAnalysis({ status: "busy" });
    try {
      const { analyzeProduct } = await import("@/lib/engine/shoot");
      const j = await analyzeProduct(file.file, extras.map((e) => e.file), name.trim(), description.trim(), accessCode);
      setAnalysis({ status: "done", source: j.source });
      return { p: j.profile, d: applyProfile(j.profile) };
    } catch (e) {
      const p = fallbackProfile(name, description);
      setAnalysis({ status: "done", source: "keywords", note: e.message });
      return { p, d: applyProfile(p) };
    }
  }

  const cat = profile ? getCategory(profile.category) : null;
  const kidBlocked = profile && KID_BLOCKED.includes(profile.category);
  const lifestyleOptions = profile ? [...profile.environments.map((e, i) => [`ai${i}`, `AI idea: ${e}`]), ...cat.lifestyle.map((l) => [l[0], l[1]])] : [];
  const backs = backdrop === "auto" ? dir?.backdrops || ["red"] : [backdrop];
  const selection = useMemo(() => Object.fromEntries(Object.entries(sel).map(([g, v]) => [g, on[g] ? v : []])), [sel, on]);
  const toggle = (g, id) => setSel((s) => ({ ...s, [g]: s[g].includes(id) ? s[g].filter((x) => x !== id) : [...s[g], id] }));
  const pickCast = (id) => {
    castTouched.current = true;
    const c = CAST.find((x) => x.id === id);
    setCast((o) => ({ ...o, cast: id, age: c.ages ? (c.ages.find((a) => a[0] === o.age) ? o.age : c.ages[0][0]) : o.age }));
    if (id !== "none") setOn((o) => ({ ...o, model: true }));
  };

  // AI images made today in this browser, per engine (the free allowances reset daily at 00:00 UTC)
  const [usage, setUsage] = useState({});
  const today = () => new Date().toISOString().slice(0, 10);
  useEffect(() => { try { const u = JSON.parse(localStorage.getItem("ugc-usage") || "{}"); setUsage(u.day === today() ? u : { day: today() }); } catch {} }, []);
  function bumpUsage(engine) {
    setUsage((u) => { const n = { ...(u.day === today() ? u : { day: today() }) }; n[engine] = (n[engine] || 0) + 1; try { localStorage.setItem("ugc-usage", JSON.stringify(n)); } catch {} return n; });
  }
  const castSig = JSON.stringify({ c: cast.cast, a: cast.age, e: cast.ethnicity, l: cast.look, li: cast.light });
  const isPerson = (c) => !["none", "hands"].includes(c);
  const PERSON_UGC = ["mirror_selfie", "influencer", "everyday", "premium_casual", "vanity"];
  const peopleShot = (shot, c) => isPerson(c) && (shot.group === "model" || shot.group === "custom" || shot.group === "set" || (shot.group === "ugc" && PERSON_UGC.includes(shot.style)));

  async function ensureCast(force = false) {
    if (!force && castRef && (castRef.own || castRef.sig === castSig)) return castRef;
    setCastBusy(true);
    try {
      const eng = await import("@/lib/engine/shoot");
      const out = await eng.makeCast(cast, { engine: opts.engine === "puter" ? "puter" : opts.engine === "fast" ? "fast" : "best", accessCode });
      const ref = { sig: castSig, blob: out.blob, url: URL.createObjectURL(out.blob), own: false, small: await eng.refCopy(out.blob) };
      setCastRef(ref); return ref;
    } finally { setCastBusy(false); }
  }
  async function useOwnModel(list) {
    const f = list?.[0]; if (!f) return;
    const bad = await validImage(f); if (bad) return setError(bad);
    const eng = await import("@/lib/engine/shoot");
    setCastRef({ sig: "own", blob: f, url: URL.createObjectURL(f), own: true, small: await eng.refCopy(f) });
  }

  async function runShot(shot, ctxExtra, runId, replaceId) {
    const eng = await import("@/lib/engine/shoot");
    const base = await eng.referenceBlobs(file.file, extras.map((e) => e.file));
    // reference order: product, model, location, then extra product angles (engines take up to 4)
    const refs = [base[0]], roles = ["product"];
    if (ctxExtra.castRef && peopleShot(shot, ctxExtra.cast || cast.cast)) { refs.push(ctxExtra.castRef.small); roles.push("model"); }
    if (ctxExtra.setRef) { refs.push(ctxExtra.setRef); roles.push("set"); }
    for (const b of base.slice(1)) if (refs.length < 4) { refs.push(b); roles.push("angle"); }
    const ctx = { file: file.file, profile: ctxExtra.profile, aspect: opts.aspect, engine: opts.engine, refs, refRoles: roles, modelOpts: cast, accessCode, promptOverride: ctxExtra.promptOverride };
    let out = await eng.makeShot(shot, ctx);
    let qa = null;
    if (out.engine !== "browser" && opts.qa) {
      qa = await eng.qaCheck(file.file, out.blob, ctxExtra.profile, accessCode).catch(() => null);
      if (qa?.verdict === "fail" && opts.retry && !ctxExtra.promptOverride) {
        setProgress((p) => ({ ...p, text: `${p.text} · QA: ${qa.defects?.[0] || "mismatch"}, fixing` }));
        try {
          const again = await eng.makeShot({ ...shot, seed: shot.seed + 101 }, { ...ctx, promptOverride: `${out.prompt} Important correction: ${qa.fix || "match the reference product exactly"}.` });
          const qa2 = await eng.qaCheck(file.file, again.blob, ctxExtra.profile, accessCode).catch(() => null);
          if (!qa2 || qa2.product_match >= qa.product_match) { out = again; qa = qa2 || qa; }
        } catch { /* keep first */ }
      }
    }
    if (out.engine && out.engine !== "browser") bumpUsage(out.engine);
    const item = { id: replaceId || crypto.randomUUID(), shot, ctxRefs: { castRef: ctxExtra.castRef, setRef: ctxExtra.setRef, cast: ctxExtra.cast }, title: shotTitle(shot, ctxExtra.profile), blob: out.blob, url: URL.createObjectURL(out.blob), engine: out.engine, model: out.model,
      prompt: out.prompt, qa, aspect: opts.aspect, selected: true, interpretation: shot.interpretation };
    setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: replaceId ? r.items.map((x) => (x.id === replaceId ? item : x)) : [...r.items, item] })));
    return item;
  }

  async function run() {
    if (!file) { setError("Add a product photo first (the + button)."); return; }
    setError(""); setBusy(true); stop.current = false;
    let p = profile, d = dir;
    if (!p || analysis.status !== "done") { setProgress({ text: "Analysing your product", done: 0, total: 0 }); ({ p, d } = await analyze()); }
    const sel2 = p === profile ? selection : Object.fromEntries(Object.entries({ studio: d.studio, angles: d.angles, lifestyle: d.lifestyle, model: d.model, ugc: d.ugc }).map(([g, v]) => [g, on[g] ? v : []]));
    const castNow = p === profile || castTouched.current ? (cast.cast === "kid" && KID_BLOCKED.includes(p.category) ? "woman" : cast.cast) : d.modelOpts.cast;
    const shots = planShots(sel2, opts.count, { studioMode: opts.studioMode, backdrops: backdrop === "auto" ? d.backdrops : [backdrop], order: d.order, customText: prompt, cast: castNow,
      oneSet: opts.oneSet, setScene: baseScene(p, castNow) });
    if (!shots.length) { setError("Turn on at least one shoot style in Run settings."); setBusy(false); return; }
    const runId = crypto.randomUUID();
    const castLabel = (castNow === "none" ? "no model" : CAST.find((c) => c.id === castNow)?.label.toLowerCase()) + (opts.oneSet ? " · one set" : "");
    setRuns((rs) => [...rs, { id: runId, title: prompt.trim() || "AI-directed photoshoot", meta: `${shots.length} images · ${opts.aspect} · ${castLabel} · ${ENGINES.find((e) => e.value === opts.engine).label}`, items: [], at: Date.now() }]);
    let quotaHit = false, cref = null, setRef = null;
    if (opts.keepModel && shots.some((sh) => peopleShot(sh, castNow))) {
      setProgress({ text: castRef?.own || castRef?.sig === castSig ? "Using your model" : "Casting your model (same face and body in every shot)", done: 0, total: shots.length });
      try { cref = await ensureCast(); } catch (e) { setError(`Could not create the model reference, people shots will vary: ${e.message}`); }
    }
    for (let i = 0; i < shots.length; i++) {
      if (stop.current) break;
      const shot = { ...shots[i], seed: Math.floor(Math.random() * 1e9) };
      if (quotaHit && !shot.exact) continue;
      setProgress({ text: `${shotTitle(shot, p)}${shot.exact ? " · exact product" : ""}`, done: i, total: shots.length });
      try {
        const it = await runShot(shot, { profile: p, castRef: cref, setRef, cast: castNow }, runId);
        if (opts.oneSet && !setRef && it?.blob && it.engine !== "browser") { const eng = await import("@/lib/engine/shoot"); setRef = await eng.refCopy(it.blob); }
      }
      catch (e) {
        if (e.code === "quota" || e.code === "not_configured") {
          quotaHit = true;
          setError(e.code === "quota" ? `Free AI image allowance is used up for now. Studio and front shots still render in your browser. (${e.message})` :
            opts.engine === "puter" ? e.message : "No AI image engine is set up on the server yet. Studio and front shots still work, or switch the engine to Nano Banana.");
        } else setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: [...r.items, { id: crypto.randomUUID(), shot, title: shotTitle(shot, p), error: e.message, aspect: opts.aspect }] })));
      }
    }
    setProgress({ text: "", done: 0, total: 0 }); setBusy(false);
  }

  async function regenerate(runId, item, promptOverride) {
    setBusy(true); setProgress({ text: `Regenerating ${item.title}`, done: 0, total: 1 });
    try { await runShot({ ...item.shot, seed: Math.floor(Math.random() * 1e9), variation: (item.shot.variation || 0) + 1, exact: promptOverride ? false : item.shot.exact }, { profile, promptOverride, ...(item.ctxRefs || {}) }, runId, item.id); }
    catch (e) { setError(e.message); }
    setProgress({ text: "", done: 0, total: 0 }); setBusy(false); setEditing(null);
  }

  const all = runs.flatMap((r) => r.items.filter((x) => x.blob));
  const chosen = all.filter((x) => x.selected);
  const setSelected = (id, v) => setRuns((rs) => rs.map((r) => ({ ...r, items: r.items.map((x) => (x.id === id ? { ...x, selected: v ?? !x.selected } : x)) })));
  const safe = (s) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_");
  const fname = (r, i) => `${safe(name || "product")}_${String(i + 1).padStart(2, "0")}_${safe(r.title || "shot")}_${r.aspect.replace(":", "x")}.png`;
  const download = (blob, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = n; a.click(); };
  async function downloadZip(list) {
    const { zipBlobs } = await import("@/lib/engine/shoot");
    download(await zipBlobs(list.map((r, i) => ({ name: fname(r, i), blob: r.blob }))), `${safe(name || "photoshoot")}_photoshoot.zip`);
  }
  async function saveProject() {
    if (!file) return;
    const st = await import("@/lib/engine/store");
    const id = projectId || crypto.randomUUID();
    await st.saveProject({ id, name: name || "Untitled product", updatedAt: Date.now(), product: file.file, extras: extras.map((e) => e.file), description, profile, sel, on, modelOpts: cast, backdrop, opts, castRef: castRef ? { blob: castRef.blob, own: castRef.own, sig: castRef.sig } : null,
      runs: runs.map((r) => ({ ...r, items: r.items.filter((x) => x.blob).map(({ url, ctxRefs, ...x }) => x) })), images: all.map(({ url, ctxRefs, ...x }) => x) });
    setProjectId(id); setProjects(await st.listProjects());
  }
  async function loadProject(p) {
    setFile({ file: p.product, url: URL.createObjectURL(p.product) }); setExtras((p.extras || []).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
    setName(p.name); setDescription(p.description || ""); setProfile(p.profile); setDir(direct(p.profile)); setSel(p.sel); setOn(p.on); setCast({ cast: "girl", age: "18-24", ethnicity: "any", ...p.modelOpts }); setBackdrop(p.backdrop); setOpts(p.opts);
    if (p.castRef) { const eng = await import("@/lib/engine/shoot"); setCastRef({ ...p.castRef, url: URL.createObjectURL(p.castRef.blob), small: await eng.refCopy(p.castRef.blob) }); }
    const rs = p.runs || [{ id: "saved", title: "Saved images", meta: "", items: p.images }];
    setRuns(rs.map((r) => ({ ...r, items: r.items.map((x) => ({ ...x, url: URL.createObjectURL(x.blob), selected: true })) }))); setProjectId(p.id); setAnalysis({ status: "done", source: p.profile.source });
  }
  async function removeProject(id) { const st = await import("@/lib/engine/store"); await st.deleteProject(id); setProjects(await st.listProjects()); }
  async function toVideo() {
    const st = await import("@/lib/engine/store");
    await st.setHandoff({ product: file.file, name, description, images: chosen.map((r) => r.blob), aspect: opts.aspect });
    window.location.href = "/video?from=photoshoot";
  }

  const engineList = status?.photoshoot?.engines || [];
  const anyServer = engineList.some((e) => e.configured);
  const castInfo = CAST.find((c) => c.id === cast.cast);
  const plannedCount = profile ? planShots(selection, opts.count, { studioMode: opts.studioMode, backdrops: backs, order: dir?.order, customText: prompt, cast: cast.cast, oneSet: opts.oneSet, setScene: "x" }).length : opts.count;
  const empty = !runs.length && analysis.status === "idle";

  return (
    <div className={`ps ${panel ? "" : "nopanel"}`}>
      <section className="ps-main">
        <header className="ps-head">
          <div className="ps-title"><input className="ghost-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Untitled photoshoot" aria-label="Product name" /></div>
          <div className="ps-actions">
            {all.length > 0 && <>
              <span className="muted small">{chosen.length}/{all.length} selected</span>
              <button type="button" className="tbtn" data-testid="zip" disabled={!chosen.length} onClick={() => downloadZip(chosen)}>Download ZIP</button>
              <button type="button" className="tbtn" data-testid="save-project" onClick={saveProject}>{projectId ? "Saved ✓" : "Save"}</button>
              <button type="button" className="tbtn primary" data-testid="to-video" disabled={!chosen.length} onClick={toVideo}>Make video ad</button>
            </>}
            <button type="button" className="tbtn icon" onClick={() => setPanel((p) => !p)} aria-label="Toggle run settings" title="Run settings">⚙</button>
          </div>
        </header>

        <div className="ps-feed">
          {empty && (
            <div className="hero">
              <div className="hero-copy">
                <h1>Turn one product photo into a <span className="grad">full photoshoot</span></h1>
                <p>Studio sets with your exact product, AI models of any kind, lifestyle scenes and UGC, planned by an AI creative director. Free.</p>
                <div className="ideas">{IDEAS.map((t) => <button type="button" key={t} onClick={() => setPrompt(t)}>{t}</button>)}</div>
              </div>
              <div className="showcase">
                {SHOWCASE.map((s, i) => <div key={s.t} className={`sc sc${i}`} style={{ background: s.g }}><b>{s.t}</b><span>{s.d}</span></div>)}
              </div>
            </div>
          )}

          {projects.length > 0 && empty && (
            <div className="recent"><div className="side-label">Recent projects</div>
              <div className="recent-row">{projects.slice(0, 6).map((p) => (
                <div key={p.id} className="recent-card"><button type="button" onClick={() => loadProject(p)} className="proj-open">{p.images?.[0] && <img src={URL.createObjectURL(p.images[0].blob)} alt="" />}<span>{p.name}</span></button>
                  <button type="button" className="x" onClick={() => removeProject(p.id)} aria-label={`Delete ${p.name}`}>✕</button></div>))}
              </div>
            </div>
          )}

          {analysis.status !== "idle" && (
            <div className="msg" data-testid="profile">
              <div className="msg-head"><Spark /><b>Product analysis</b>{analysis.status === "busy" ? <span className="shimmer">Looking at your product…</span> :
                <span className="muted small">{analysis.source === "keywords" ? "basic (no vision AI available)" : `by ${analysis.source}`}</span>}</div>
              {profile && (
                <div className="msg-body">
                  <div className="facts">
                    <span className="fact"><i>Category</i>{cat.label}</span>
                    <span className="fact"><i>Type</i>{profile.product_type}</span>
                    {profile.visible_text.length > 0 && <span className="fact"><i>Label text</i>{profile.visible_text.join(" · ")}</span>}
                    {profile.colors.length > 0 && <span className="fact"><i>Colours</i>{profile.colors.map((c) => c.name).join(", ")}</span>}
                    <span className="fact"><i>Positioning</i>{profile.price_tier}</span>
                  </div>
                  {dir && <ul className="reasons">{dir.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
                  <button type="button" className="linkish small" onClick={() => setProfileOpen((o) => !o)}>{profileOpen ? "Hide details" : "Edit details"}</button>
                  {profileOpen && (
                    <div className="edit-grid">
                      <label>Category<select className="select" data-testid="category" value={profile.category} onChange={(e) => applyProfile({ ...profile, category: e.target.value }, true)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
                      <label>Product type<input className="input" value={profile.product_type} onChange={(e) => setProfile({ ...profile, product_type: e.target.value })} /></label>
                      <label className="wide">Printed text to keep exactly (separate with |)<input className="input" data-testid="visible-text" value={profile.visible_text.join(" | ")} onChange={(e) => setProfile({ ...profile, visible_text: e.target.value.split("|").map((s) => s.trim()).filter(Boolean) })} /></label>
                      <label>Colours<input className="input" value={profile.colors.map((c) => c.name).join(", ")} onChange={(e) => setProfile({ ...profile, colors: e.target.value.split(",").map((s) => ({ name: s.trim(), hex: "" })).filter((c) => c.name) })} /></label>
                      <label>Materials<input className="input" value={profile.materials.join(", ")} onChange={(e) => setProfile({ ...profile, materials: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></label>
                      <label className="wide">Notes for the AI<input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Who it is for, what makes it special" /></label>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {runs.map((r) => (
            <div key={r.id} className="run" data-testid="run-block">
              <div className="run-head"><div><b>{r.title}</b><div className="muted small">{r.meta}</div></div></div>
              <div className="grid">
                {r.items.map((it, i) => it.error ? (
                  <div key={it.id} className="tile err" style={{ aspectRatio: it.aspect.replace(":", "/") }}><span>{it.title}</span><small>{it.error}</small></div>
                ) : (
                  <figure key={it.id} className={`tile ${it.selected ? "sel" : ""}`} data-testid="shot">
                    <div className="tile-img" style={{ aspectRatio: it.aspect.replace(":", "/") }}>
                      <img src={it.url} alt={it.title} onClick={() => setLightbox(it)} />
                      <button type="button" className={`pick ${it.selected ? "on" : ""}`} onClick={() => setSelected(it.id)} aria-label="Select">{it.selected ? "✓" : ""}</button>
                      {it.interpretation && <span className="tag tl">AI interpretation</span>}
                      <div className="tile-bar">
                        <button type="button" onClick={() => download(it.blob, fname(it, i))} title="Download">↓</button>
                        <button type="button" disabled={busy} onClick={() => regenerate(r.id, it)} title="Regenerate">↻</button>
                        <button type="button" disabled={busy} onClick={() => setEditing({ runId: r.id, id: it.id, prompt: it.prompt || buildPrompt({ ...it.shot, exact: false }, profile, { refsCount: 1 + extras.length, modelOpts: cast }) })} title="Edit prompt">✎</button>
                      </div>
                    </div>
                    <figcaption><b>{it.title}</b>
                      <span className="chips">
                        <span className="chip">{it.engine === "browser" ? "Exact product" : it.engine}</span>
                        {it.qa && <span className={`chip ${it.qa.verdict === "pass" ? "ok" : it.qa.verdict === "fail" ? "bad" : ""}`} title={(it.qa.defects || []).join(", ")}>QA {it.qa.product_match}/10</span>}
                      </span>
                    </figcaption>
                    {editing?.id === it.id && (
                      <div className="edit-box">
                        <textarea className="textarea" rows={6} value={editing.prompt} onChange={(e) => setEditing({ ...editing, prompt: e.target.value })} />
                        <div className="row-btns"><button type="button" className="tbtn primary" disabled={busy} onClick={() => regenerate(editing.runId, it, editing.prompt)}>Generate with this prompt</button><button type="button" className="tbtn" onClick={() => setEditing(null)}>Cancel</button></div>
                      </div>
                    )}
                  </figure>
                ))}
                {busy && r === runs[runs.length - 1] && progress.total > 0 && Array.from({ length: Math.max(0, progress.total - r.items.length) }).slice(0, 4).map((_, i) => (
                  <div key={`sk${i}`} className="tile skel" style={{ aspectRatio: opts.aspect.replace(":", "/") }}>{i === 0 && <span>{progress.text}</span>}</div>
                ))}
              </div>
            </div>
          ))}
          <div ref={feedEnd} />
        </div>

        <div className="composer-wrap">
          {error && <div className="toast" data-testid="shoot-error">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss">✕</button></div>}
          {busy && <div className="progress"><div style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 15}%` }} /><span>{progress.text}{progress.total ? ` · ${progress.done}/${progress.total}` : ""}</span>
            <button type="button" className="linkish small" onClick={() => { stop.current = true; }}>Stop</button></div>}
          <div className="composer" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); file ? pickExtras(e.dataTransfer.files) : pickMain(e.dataTransfer.files); }}>
            <div className="attach-row">
              {file ? <span className="att main"><img src={file.url} alt="Product" /><span className="att-l">Product</span><button type="button" onClick={() => fileRef.current?.click()} aria-label="Change product photo">↺</button></span>
                : <button type="button" className="att add big" onClick={() => fileRef.current?.click()} data-testid="add-product">+ Add product photo</button>}
              {extras.map((x, i) => <span key={x.url} className="att"><img src={x.url} alt="" /><button type="button" onClick={() => setExtras((e) => e.filter((_, j) => j !== i))} aria-label="Remove">✕</button></span>)}
              {file && extras.length < 3 && <button type="button" className="att add" onClick={() => extraRef.current?.click()} title="Real photos of other sides make every angle more accurate">+ side / back</button>}
            </div>
            <input ref={fileRef} type="file" data-testid="shoot-photo" accept={ACCEPT.join(",")} hidden onChange={(e) => pickMain(e.target.files)} />
            <input ref={extraRef} type="file" data-testid="shoot-extra" multiple accept={ACCEPT.join(",")} hidden onChange={(e) => pickExtras(e.target.files)} />
            <textarea className="prompt" data-testid="prompt" rows={1} value={prompt} onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy) run(); }}
              placeholder="Describe a shot, or leave empty for an AI-directed shoot" />
            <div className="composer-bar">
              <button type="button" className="pillbtn" onClick={() => setPanel(true)}><Glyph id={cast.cast} />{castInfo?.label}{castInfo?.ages && cast.cast !== "kid" ? ` · ${cast.age}` : ""}</button>
              <select className="pillsel" aria-label="Scene" value={opts.oneSet ? "set" : "mixed"} onChange={(e) => setOpts((o) => ({ ...o, oneSet: e.target.value === "set" }))}>
                <option value="mixed">Mixed shoot</option><option value="set">One set, many angles</option></select>
              <select className="pillsel" aria-label="Aspect" value={opts.aspect} onChange={(e) => setOpts((o) => ({ ...o, aspect: e.target.value }))}>{Object.entries(ASPECTS).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}</select>
              <select className="pillsel" aria-label="Count" value={opts.count} onChange={(e) => setOpts((o) => ({ ...o, count: Number(e.target.value) }))}>{COUNTS.map((n) => <option key={n} value={n}>{n} images</option>)}</select>
              <select className="pillsel" aria-label="Engine" value={opts.engine} onChange={(e) => setOpts((o) => ({ ...o, engine: e.target.value }))}>{ENGINES.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}</select>
              <span className="grow" />
              <button type="button" className="runbtn" data-testid="run" disabled={busy || !file} onClick={run}>{busy ? "Working…" : <>Run <kbd>Ctrl ↵</kbd></>}</button>
            </div>
          </div>
          {!anyServer && status && opts.engine !== "puter" && <p className="foot-note">No server image engine is set up, so only studio and front shots render. Add Cloudflare or Hugging Face keys, or choose Nano Banana.</p>}
        </div>
      </section>

      {panel && (
        <aside className="ps-panel">
          <div className="panel-head"><b>Run settings</b><button type="button" className="icon-btn" onClick={() => setPanel(false)} aria-label="Close settings">✕</button></div>

          <div className="pblock">
            <div className="ptitle">Cast</div>
            <div className="cast">
              {CAST.map((c) => {
                const dis = c.id === "kid" && kidBlocked;
                return <button type="button" key={c.id} className={`castc ${cast.cast === c.id ? "on" : ""}`} disabled={dis} title={dis ? "Not available for this product type" : c.hint} onClick={() => pickCast(c.id)} data-testid={`cast-${c.id}`}><Glyph id={c.id} /><span>{c.label}</span></button>;
              })}
            </div>
            <span className="hint">{castInfo?.hint}. All models are AI-generated, fictional people.</span>
            {!["none", "hands"].includes(cast.cast) && (
              <div className="pgrid">
                {castInfo?.ages?.length > 1 && <label>Age<select className="select" value={cast.age} onChange={(e) => setCast((o) => ({ ...o, age: e.target.value }))}>{castInfo.ages.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
                <label>Ethnicity<select className="select" value={cast.ethnicity} onChange={(e) => setCast((o) => ({ ...o, ethnicity: e.target.value }))}>{ETHNICITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                {cast.cast !== "kid" && <label>Look<select className="select" value={cast.look} onChange={(e) => setCast((o) => ({ ...o, look: e.target.value }))}>{MODEL_OPTIONS.look.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
                <label>Light<select className="select" value={cast.light} onChange={(e) => setCast((o) => ({ ...o, light: e.target.value }))}>{MODEL_OPTIONS.light.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              </div>
            )}
            {isPerson(cast.cast) && (
              <div className="castref" data-testid="castref">
                <label className="switch"><input type="checkbox" checked={opts.keepModel} onChange={(e) => setOpts((o) => ({ ...o, keepModel: e.target.checked }))} /><span className="knob" />Same model in every shot</label>
                {opts.keepModel && (
                  <div className="castref-row">
                    <div className="castref-img">{castBusy ? <span className="shimmer">Casting…</span> : castRef && (castRef.own || castRef.sig === castSig) ? <img src={castRef.url} alt="Model reference" onClick={() => setLightbox({ url: castRef.url, title: "Model reference" })} /> : <span className="hint">Created on first run</span>}</div>
                    <div className="castref-actions">
                      <button type="button" className="tbtn" disabled={castBusy || busy || !isPerson(cast.cast)} onClick={() => ensureCast(true).catch((e) => setError(e.message))} data-testid="new-face">{castRef ? "New face" : "Create model now"}</button>
                      <button type="button" className="tbtn" onClick={() => ownRef.current?.click()}>Use my own model photo</button>
                      {castRef?.own && <button type="button" className="linkish small" onClick={() => setCastRef(null)}>Remove my photo</button>}
                      <input ref={ownRef} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => useOwnModel(e.target.files)} />
                      <span className="hint">The face, hair, body and height stay the same across the whole shoot.</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pblock">
            <div className="ptitle">Shoot plan {prompt.trim() && <span className="hint">(your prompt overrides this)</span>}</div>
            {!profile && <span className="hint">Run once and the AI creative director fills this in for your product.</span>}
            {GROUPS.map((g) => {
              const items = !profile ? [] : g.id === "studio" ? STUDIO.map((s) => [s.id, s.name, s.hint]) : g.id === "angles" ? ANGLES.map((a) => [a.id, a.name, a.known ? "Faithful to your photo" : "AI interpretation"])
                : g.id === "lifestyle" ? lifestyleOptions : g.id === "model" ? cat.poses.map((p) => [p[0], p[1], p[2]]) : UGC.map((u) => [u.id, u.name, cat.ugc.includes(u.id) ? "Fits this product" : ""]);
              return (
                <div key={g.id} className={`grp ${on[g.id] ? "" : "off"}`} data-testid={`group-${g.id}`}>
                  <label className="switch"><input type="checkbox" checked={on[g.id]} onChange={(e) => setOn((o) => ({ ...o, [g.id]: e.target.checked }))} /><span className="knob" /><b>{g.label}</b></label>
                  {on[g.id] && profile && <div className="pills">{items.map(([id, label, hint]) => (
                    <button type="button" key={id} title={hint} className={`pill ${sel[g.id].includes(id) ? "on" : ""}`} aria-pressed={sel[g.id].includes(id)} onClick={() => toggle(g.id, id)}>{label}</button>))}</div>}
                </div>
              );
            })}
            {profile && on.studio && (
              <>
                <div className="ptitle sm">Campaign colours</div>
                <div className="swatches">
                  <button type="button" className={`sw auto ${backdrop === "auto" ? "on" : ""}`} onClick={() => setBackdrop("auto")}>Auto</button>
                  {BACKDROPS.map((b) => <button type="button" key={b.id} aria-label={b.name} title={b.name} className={`sw ${backdrop === b.id ? "on" : ""}`} style={{ background: b.hex }} onClick={() => setBackdrop(b.id)} />)}
                </div>
                <span className="hint">{backdrop === "auto" ? backs.map((b) => getBackdrop(b).name).join(", ") : getBackdrop(backdrop).name}</span>
                <label className="switch" style={{ marginTop: 8 }}><input type="checkbox" checked={opts.studioMode === "exact"} onChange={(e) => setOpts((o) => ({ ...o, studioMode: e.target.checked ? "exact" : "ai" }))} /><span className="knob" />Exact product on studio sets</label>
              </>
            )}
            {profile && <div className="hint" data-testid="plan">{plannedCount} images planned</div>}
          </div>

          <div className="pblock">
            <div className="ptitle">Quality</div>
            <label className="switch"><input type="checkbox" checked={opts.qa} onChange={(e) => setOpts((o) => ({ ...o, qa: e.target.checked }))} /><span className="knob" />AI checks each image against your product</label>
            <label className="switch"><input type="checkbox" checked={opts.retry} disabled={!opts.qa} onChange={(e) => setOpts((o) => ({ ...o, retry: e.target.checked }))} /><span className="knob" />Auto-fix one failed image</label>
          </div>

          <div className="pblock">
            <div className="ptitle">Engine</div>
            <span className="hint">{ENGINES.find((e) => e.value === opts.engine).hint}.</span>
            {engineList.map((e) => <div key={e.id} className="srow" title={e.licence}><span className={`sdot ${e.configured ? "on" : ""}`} />{e.label} <span className="muted small">{usage[e.id] ? `${usage[e.id]} today · ` : ""}{e.daily}</span></div>)}
            <span className="hint">Free allowances reset every day at 5:00 AM Pakistan time (00:00 UTC). Studio and front shots never use them.</span>
            {opts.engine === "puter" && <span className="hint">A Puter sign-in opens the first time; usage counts against that Puter account.</span>}
            <label className="small" style={{ display: "block", marginTop: 10 }}>Access code (if set)<input className="input" value={accessCode} onChange={(e) => { setAccessCode(e.target.value); try { localStorage.setItem("ugc-access", e.target.value); } catch {} }} /></label>
          </div>
        </aside>
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label={lightbox.title}>
          <img src={lightbox.url} alt={lightbox.title} />
          <div className="lb-cap"><b>{lightbox.title}</b>{lightbox.qa?.defects?.length > 0 && <span> · {lightbox.qa.defects.join(", ")}</span>}</div>
        </div>
      )}
    </div>
  );
}
