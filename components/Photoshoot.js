"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Segmented from "./Segmented";
import { ASPECTS, CATEGORIES, STUDIO, ANGLES, UGC, MODEL_OPTIONS, getCategory, direct, planShots, shotTitle, buildPrompt, fallbackProfile, detectCategory } from "@/lib/shared/shoot";
import { BACKDROPS, getBackdrop } from "@/lib/shared/studio";

const GROUPS = [
  { id: "studio", label: "Studio", hint: "Exact product, rendered in your browser. Unlimited." },
  { id: "angles", label: "Angles", hint: "Front is exact. Other sides are AI interpretations." },
  { id: "lifestyle", label: "Lifestyle", hint: "Settings chosen for this product type." },
  { id: "model", label: "AI model", hint: "Fictional models wearing, holding or using it." },
  { id: "ugc", label: "UGC style", hint: "Phone-shot, natural social content." },
];
const ENGINE_OPTS = [
  { value: "best", label: "Best free (auto)", hint: "Qwen Edit, then klein 9B, then klein 4B as each free quota runs out" },
  { value: "fast", label: "Most images", hint: "klein 4B first: about 65 to 70 images a day" },
  { value: "puter", label: "Nano Banana (Puter)", hint: "Google's image model through your own free Puter account allowance" },
];
const COUNTS = [4, 6, 8, 12, 16];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export default function Photoshoot() {
  const [file, setFile] = useState(null);          // { file, url }
  const [extras, setExtras] = useState([]);        // [{ file, url }]
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [analysis, setAnalysis] = useState({ status: "idle" });   // idle | busy | done
  const [profile, setProfile] = useState(null);
  const [dir, setDir] = useState(null);
  const [sel, setSel] = useState({ studio: [], angles: [], lifestyle: [], model: [], ugc: [] });
  const [on, setOn] = useState({ studio: true, angles: true, lifestyle: true, model: true, ugc: true });
  const [modelOpts, setModelOpts] = useState({ gender: "any", age: "25-35", look: "minimal", light: "daylight" });
  const [backdrop, setBackdrop] = useState("auto");
  const [opts, setOpts] = useState({ aspect: "4:5", count: 8, engine: "best", studioMode: "exact", qa: true, retry: true });
  const [engines, setEngines] = useState(null);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);     // { id, prompt }
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [pal, setPal] = useState(null);
  const fileRef = useRef(null), extraRef = useRef(null), stop = useRef(false);

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then((s) => setEngines(s.photoshoot || null)).catch(() => {});
    import("@/lib/engine/store").then((m) => m.listProjects().then(setProjects)).catch(() => {});
  }, []);

  const head = accessCode ? { "x-access-code": accessCode } : {};
  const validImage = async (f) => {
    if (!ACCEPT.includes(f.type)) return "Use a JPG, PNG or WebP image.";
    if (f.size > 15_000_000) return "Image is larger than 15 MB.";
    try { const b = await createImageBitmap(f); if (b.width < 200 || b.height < 200) return "Image is smaller than 200 px."; } catch { return "This file could not be read as an image."; }
    return null;
  };
  async function pickMain(list) {
    const f = list?.[0]; if (!f) return;
    const bad = await validImage(f); if (bad) return setError(bad);
    setError(""); setFile({ file: f, url: URL.createObjectURL(f) }); setAnalysis({ status: "idle" }); setProfile(null); setDir(null); setResults([]); setProjectId(null);
    const { productCutout } = await import("@/lib/engine/shoot");
    productCutout(f).then((c) => setPal(c.pal)).catch(() => {});
  }
  async function pickExtras(list) {
    const add = [];
    for (const f of [...(list || [])].slice(0, 3 - extras.length)) { const bad = await validImage(f); if (bad) { setError(bad); continue; } add.push({ file: f, url: URL.createObjectURL(f) }); }
    setExtras((x) => [...x, ...add].slice(0, 3));
  }

  function applyProfile(p) {
    setProfile(p);
    const d = direct(p, pal ? [pal.primary, pal.accent] : []);
    setDir(d);
    setSel({ studio: d.studio, angles: d.angles, lifestyle: d.lifestyle, model: d.model, ugc: d.ugc });
    setOn((o) => ({ ...o, model: d.model.length > 0 }));
    setModelOpts(d.modelOpts);
  }

  async function analyze() {
    if (!file) return setError("Upload a product photo first.");
    setError(""); setAnalysis({ status: "busy" });
    try {
      const { analyzeProduct } = await import("@/lib/engine/shoot");
      const j = await analyzeProduct(file.file, extras.map((e) => e.file), name.trim(), description.trim(), accessCode);
      setAnalysis({ status: "done", source: j.source, attempts: j.attempts });
      applyProfile(j.profile);
    } catch (e) {
      setAnalysis({ status: "done", source: "keywords", note: e.message });
      applyProfile(fallbackProfile(name, description));
    }
  }
  const editProfile = (k, v) => setProfile((p) => ({ ...p, [k]: v }));
  const recategorize = (c) => { applyProfile({ ...profile, category: c }); };

  const cat = profile ? getCategory(profile.category) : null;
  const lifestyleOptions = profile ? [...profile.environments.map((e, i) => [`ai${i}`, `AI idea: ${e}`]), ...cat.lifestyle.map((l) => [l[0], l[1]])] : [];
  const backs = backdrop === "auto" ? dir?.backdrops || ["red"] : [backdrop];
  const selection = useMemo(() => Object.fromEntries(Object.entries(sel).map(([g, v]) => [g, on[g] ? v : []])), [sel, on]);
  const planned = profile ? planShots(selection, opts.count, { studioMode: opts.studioMode, backdrops: backs, order: dir?.order }) : [];
  const toggle = (g, id) => setSel((s) => ({ ...s, [g]: s[g].includes(id) ? s[g].filter((x) => x !== id) : [...s[g], id] }));

  async function runShot(shot, { promptOverride, replaceId } = {}) {
    const eng = await import("@/lib/engine/shoot");
    const refs = await eng.referenceBlobs(file.file, extras.map((e) => e.file));
    const ctx = { file: file.file, profile, aspect: opts.aspect, engine: opts.engine, refs, modelOpts, accessCode, promptOverride };
    let out = await eng.makeShot(shot, ctx);
    let qa = null;
    if (out.engine !== "browser" && opts.qa) {
      qa = await eng.qaCheck(file.file, out.blob, profile, accessCode).catch(() => null);
      if (qa?.verdict === "fail" && opts.retry && !promptOverride) {
        setProgress((p) => `${p} · QA found: ${qa.defects?.[0] || "product mismatch"}, retrying once`);
        try {
          const again = await eng.makeShot({ ...shot, seed: shot.seed + 101 }, { ...ctx, promptOverride: `${out.prompt} Important correction: ${qa.fix || "match the reference product exactly"}.` });
          const qa2 = await eng.qaCheck(file.file, again.blob, profile, accessCode).catch(() => null);
          if (!qa2 || qa2.product_match >= qa.product_match) { out = again; qa = qa2 || qa; }
        } catch { /* keep the first image */ }
      }
    }
    const item = { id: replaceId || crypto.randomUUID(), shot, title: shotTitle(shot, profile), blob: out.blob, url: URL.createObjectURL(out.blob), engine: out.engine, model: out.model,
      prompt: out.prompt, qa, aspect: opts.aspect, selected: true, interpretation: shot.interpretation };
    setResults((r) => (replaceId ? r.map((x) => (x.id === replaceId ? item : x)) : [...r, item]));
    return item;
  }

  async function generate() {
    if (!file || !profile) return;
    if (!planned.length) return setError("Pick at least one style.");
    setError(""); setBusy(true); stop.current = false;
    let quotaHit = false;
    for (let i = 0; i < planned.length; i++) {
      if (stop.current) break;
      const shot = { ...planned[i], seed: Math.floor(Math.random() * 1e9) };
      if (quotaHit && !shot.exact) continue;
      setProgress(`Shot ${i + 1} of ${planned.length}: ${shotTitle(shot, profile)}${shot.exact ? " (exact product)" : ""}`);
      try { await runShot(shot); }
      catch (e) {
        if (e.code === "quota" || e.code === "not_configured") {
          quotaHit = true;
          setError(e.code === "quota" ? `Free AI image allowance is used up for now (${e.message}). Studio and front shots still render in your browser.` :
            opts.engine === "puter" ? e.message : "No AI image engine is configured on the server (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN, or HF_TOKEN). Studio and front shots still work.");
        } else setResults((r) => [...r, { id: crypto.randomUUID(), shot, title: shotTitle(shot, profile), error: e.message }]);
      }
    }
    setProgress(""); setBusy(false);
  }

  async function regenerate(item, promptOverride) {
    setBusy(true); setProgress(`Regenerating: ${item.title}`);
    try { await runShot({ ...item.shot, seed: Math.floor(Math.random() * 1e9), variation: (item.shot.variation || 0) + 1, exact: promptOverride ? false : item.shot.exact }, { promptOverride, replaceId: item.id }); }
    catch (e) { setError(e.message); }
    setProgress(""); setBusy(false); setEditing(null);
  }

  const done = results.filter((r) => r.blob);
  const chosen = done.filter((r) => r.selected);
  const safe = (s) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_");
  const fname = (r, i) => `${safe(name || "product")}_${String(i + 1).padStart(2, "0")}_${safe(r.title || "shot")}_${r.aspect.replace(":", "x")}.png`;
  const download = (blob, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = n; a.click(); };
  async function downloadZip(list) {
    const { zipBlobs } = await import("@/lib/engine/shoot");
    download(await zipBlobs(list.map((r, i) => ({ name: fname(r, i), blob: r.blob }))), `${safe(name || "photoshoot")}_photoshoot.zip`);
  }
  async function saveProject() {
    const st = await import("@/lib/engine/store");
    const id = projectId || crypto.randomUUID();
    await st.saveProject({ id, name: name || "Untitled product", updatedAt: Date.now(), product: file.file, extras: extras.map((e) => e.file), description, profile, sel, on, modelOpts, backdrop, opts,
      images: done.map((r) => ({ id: r.id, blob: r.blob, title: r.title, prompt: r.prompt, engine: r.engine, model: r.model, qa: r.qa, shot: r.shot, aspect: r.aspect, interpretation: r.interpretation })) });
    setProjectId(id); setProjects(await st.listProjects());
  }
  async function loadProject(p) {
    setFile({ file: p.product, url: URL.createObjectURL(p.product) }); setExtras((p.extras || []).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
    setName(p.name); setDescription(p.description || ""); setProfile(p.profile); setDir(direct(p.profile)); setSel(p.sel); setOn(p.on); setModelOpts(p.modelOpts); setBackdrop(p.backdrop); setOpts(p.opts);
    setResults(p.images.map((r) => ({ ...r, url: URL.createObjectURL(r.blob), selected: true }))); setProjectId(p.id); setAnalysis({ status: "done", source: p.profile.source });
  }
  async function removeProject(id) { const st = await import("@/lib/engine/store"); await st.deleteProject(id); setProjects(await st.listProjects()); }
  async function toVideo() {
    const st = await import("@/lib/engine/store");
    await st.setHandoff({ product: file.file, name, description, images: chosen.map((r) => r.blob), aspect: opts.aspect });
    window.location.href = "/?from=photoshoot";
  }

  const engineInfo = (id) => engines?.engines?.find((e) => e.id === id);
  const anyServerEngine = engines?.engines?.some((e) => e.configured);

  return (
    <main className="page">
      <div className="page-head">
        <div><h1>Photoshoot</h1><p className="sub">One product photo in, a full professional shoot out: studio, angles, lifestyle, AI models and UGC.</p></div>
      </div>
      {error && <div className="error-box" data-testid="shoot-error">{error}</div>}

      <div className="shoot-grid">
        <section className="card">
          <h2><span className="stepno">1</span>Upload</h2>
          <div className={`drop big ${file ? "has" : ""}`} onClick={() => fileRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickMain(e.dataTransfer.files); }}>
            {file ? <img src={file.url} alt="Product" className="hero-img" /> : <><strong>Drop one product photo</strong><div className="hint">JPG, PNG or WebP, at least 200 px. Any background.</div></>}
          </div>
          <input ref={fileRef} type="file" data-testid="shoot-photo" accept={ACCEPT.join(",")} hidden onChange={(e) => pickMain(e.target.files)} />
          <div className="field" style={{ marginTop: 12 }}>
            <label>More real angles (optional, up to 3)</label>
            <div className="thumbs left">
              {extras.map((x, i) => <span key={x.url} className="thumb-x"><img src={x.url} alt="" /><button type="button" onClick={() => setExtras((e) => e.filter((_, j) => j !== i))} aria-label="Remove">✕</button></span>)}
              {extras.length < 3 && <button type="button" className="mini" onClick={() => extraRef.current?.click()}>+ Add side / back / top</button>}
            </div>
            <span className="hint">Real photos of other sides make every angle more accurate.</span>
            <input ref={extraRef} type="file" data-testid="shoot-extra" multiple accept={ACCEPT.join(",")} hidden onChange={(e) => pickExtras(e.target.files)} />
          </div>
          <div className="field"><label htmlFor="pname">Product name (optional)</label><input id="pname" className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Noir Eau de Parfum" /></div>
          <div className="field"><label htmlFor="pdesc">Notes (optional)</label><textarea id="pdesc" className="textarea" rows={2} value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} placeholder="Who it is for, what makes it special" /></div>
          <div className="field"><label htmlFor="pcode">Access code (if your deployment uses one)</label><input id="pcode" className="input" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} /></div>
          <button type="button" className="btn btn-primary" data-testid="analyze" disabled={!file || analysis.status === "busy"} onClick={analyze}>
            {analysis.status === "busy" ? "Analysing product…" : profile ? "Analyse again" : "Analyse product"}
          </button>
          {projects.length > 0 && (
            <div className="field" style={{ marginTop: 16 }}><label>Saved projects</label>
              {projects.map((p) => <div key={p.id} className="proj"><button type="button" className="linkish" onClick={() => loadProject(p)}>{p.name}</button><span className="hint">{p.images.length} images</span><button type="button" className="mini" onClick={() => removeProject(p.id)}>Delete</button></div>)}
            </div>
          )}
        </section>

        <section className="card">
          <h2><span className="stepno">2</span>AI product analysis</h2>
          {!profile ? <p className="hint">Upload a photo and press Analyse. The AI reads the product type, colours, materials, printed text, audience and how it is used, then plans the shoot.</p> : (
            <div data-testid="profile">
              <div className="chips" style={{ marginBottom: 10 }}>
                <span className="chip">{analysis.source === "keywords" ? "Basic (no vision AI available)" : `Analysed by ${analysis.source}`}</span>
                {analysis.note && <span className="chip bad">{analysis.note}</span>}
              </div>
              <div className="row2">
                <div className="field"><label>Category</label>
                  <select className="select" value={profile.category} data-testid="category" onChange={(e) => recategorize(e.target.value)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>
                <div className="field"><label>Product type</label><input className="input" value={profile.product_type} onChange={(e) => editProfile("product_type", e.target.value)} /></div>
              </div>
              <div className="field"><label>Printed text to keep exactly</label>
                <input className="input" data-testid="visible-text" value={profile.visible_text.join(" | ")} onChange={(e) => editProfile("visible_text", e.target.value.split("|").map((s) => s.trim()).filter(Boolean))} placeholder="Separate with |" />
                <span className="hint">Correct this if the AI misread anything: every prompt tells the image model to keep this wording.</span></div>
              <div className="row2">
                <div className="field"><label>Colours</label><input className="input" value={profile.colors.map((c) => c.name).join(", ")} onChange={(e) => editProfile("colors", e.target.value.split(",").map((s) => ({ name: s.trim(), hex: "" })).filter((c) => c.name))} /></div>
                <div className="field"><label>Materials / finish</label><input className="input" value={[...profile.materials, profile.finish].filter(Boolean).join(", ")} onChange={(e) => { const v = e.target.value.split(",").map((s) => s.trim()).filter(Boolean); editProfile("materials", v); editProfile("finish", ""); }} /></div>
              </div>
              <div className="kv-list">
                {profile.audience && <div><b>Audience</b> {profile.audience}</div>}
                {profile.features.length > 0 && <div><b>Features</b> {profile.features.join(", ")}</div>}
                {profile.lighting && <div><b>Best light</b> {profile.lighting}</div>}
                <div><b>Positioning</b> {profile.price_tier}</div>
              </div>
            </div>
          )}
        </section>
      </div>

      {profile && (
        <section className="card" style={{ marginTop: 18 }}>
          <h2><span className="stepno">3</span>Creative direction</h2>
          {dir && <ul className="reasons">{dir.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          {GROUPS.map((g) => {
            const items = g.id === "studio" ? STUDIO.map((s) => [s.id, s.name, s.hint]) : g.id === "angles" ? ANGLES.map((a) => [a.id, a.name, a.known ? "Faithful to your photo" : "AI interpretation"])
              : g.id === "lifestyle" ? lifestyleOptions : g.id === "model" ? cat.poses.map((p) => [p[0], p[1], p[2]]) : UGC.filter((u) => true).map((u) => [u.id, u.name, cat.ugc.includes(u.id) ? "Fits this product" : ""]);
            return (
              <div key={g.id} className={`group ${on[g.id] ? "" : "off"}`} data-testid={`group-${g.id}`}>
                <div className="group-head">
                  <label className="switch"><input type="checkbox" checked={on[g.id]} onChange={(e) => setOn((o) => ({ ...o, [g.id]: e.target.checked }))} /> <b>{g.label}</b></label>
                  <span className="hint">{g.hint}</span>
                </div>
                {on[g.id] && <div className="pills">{items.map(([id, label, hint]) => (
                  <button type="button" key={id} title={hint} className={`pill ${sel[g.id].includes(id) ? "on" : ""}`} aria-pressed={sel[g.id].includes(id)} onClick={() => toggle(g.id, id)}>{label}</button>
                ))}</div>}
                {g.id === "model" && on.model && (
                  <div className="model-opts">
                    {Object.entries(MODEL_OPTIONS).map(([k, list]) => (
                      <div className="field" key={k}><label>{{ gender: "Model", age: "Age", look: "Look", light: "Light" }[k]}</label>
                        <select className="select" value={modelOpts[k]} onChange={(e) => setModelOpts((m) => ({ ...m, [k]: e.target.value }))}>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
                    ))}
                  </div>
                )}
                {g.id === "studio" && on.studio && (
                  <div className="row2" style={{ marginTop: 8 }}>
                    <div className="field"><label>Campaign colours</label>
                      <div className="swatches">
                        <button type="button" className={`sw auto ${backdrop === "auto" ? "on" : ""}`} onClick={() => setBackdrop("auto")}>Auto</button>
                        {BACKDROPS.map((b) => <button type="button" key={b.id} aria-label={b.name} title={b.name} className={`sw ${backdrop === b.id ? "on" : ""}`} style={{ background: b.hex }} onClick={() => setBackdrop(b.id)} />)}
                      </div>
                      <span className="hint">{backdrop === "auto" ? `Picked for your product: ${backs.map((b) => getBackdrop(b).name).join(", ")}` : getBackdrop(backdrop).name}</span></div>
                    <div className="field"><label>Studio render</label>
                      <Segmented name="Studio render" value={opts.studioMode} onChange={(v) => setOpts((o) => ({ ...o, studioMode: v }))} options={[{ value: "exact", label: "Exact product" }, { value: "ai", label: "AI photo" }]} />
                      <span className="hint">{opts.studioMode === "exact" ? "Your real product on the set: label 100% correct, no AI quota." : "AI re-photographs it: more realistic light, label can drift."}</span></div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {profile && (
        <section className="card" style={{ marginTop: 18 }}>
          <h2><span className="stepno">4</span>Generate</h2>
          <div className="gen-row">
            <div className="field"><label>Aspect ratio</label>
              <Segmented name="Aspect" value={opts.aspect} onChange={(v) => setOpts((o) => ({ ...o, aspect: v }))} options={Object.entries(ASPECTS).map(([k, a]) => ({ value: k, label: k, hint: a.label }))} />
              <span className="hint">{ASPECTS[opts.aspect].label}</span></div>
            <div className="field"><label>Images</label>
              <Segmented name="Count" value={opts.count} onChange={(v) => setOpts((o) => ({ ...o, count: v }))} options={COUNTS.map((n) => ({ value: n, label: String(n) }))} /></div>
          </div>
          <div className="field"><label>AI image engine</label>
            <Segmented name="Engine" value={opts.engine} onChange={(v) => setOpts((o) => ({ ...o, engine: v }))} options={ENGINE_OPTS} />
            <span className="hint">{ENGINE_OPTS.find((e) => e.value === opts.engine).hint}.
              {opts.engine !== "puter" && engines && <> Server engines: {engines.engines.map((e) => `${e.label} ${e.configured ? "ready" : "not set up"}`).join(" · ")}.</>}
              {opts.engine === "puter" && " A Puter sign-in window opens the first time; usage counts against that Puter account, not this app."}
              {opts.engine === "best" && engineInfo("cf9b")?.configured && " klein 9B weights are non-commercial: check the licence before selling those images."}</span></div>
          <div className="chips" style={{ margin: "6px 0 12px" }}>
            <label className="switch"><input type="checkbox" checked={opts.qa} onChange={(e) => setOpts((o) => ({ ...o, qa: e.target.checked }))} /> Quality check each AI image</label>
            <label className="switch"><input type="checkbox" checked={opts.retry} disabled={!opts.qa} onChange={(e) => setOpts((o) => ({ ...o, retry: e.target.checked }))} /> Auto-fix one failed image</label>
          </div>
          <div className="plan" data-testid="plan">{planned.map((s, i) => <span key={i} className={`chip ${s.exact ? "ok" : ""}`}>{i + 1}. {shotTitle(s, profile)}{s.exact ? " · exact" : s.interpretation ? " · AI interpretation" : ""}</span>)}</div>
          {!anyServerEngine && opts.engine !== "puter" && engines && <p className="hint">No server image engine is set up yet, so only exact studio and front shots will render. Add Cloudflare or Hugging Face keys in Vercel, or pick Nano Banana (Puter).</p>}
          <div className="set-actions" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" data-testid="generate-shoot" disabled={busy || !planned.length} onClick={generate}>{busy ? "Working…" : `Generate ${planned.length} images`}</button>
            {busy && <button type="button" className="btn" onClick={() => { stop.current = true; }}>Stop after this image</button>}
          </div>
          {progress && <p className="hint" data-testid="shoot-progress">{progress}</p>}
        </section>
      )}

      {results.length > 0 && (
        <section className="card" style={{ marginTop: 18 }} data-testid="gallery">
          <h2><span className="stepno">5</span>Your photoshoot <span className="hint">({done.length} images, {chosen.length} selected)</span></h2>
          <div className="set-bar">
            <button type="button" className="mini" onClick={() => setResults((r) => r.map((x) => ({ ...x, selected: true })))}>Select all</button>
            <button type="button" className="mini" onClick={() => setResults((r) => r.map((x) => ({ ...x, selected: false })))}>Clear</button>
            <button type="button" className="mini" data-testid="zip" disabled={!chosen.length} onClick={() => downloadZip(chosen)}>Download ZIP ({chosen.length})</button>
            <button type="button" className="mini" data-testid="save-project" onClick={saveProject}>{projectId ? "Save changes" : "Save project"}</button>
            <button type="button" className="mini accent" data-testid="to-video" disabled={!chosen.length} onClick={toVideo}>Make video ad from {chosen.length}</button>
          </div>
          <div className="shots">
            {results.map((r, i) => r.error ? (
              <div key={r.id} className="shot err"><div className="shot-img"><span className="hint">{r.error}</span></div><div className="shot-meta"><b>{r.title}</b></div></div>
            ) : (
              <div key={r.id} className={`shot ${r.selected ? "sel" : ""}`} data-testid="shot">
                <div className="shot-img" style={{ aspectRatio: r.aspect.replace(":", "/") }} onClick={() => setResults((x) => x.map((y) => (y.id === r.id ? { ...y, selected: !y.selected } : y)))}>
                  <img src={r.url} alt={r.title} />
                  <span className={`pick ${r.selected ? "on" : ""}`}>{r.selected ? "✓" : ""}</span>
                  {r.interpretation && <span className="badge ai tl">AI interpretation</span>}
                </div>
                <div className="shot-meta">
                  <b>{r.title}</b>
                  <div className="chips">
                    <span className="chip">{r.engine === "browser" ? "Exact product" : r.engine}</span>
                    {r.qa && <span className={`chip ${r.qa.verdict === "pass" ? "ok" : r.qa.verdict === "fail" ? "bad" : ""}`} title={[...(r.qa.defects || []), r.qa.text_ok === false ? "text wrong" : ""].filter(Boolean).join(", ")}>QA {r.qa.verdict} · match {r.qa.product_match}/10</span>}
                  </div>
                  {r.qa?.defects?.length > 0 && <div className="hint">{r.qa.defects.join(", ")}</div>}
                  <div className="shot-actions">
                    <button type="button" className="mini" onClick={() => download(r.blob, fname(r, i))}>Download</button>
                    <button type="button" className="mini" disabled={busy} onClick={() => regenerate(r)}>Regenerate</button>
                    <button type="button" className="mini" disabled={busy} onClick={() => setEditing({ id: r.id, prompt: r.prompt || buildPrompt({ ...r.shot, exact: false }, profile, { refsCount: 1 + extras.length, modelOpts }) })}>Edit prompt</button>
                  </div>
                  {editing?.id === r.id && (
                    <div className="field" style={{ marginTop: 8 }}>
                      <textarea className="textarea" rows={6} value={editing.prompt} onChange={(e) => setEditing({ ...editing, prompt: e.target.value })} />
                      <div className="shot-actions"><button type="button" className="mini accent" disabled={busy} onClick={() => regenerate(r, editing.prompt)}>Generate with this prompt</button><button type="button" className="mini" onClick={() => setEditing(null)}>Cancel</button></div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
