"use client";
import { TEMPLATES } from "@/lib/shared/templates";
import { useEffect, useMemo, useRef, useState } from "react";
import { ASPECTS, CATEGORIES, STUDIO, ANGLES, UGC, MODEL_OPTIONS, CAST, KID_BLOCKED, ETHNICITY, getCategory, direct, planShots, shotTitle, buildPrompt, fallbackProfile, baseScene } from "@/lib/shared/shoot";
import { BACKDROPS, getBackdrop } from "@/lib/shared/studio";
import { useCredits, view, fmtIn, fmtAt } from "@/lib/engine/credits";
import { Bolt } from "@/components/AppShell";
import { LOOKS, pexels } from "@/components/Landing";

const GROUPS = [
  { id: "studio", label: "Studio", hint: "Your exact product on a set. Unlimited, no AI." },
  { id: "angles", label: "Angles", hint: "Front is exact, other sides are AI interpretations." },
  { id: "lifestyle", label: "Lifestyle", hint: "Settings that fit this product." },
  { id: "model", label: "On model", hint: "Your cast wearing, holding or using it." },
  { id: "ugc", label: "UGC", hint: "Phone-shot, natural social content." },
];
const eng_PUTER = [
  { id: "google/gemini-3-pro-image", label: "Premium 1" },
  { id: "google/gemini-3.1-flash-image", label: "Premium 2" },
  { id: "openai/gpt-image-2", label: "Premium 3" },
  { id: "black-forest-labs/flux-2-pro", label: "Premium 4" },
  { id: "x-ai/grok-imagine-image-2.0", label: "Premium 5" },
];
import { BRAINS, brainOf } from "@/lib/shared/brains";
import { plain } from "@/lib/ui/plain";
const ENGINES = [
  { value: "auto", label: "Auto", sub: "Picks the best one for you", cost: 1, tag: "Recommended" },
  { value: "fast", label: "Fast", sub: "Quick results, good for trying ideas", cost: 1 },
  { value: "grok", label: "Creative", sub: "Bolder light and scenes", cost: 1 },
  { value: "best", label: "High quality", sub: "Closest to your real product", cost: 3 },
  { value: "puter", label: "Premium", sub: "Uses your own free account", cost: 0, tag: "Pro models" },
];
const COUNTS = [4, 8, 12, 16, 24, 48];
const VARIANTS = [0, 2, 4, 8, 12];
const ASPECT_BOX = { "1:1": [16, 16], "4:5": [14, 17.5], "9:16": [11, 19.5], "16:9": [20, 11.25], "3:2": [19, 12.7] };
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

function Chip({ id, label, value, children, wide, pop, onToggle }) {
  return (
    <div className={`pop ${pop === id ? "open" : ""}`}>
      <button type="button" className="chipbtn" data-testid={`pop-${id}`} aria-expanded={pop === id} onClick={() => onToggle(id)}>
        <span className="cb-l">{label}</span><b>{value}</b><span className="cb-car" aria-hidden="true">▾</span>
      </button>
      {pop === id && <div className={`pop-panel ${wide ? "wide" : ""}`} role="dialog" aria-label={label}>{children}</div>}
    </div>
  );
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
  const [brain, setBrainState] = useState("auto");
  const [copyInfo, setCopyInfo] = useState(null);
  useEffect(() => { try { setBrainState(brainOf(localStorage.getItem("lumio.brain"))); } catch {} }, []);
  const setBrain = (v) => { setBrainState(v); try { localStorage.setItem("lumio.brain", v); } catch {} };
  const [opts, setOpts] = useState({ aspect: "4:5", count: 4, engine: "auto", variants: 0, studioMode: "exact", lock: true, puterModel: "google/gemini-3-pro-image", qa: true, retry: true, keepModel: true, oneSet: false });
  const [castRef, setCastRef] = useState(null);   // { sig, blob, url, own } the model's face and body for every people shot
  const [castBusy, setCastBusy] = useState(false);
  const ownRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [runs, setRuns] = useState([]);       // { id, title, meta, items: [...] }
  const [busy, setBusy] = useState(false);
  const coverNo = useRef(0);
  const tplNo = useRef({});
  const [styleRef, setStyleRef] = useState(null);       // { style, preview, source }
  const [styleUrl, setStyleUrl] = useState("");
  const [styleBusy, setStyleBusy] = useState(false);
  const styleFile = useRef(null);
  // art direction for one shot: the user's reference wins, otherwise a category template (Pinterest-researched)
  async function pickStyle(shot, prof) {
    if (styleRef?.style) return styleRef.style;
    if (opts.template === "none") return null;
    const kind = shot.group === "model" ? "model" : shot.group === "lifestyle" ? "product" : null;
    if (!kind) return null;
    const T = await import("@/lib/shared/templates");
    const { pal } = await (await import("@/lib/engine/shoot")).productCutout(file.file);
    const palHex = [pal.accent, pal.dark, pal.light].filter(Boolean);
    const fixed = opts.template && opts.template !== "auto" ? T.templateById(opts.template) : null;
    if (fixed && fixed.kind === kind) return T.templateStyle(fixed, palHex);
    const list = T.templatesFor(prof?.category, kind);
    const n = (tplNo.current[kind] = (tplNo.current[kind] ?? -1) + 1);
    if (kind === "product" && shot.style?.startsWith("ai") && n % 2 === 1) return null;   // keep the AI director's own ideas in the mix
    return T.templateStyle(list[n % list.length], palHex);
  }
  async function loadStyle(src) {
    setStyleBusy(true); setError("");
    try { const eng = await import("@/lib/engine/shoot"); setStyleRef(await eng.readStyle(src, accessCode)); setStyleUrl(""); }
    catch (e) { setError(plain(e)); } finally { setStyleBusy(false); }
  }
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
    import("@/lib/engine/store").then(async (m) => {
      const list = await m.listProjects(); setProjects(list);
      const h = await m.takeHandoff("open").catch(() => null); // dashboard "Open" hands a project id over
      const p = h && list.find((x) => x.id === h.projectId); if (p) loadProject(p);
    }).catch(() => {});
    try { setAccessCode(localStorage.getItem("ugc-access") || ""); } catch {}
  }, []);
  useEffect(() => { document.querySelector(".cscroll")?.scrollTo({ top: 0, behavior: "smooth" }); }, [runs.length, analysis.status]);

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
      if (j.profile?.product_box) (await import("@/lib/engine/shoot")).setProductBox(file.file, j.profile.product_box);
      let prof = j.profile;
      setCopyInfo(null);
      if (brain !== "auto") {
        try {
          const c = await (await import("@/lib/engine/shoot")).writeCopy(prof, brain, accessCode);
          prof = { ...prof, ad_copy: { ...(prof.ad_copy || {}), ...Object.fromEntries(Object.entries(c.ad_copy).filter(([, v]) => (Array.isArray(v) ? v.length : v))) }, headlines: c.headlines };
          setCopyInfo({ provider: c.provider, brain, headlines: c.headlines });
        } catch (e) { setCopyInfo({ error: e.message, brain }); }
      }
      setAnalysis({ status: "done", source: j.source });
      return { p: prof, d: applyProfile(prof) };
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

  // credits: the visitor's 5-hour allowance and which free engines are used up (store fed by the AppShell fetch watcher)
  const credits = view(useCredits());
  const [tab, setTab] = useState("all");
  // seconds the current image has been waiting, so a slow free engine reads as "queued", not frozen
  const [tick, setTick] = useState(0);
  const stepAt = useRef(Date.now());
  useEffect(() => { stepAt.current = Date.now(); }, [progress.text]);
  useEffect(() => { if (!busy) return; const t = setInterval(() => setTick(Math.round((Date.now() - stepAt.current) / 1000)), 1000); return () => clearInterval(t); }, [busy]);
  const [adv, setAdv] = useState(false);
  const [pop, setPop] = useState(null);
  const dockRef = useRef(null);
  const [autoRun, setAutoRun] = useState(false);
  useEffect(() => {
    if (!pop) return;
    const f = (e) => { if (!e.target.closest?.(".pop")) setPop(null); };
    const k = (e) => { if (e.key === "Escape") setPop(null); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [pop]);
  // started from the home page composer: product, prompt, model and format arrive through IndexedDB, then the shoot runs
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("from") !== "home") return;
    import("@/lib/engine/store").then(async ({ takeHandoff }) => {
      const h = await takeHandoff("start");
      window.history.replaceState(null, "", "/studio");
      if (!h?.product) return;
      const f = h.product instanceof File ? h.product : new File([h.product], "product.png", { type: h.product.type || "image/png" });
      await pickMain([f]);
      if (h.prompt) setPrompt(h.prompt);
      if (h.cast) pickCast(h.cast);
      if (h.aspect && ASPECTS[h.aspect]) setOpts((o) => ({ ...o, aspect: h.aspect }));
      setAutoRun(true);
    }).catch(() => {});
  }, []);
  useEffect(() => { if (autoRun && file && !busy) { setAutoRun(false); run(); } }, [autoRun, file]);
  useEffect(() => { if (credits.ready && !credits.choice(opts.engine).available && opts.engine !== "auto" && opts.engine !== "puter") setOpts((o) => ({ ...o, engine: "auto" })); }, [credits.ready, opts.engine, credits.pools.map((p) => p.state).join()]);
  const castSig = JSON.stringify({ c: cast.cast, a: cast.age, e: cast.ethnicity, l: cast.look, li: cast.light });
  const isPerson = (c) => !["none", "hands"].includes(c);
  const PERSON_UGC = ["mirror_selfie", "influencer", "everyday", "premium_casual", "vanity"];
  const peopleShot = (shot, c) => isPerson(c) && (shot.group === "model" || shot.group === "custom" || shot.group === "set" || (shot.group === "ugc" && PERSON_UGC.includes(shot.style)));

  async function ensureCast(force = false, category = profile?.category) {
    if (!force && castRef && (castRef.own || castRef.sig === castSig)) return castRef;
    setCastBusy(true);
    try {
      const eng = await import("@/lib/engine/shoot");
      const out = await eng.makeCast(cast, { engine: opts.engine, accessCode, category, puterModel: opts.puterModel });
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
    const ctx = { file: file.file, profile: ctxExtra.profile, aspect: opts.aspect, engine: opts.engine, refs, refRoles: roles, modelOpts: cast, accessCode, promptOverride: ctxExtra.promptOverride, lock: opts.lock !== false, puterModel: opts.puterModel, style: await pickStyle(shot, ctxExtra.profile) };
    // hand lock: swap the AI's copy of the product for the real photo, fingers kept on top
    // hand lock only for things held in the hand: never for worn or carried products (watch, clothes, shoes, bags, jewellery, glasses)
    const WORN = ["apparel", "footwear", "bag", "jewelry", "watch", "eyewear", "hat"];
    const relock = async (o, rawQa) => {
      if (o.locked || o.engine === "browser" || shot.group === "angle" || opts.handLock === false || WORN.includes(ctxExtra.profile?.category)) return o;
      try {
        const hl = await import("@/lib/engine/handlock");
        const loc = await hl.locateProduct(file.file, o.blob, ctxExtra.profile, accessCode, eng.shrink);
        if (loc) o = { ...o, productBox: loc.box };
        if (!loc || loc.side !== "front") return o;
        const [W, H] = ASPECTS[opts.aspect].size;
        const { cut } = await eng.productCutout(file.file);
        if (["model", "ugc"].includes(shot.group) && !loc.inHand) return o;   // only swap a product that is actually held
        const r = await hl.handLock({ file: file.file, blob: o.blob, cut, loc, W, H });
        if (!r) return o;
        // check the result: keep it only if QA says it is at least as good as the AI photo
        if (opts.qa !== false) {
          const q2 = await eng.qaCheck(file.file, r.blob, ctxExtra.profile, accessCode).catch(() => null);
          if (q2 && (q2.verdict === "fail" || q2.product_visible === false || q2.product_match < Math.max(7, rawQa?.product_match ?? 0))) return o;
        }
        return { ...o, blob: r.blob, handLocked: r.how, model: `${o.model || o.engine} + real product`, productBox: loc.box };
      } catch (e) { console.warn("hand lock skipped:", e.message); return o; }
    };
    // QA judges the raw AI photo (so a missing or tiny product is caught and retried); hand lock runs after
    let out = await eng.makeShot(shot, ctx);
    let qa = null;
    if (out.engine !== "browser" && !out.locked && opts.qa) {
      qa = await eng.qaCheck(file.file, out.blob, ctxExtra.profile, accessCode).catch(() => null);
      // retry when QA fails, or when it only warns but the product clearly drifted
      // people shots must show the product big enough to sell it (a watch at 1% of the frame is not an ad)
      const cat0 = ctxExtra.profile?.category;
      const minArea = !["model", "ugc"].includes(shot.group) || ["apparel", "footwear"].includes(cat0) ? 0 : ["watch", "jewelry", "eyewear"].includes(cat0) ? 2 : 3.5;
      const small = (q) => q && typeof q.product_area === "number" && q.product_area < minArea;
      // people shots must show the right product: 8/10 or better, else retry (and swap for an exact shot if it still fails)
      const need = ["model", "ugc"].includes(shot.group) ? 8 : 7;
      const bad = (q) => q && (q.verdict === "fail" || q.product_match < need || q.product_visible === false || small(q));
      if (bad(qa) && opts.retry && !ctxExtra.promptOverride) {
        setProgress((p) => ({ ...p, text: `${p.text} · QA: ${qa.defects?.[0] || "mismatch"}, fixing` }));
        try {
          const fix = qa.product_visible === false ? "the product is missing or too small: show it large, sharp and clearly visible"
            : small(qa) ? "the product is far too small: use a much tighter close-up so the product fills at least a fifth of the image width, sharp and in focus, close to the camera"
            : qa.fix || "match the reference product exactly";
          const again = await eng.makeShot({ ...shot, seed: shot.seed + 101 }, { ...ctx, promptOverride: `${out.prompt} Important correction: ${fix}.` });
          const qa2 = await eng.qaCheck(file.file, again.blob, ctxExtra.profile, accessCode).catch(() => null);
          const better = qa2 && qa2.product_visible !== false && qa2.product_match >= 7 && (qa2.product_match >= qa.product_match || (small(qa) && (qa2.product_area || 0) > (qa.product_area || 0) * 1.5));
          if (!qa2 || better) { out = again; qa = qa2 || qa; }
        } catch { /* keep first */ }
      }
    }
    // never show a broken people shot: if QA still fails after the retry, swap it for an exact product-lock
    // shot on one of the category's templates (the real product pixels, so it can't be wrong)
    const stillBad = qa && (qa.verdict === "fail" || qa.product_visible === false || qa.product_match < 7);
    if (stillBad && !ctxExtra.promptOverride && ["model", "ugc"].includes(shot.group) && opts.lock !== false) {
      try {
        const T = await import("@/lib/shared/templates");
        const { pal } = await eng.productCutout(file.file);
        const list = T.templatesFor(ctxExtra.profile?.category, "product");
        const t = list[(shot.seed || 0) % list.length];
        const st = T.templateStyle(t, [pal.accent, pal.dark, pal.light].filter(Boolean));
        const swap = await eng.makeShot({ group: "lifestyle", style: "ai0", seed: shot.seed + 303, variation: shot.variation }, { ...ctx, style: st });
        if (swap?.locked) { out = { ...swap, swapped: true }; qa = null; ctx.style = st; }
      } catch (e) { console.warn("swap skipped:", e.message); }
    }
    // the real product only goes in when QA saw the AI's copy where it belongs
    if (!out.swapped && !(qa && (qa.product_visible === false || qa.verdict === "fail"))) out = await relock(out, qa);
    const item = { id: replaceId || crypto.randomUUID(), shot, ctxRefs: { castRef: ctxExtra.castRef, setRef: ctxExtra.setRef, cast: ctxExtra.cast }, title: ctx.style?.template && !ctxExtra.promptOverride ? `${shot.group === "model" && !out.swapped ? shotTitle(shot, ctxExtra.profile) : "Template"} · ${ctx.style.summary}` : shotTitle(shot, ctxExtra.profile), blob: out.blob, url: URL.createObjectURL(out.blob), engine: out.engine, model: out.model, locked: !!out.locked, handLocked: out.handLocked || null, swapped: !!out.swapped,
      prompt: out.prompt, qa, aspect: opts.aspect, selected: true, interpretation: shot.interpretation };
    setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: replaceId ? r.items.map((x) => (x.id === replaceId ? item : x)) : [...r.items, item] })));
    // ad variants: reframes, grades and copy versions of this AI photo, made in the browser (no AI call)
    if (!replaceId && ctxExtra.variants > 0 && out.engine !== "browser") {
      try {
        const { adVariants } = await import("@/lib/engine/variants");
        const vs = await adVariants(out.blob, { n: ctxExtra.variants, aspect: opts.aspect, copy: name ? { brand: name, headline: ctxExtra.profile?.features?.[0] || name } : null });
        const vItems = vs.map((v) => ({ id: crypto.randomUUID(), variant: true, parent: item.id, shot, title: `${item.title} · ${v.label}`, blob: v.blob, url: URL.createObjectURL(v.blob), engine: "variant", model: "browser", prompt: out.prompt, aspect: v.aspect, selected: true }));
        setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: [...r.items, ...vItems] })));
      } catch { /* variants are a bonus; the photo itself is already saved */ }
    }
    // editorial cover ads: magazine-style designs on top of the photo (3 layouts for the cover pose, 1 otherwise)
    if (!replaceId && out.engine !== "browser" && opts.covers !== false) {
      try {
        const [{ makeCover, coverCopy, COVER_LAYOUTS, paletteRoles }, { pal }] = await Promise.all([import("@/lib/engine/cover"), eng.productCutout(file.file)]);
        const st = ctx.style;
        // where the product is, so no cover text, band or numeral ever sits on it
        let box = out.productBox || null;
        if (!box && opts.qa !== false) {
          const loc = await (await import("@/lib/engine/handlock")).locateProduct(file.file, out.blob, ctxExtra.profile, accessCode, eng.shrink).catch(() => null);
          box = loc?.box || null;
        }
        const roles = st?.palette?.length ? paletteRoles(st.palette) : {};
        const copy = coverCopy(ctxExtra.profile, name, { ...pal, ...Object.fromEntries(Object.entries(roles).filter(([, v]) => v)) }, st?.headline);
        const isCover = shot.group === "model" && shot.style === "cover";
        const ordered = st ? [...COVER_LAYOUTS.filter((l) => l.id === st.layout), ...COVER_LAYOUTS.filter((l) => l.id !== st.layout)] : COVER_LAYOUTS;
        const layouts = isCover ? ordered.slice(0, 3) : [st?.layout ? ordered[0] : ordered[coverNo.current % ordered.length]];
        const cItems = [];
        for (const l of layouts) {
          coverNo.current++;
          const b = await makeCover(out.blob, copy, { layout: l.id, number: coverNo.current, depth: peopleShot(shot, ctxExtra.cast || cast.cast) || isCover, avoid: box });
          cItems.push({ id: crypto.randomUUID(), variant: true, cover: true, parent: item.id, shot, title: `${item.title} · ${l.label}`, blob: b, url: URL.createObjectURL(b), engine: "cover", model: "browser", prompt: out.prompt, aspect: opts.aspect, selected: true });
        }
        setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: [...r.items, ...cItems] })));
      } catch (e) { console.warn("cover skipped:", e.message); }
    }
    return item;
  }

  async function run() {
    if (!file) { setError("Add a product photo first (the + button)."); return; }
    setError(""); setBusy(true); setPop(null); tplNo.current = {}; stop.current = false;
    let p = profile, d = dir;
    if (!p || analysis.status !== "done") { setProgress({ text: "Analysing your product", done: 0, total: 0 }); ({ p, d } = await analyze()); }
    const sel2 = p === profile ? selection : Object.fromEntries(Object.entries({ studio: d.studio, angles: d.angles, lifestyle: d.lifestyle, model: d.model, ugc: d.ugc }).map(([g, v]) => [g, on[g] ? v : []]));
    const castNow = p === profile || castTouched.current ? (cast.cast === "kid" && KID_BLOCKED.includes(p.category) ? "woman" : cast.cast) : d.modelOpts.cast;
    const shots = planShots(sel2, opts.count, { studioMode: opts.studioMode, backdrops: backdrop === "auto" ? d.backdrops : [backdrop], order: d.order, customText: prompt, cast: castNow,
      oneSet: opts.oneSet, setScene: baseScene(p, castNow) });
    if (!shots.length) { setError("Turn on at least one shoot style in Run settings."); setBusy(false); return; }
    const runId = crypto.randomUUID();
    const castLabel = (castNow === "none" ? "no model" : CAST.find((c) => c.id === castNow)?.label.toLowerCase()) + (opts.oneSet ? " · one set" : "");
    setRuns((rs) => [...rs, { id: runId, title: prompt.trim() || "AI-directed photoshoot", meta: `${shots.length} photos${opts.variants ? ` + up to ${opts.variants} ad variants each` : ""} · ${opts.aspect} · ${castLabel} · ${ENGINES.find((e) => e.value === opts.engine).label}`, items: [], at: Date.now() }]);
    let quotaHit = false, cref = null, setRef = null;
    if (opts.keepModel && shots.some((sh) => peopleShot(sh, castNow))) {
      setProgress({ text: castRef?.own || castRef?.sig === castSig ? "Using your model" : "Casting your model (same face and body in every shot)", done: 0, total: shots.length });
      try { cref = await ensureCast(false, p.category); } catch (e) { plain(e); setError("The same face could not be kept this time, so people may differ between photos."); }
    }
    for (let i = 0; i < shots.length; i++) {
      if (stop.current) break;
      const shot = { ...shots[i], seed: Math.floor(Math.random() * 1e9) };
      if (quotaHit && !shot.exact) continue;
      setProgress({ text: `${shotTitle(shot, p)}${shot.exact ? " · exact product" : ""}`, done: i, total: shots.length });
      try {
        const it = await runShot(shot, { profile: p, castRef: cref, setRef, cast: castNow, variants: opts.variants }, runId);
        if (opts.oneSet && !setRef && it?.blob && it.engine !== "browser") { const eng = await import("@/lib/engine/shoot"); setRef = await eng.refCopy(it.blob); }
      }
      catch (e) {
        if (e.code === "user_limit") {
          quotaHit = true;
          setError(`You have used all your credits for now. They refill${e.resetAt ? ` at ${fmtAt(e.resetAt)}` : " soon"}. Studio shots and ad variants keep working.`);
        } else if (e.code === "quota" || e.code === "not_configured") {
          quotaHit = true;
          setError(e.code === "quota" ? `Free AI image allowance is used up for now. Studio and front shots still render.` :
            opts.engine === "puter" ? plain(e) : "No AI image engine is set up on the server yet. Studio and front shots still work, or switch the engine to Premium.");
        } else setRuns((rs) => rs.map((r) => (r.id !== runId ? r : { ...r, items: [...r.items, { id: crypto.randomUUID(), shot, title: shotTitle(shot, p), error: plain(e), aspect: opts.aspect }] })));
      }
    }
    setProgress({ text: "", done: 0, total: 0 }); setBusy(false);
  }

  async function regenerate(runId, item, promptOverride) {
    setBusy(true); setProgress({ text: `Regenerating ${item.title}`, done: 0, total: 1 });
    try { await runShot({ ...item.shot, seed: Math.floor(Math.random() * 1e9), variation: (item.shot.variation || 0) + 1, exact: promptOverride ? false : item.shot.exact }, { profile, promptOverride, ...(item.ctxRefs || {}) }, runId, item.id); }
    catch (e) { setError(plain(e)); }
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
    const ok = Array.isArray(p.profile?.colors) && Array.isArray(p.profile?.materials) && Array.isArray(p.profile?.environments), prof = ok ? p.profile : null;
    setFile({ file: p.product, url: URL.createObjectURL(p.product) }); setExtras((p.extras || []).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
    setName(p.name); setDescription(p.description || ""); setProfile(prof); setDir(prof ? direct(prof) : null); if (ok) { setSel(p.sel); setOn(p.on); } setCast({ cast: "girl", age: "18-24", ethnicity: "any", ...p.modelOpts }); setBackdrop(p.backdrop); setOpts((o) => ({ ...o, ...p.opts }));
    if (p.castRef) { const eng = await import("@/lib/engine/shoot"); setCastRef({ ...p.castRef, url: URL.createObjectURL(p.castRef.blob), small: await eng.refCopy(p.castRef.blob) }); }
    const rs = p.runs || [{ id: "saved", title: "Saved images", meta: "", items: p.images }];
    setRuns(rs.map((r) => ({ ...r, items: r.items.map((x) => ({ ...x, url: URL.createObjectURL(x.blob), selected: true })) }))); setProjectId(p.id); setAnalysis({ status: "done", source: prof?.source || "saved" });
  }
  async function removeProject(id) { const st = await import("@/lib/engine/store"); await st.deleteProject(id); setProjects(await st.listProjects()); }
  async function toVideo() {
    const st = await import("@/lib/engine/store");
    await st.setHandoff({ product: file.file, name, description, images: chosen.map((r) => r.blob), aspect: opts.aspect });
    window.location.href = "/video?from=photoshoot";
  }

  const castInfo = CAST.find((c) => c.id === cast.cast);
  const planOpts = { studioMode: opts.studioMode, backdrops: backs, order: dir?.order, customText: prompt, cast: cast.cast, oneSet: opts.oneSet, setScene: "x" };
  const planned = profile ? planShots(selection, opts.count, planOpts) : null;
  const plannedCount = planned ? planned.length : opts.count;
  const aiCount = planned ? planned.filter((x) => !x.exact).length : prompt.trim() || opts.oneSet ? opts.count : Math.ceil(opts.count * 0.75);
  const engInfo = ENGINES.find((e) => e.value === opts.engine);
  const needCast = opts.keepModel && isPerson(cast.cast) && !(castRef && (castRef.own || castRef.sig === castSig));
  const estCost = engInfo.cost * (aiCount + (needCast ? 1 : 0));
  const totalOut = plannedCount + (opts.variants ? aiCount * opts.variants : 0);
  const u = credits.user;
  const empty = !runs.length && analysis.status === "idle";
  const kindOf = (it) => (it.cover ? "cover" : it.variant ? "variant" : it.engine === "browser" ? "studio" : "ai");
  const counts = { all: all.length, ai: all.filter((x) => kindOf(x) === "ai").length, cover: all.filter((x) => kindOf(x) === "cover").length, variant: all.filter((x) => kindOf(x) === "variant").length, studio: all.filter((x) => kindOf(x) === "studio").length };
  const showItem = (it) => it.error || tab === "all" || kindOf(it) === tab;
  const engineNote = (c) => c.available ? c.note : c.reason === "limit" ? `Your credits refill in ${fmtIn(c.refillAt - Date.now())}` : c.reason === "off" ? "Not set up on this server" : `Used up · refills ${c.refillAt ? `in ${fmtIn(c.refillAt - Date.now())}` : "soon"}`;

  const castChip = cast.cast === "none" ? "No model" : castInfo?.label || "Model";
  const castReady = castRef && (castRef.own || castRef.sig === castSig);
  const togglePop = (id) => setPop((p) => (p === id ? null : id));
  const choose = (fn) => (...a) => { fn(...a); setPop(null); };

  return (
    <div className="wk ps" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); file ? pickExtras(e.dataTransfer.files) : pickMain(e.dataTransfer.files); }}>
      <aside className="wk-side" aria-label="Photoshoot settings" ref={dockRef}>
        <div className="wk-scroll">
          <h1>Photoshoot</h1>
          <section className="wk-s"><h2>Product</h2>
            {file ? (
              <div className="ps-prod"><button type="button" className="ps-main" onClick={() => fileRef.current?.click()} title="Replace product photo"><img src={file.url} alt="Product" /><span>Replace</span></button>
                <div>{extras.map((x, i) => <span key={x.url} className="ps-ex"><img src={x.url} alt={`Side ${i + 1}`} /><button type="button" onClick={() => setExtras((e) => e.filter((_, j) => j !== i))} aria-label="Remove">✕</button></span>)}
                  {extras.length < 3 && <button type="button" className="ps-ex add" onClick={() => extraRef.current?.click()} aria-label="Add another side"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>}
                  <small>{extras.length ? `${extras.length + 1} sides added` : "Add the back or a side for truer angles"}</small></div></div>
            ) : (
              <button type="button" className="wk-drop" onClick={() => fileRef.current?.click()} data-testid="add-product"><i><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></i><b>Add a product photo</b><span>Drop it here, or browse. JPG, PNG or WebP</span></button>
            )}
            <input ref={fileRef} type="file" data-testid="shoot-photo" accept={ACCEPT.join(",")} hidden onChange={(e) => pickMain(e.target.files)} />
            <input ref={extraRef} type="file" data-testid="shoot-extra" multiple accept={ACCEPT.join(",")} hidden onChange={(e) => pickExtras(e.target.files)} />
          </section>
          <section className="wk-s"><h2><label htmlFor="ps-prompt">The shot</label><small>Optional</small></h2>
            <textarea id="ps-prompt" className="wk-text" data-testid="prompt" rows={3} value={prompt} maxLength={600} onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy && file) run(); }} placeholder="On a cafe table in morning light. Leave it empty and the whole shoot is planned for you." />
          </section>
          <section className="wk-s"><h2>Model</h2>
              <div className="cast2">
                {CAST.map((c) => {
                  const dis = c.id === "kid" && kidBlocked;
                  return <button type="button" key={c.id} className={`castc ${cast.cast === c.id ? "on" : ""}`} disabled={dis} title={dis ? "Not available for this product type" : c.hint} onClick={() => pickCast(c.id)} data-testid={`cast-${c.id}`}><Glyph id={c.id} /><span>{c.label}</span></button>;
                })}
              </div>
            <Chip pop={pop} onToggle={togglePop} id="cast" label="Age, look and face" value={<span className="cast-v" data-testid="castref">{isPerson(cast.cast) && opts.keepModel && (castBusy ? <i className="face busy" /> : castReady ? <img className="face" src={castRef.url} alt="Model reference" /> : null)}{isPerson(cast.cast) ? (castReady ? "Cast" : "Auto") : "Not used"}</span>} wide>
              {!["none", "hands"].includes(cast.cast) && (
                <div className="pgrid">
                  {castInfo?.ages?.length > 1 && <label>Age<select className="select" value={cast.age} onChange={(e) => setCast((o) => ({ ...o, age: e.target.value }))}>{castInfo.ages.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
                  <label>Ethnicity<select className="select" value={cast.ethnicity} onChange={(e) => setCast((o) => ({ ...o, ethnicity: e.target.value }))}>{ETHNICITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                  {cast.cast !== "kid" && <label>Look<select className="select" value={cast.look} onChange={(e) => setCast((o) => ({ ...o, look: e.target.value }))}>{MODEL_OPTIONS.look.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
                  <label>Light<select className="select" value={cast.light} onChange={(e) => setCast((o) => ({ ...o, light: e.target.value }))}>{MODEL_OPTIONS.light.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                </div>
              )}
              {isPerson(cast.cast) && (
                <div className="castref">
                  <label className="switch"><input type="checkbox" checked={opts.keepModel} onChange={(e) => setOpts((o) => ({ ...o, keepModel: e.target.checked }))} /><span className="knob" />Same face and body in every shot</label>
                  {opts.keepModel && (
                    <div className="castref-row">
                      <div className="castref-img">{castBusy ? <span className="shimmer">Casting…</span> : castReady ? <img src={castRef.url} alt="Model reference" onClick={() => setLightbox({ url: castRef.url, title: "Model reference" })} /> : <span className="hint">Made on first run</span>}</div>
                      <div className="castref-actions">
                        <button type="button" className="tbtn" disabled={castBusy || busy} onClick={() => ensureCast(true).catch((e) => setError(plain(e)))} data-testid="new-face">{castRef ? "New face" : "Cast now"}</button>
                        <button type="button" className="tbtn" onClick={() => ownRef.current?.click()}>Use my own photo</button>
                        {castRef?.own && <button type="button" className="linkish small" onClick={() => setCastRef(null)}>Remove my photo</button>}
                        <input ref={ownRef} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => useOwnModel(e.target.files)} />
                      </div>
                    </div>
                  )}
                </div>
              )}
              {!isPerson(cast.cast) && <p className="hint">Pick a person above to choose their age, look and face.</p>}
            </Chip>
          </section>
          <section className="wk-s"><h2>Format</h2><div className="chips2" role="radiogroup" aria-label="Aspect">
                {Object.keys(ASPECTS).map((k) => { const [w, h] = ASPECT_BOX[k] || [16, 16]; return (
                  <button type="button" key={k} role="radio" aria-checked={opts.aspect === k} className={`chip2 ar ${opts.aspect === k ? "on" : ""}`} data-testid={`aspect-${k}`} onClick={((f) => f)(() => setOpts((o) => ({ ...o, aspect: k })))}>
                    <i style={{ width: w, height: h }} />{k}</button>); })}
              </div></section>
          <section className="wk-s"><h2>Photos</h2><div className="chips2" role="radiogroup" aria-label="Count">
                {COUNTS.map((n) => <button type="button" key={n} role="radio" aria-checked={opts.count === n} className={`chip2 ${opts.count === n ? "on" : ""}`} data-testid={`count-${n}`} onClick={((f) => f)(() => setOpts((o) => ({ ...o, count: n })))}>{n}</button>)}
              </div></section>
          <section className="wk-s wk-rows">
            <input ref={styleFile} type="file" accept="image/*" hidden data-testid="style-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) loadStyle({ file: f }); }} />
            <Chip pop={pop} onToggle={togglePop} id="style" label="Style" value={styleBusy ? "Reading…" : styleRef ? "Reference" : opts.template && !["auto", "none"].includes(opts.template) ? "Template" : opts.template === "none" ? "Off" : "Auto"} wide>
              <div className="styleref">
                <b className="styleref-h">Template</b>
                <p className="hint">{profile ? `Ad templates for ${profile.category.replace("_", " ")}, based on the top ads on Pinterest. Auto mixes them across the shoot.` : "Templates fit your product after the first Generate. Auto picks them for you."}</p>
                <div className="tpl-chips" role="radiogroup" aria-label="Template">
                  {[{ id: "auto", name: "Auto" }, ...(TEMPLATES[profile?.category] || (profile ? TEMPLATES.other : [])), { id: "none", name: "No template" }].map((t) => (
                    <button key={t.id} type="button" role="radio" aria-checked={(opts.template || "auto") === t.id} data-testid={`tpl-${t.id}`} className={`chip2 ${(opts.template || "auto") === t.id ? "on" : ""}`} onClick={() => setOpts((o) => ({ ...o, template: t.id }))}>
                      {t.name}{t.kind ? <small> · {t.kind === "model" ? "model" : "product"}</small> : null}
                    </button>
                  ))}
                </div>
                <b className="styleref-h">Or copy a look you like</b>
                <p className="hint">Paste a Pinterest pin or any ad you like. The AI copies its look (set, colours, light, pose, props) into new, original photos of your product. The reference picture itself is never reused.</p>
                <div className="styleref-row">
                  <input type="url" inputMode="url" placeholder="https://www.pinterest.com/pin/…" value={styleUrl} onChange={(e) => setStyleUrl(e.target.value)} data-testid="style-url" aria-label="Reference link" />
                  <button type="button" className="chip2 on" disabled={!styleUrl.trim() || styleBusy} onClick={() => loadStyle({ url: styleUrl.trim() })} data-testid="style-use">Use link</button>
                </div>
                <button type="button" className="chip2" disabled={styleBusy} onClick={() => styleFile.current?.click()}>Upload a screenshot instead</button>
                {styleRef && (
                  <div className="styleref-card" data-testid="style-card">
                    {styleRef.preview && <img src={styleRef.preview} alt="Style reference" />}
                    <div>
                      <b>{styleRef.style.mood || "Your reference"}</b>
                      <small>{styleRef.style.summary || styleRef.style.background}</small>
                      <span className="sw">{styleRef.style.palette.map((h) => <i key={h} style={{ background: h }} />)}</span>
                      <button type="button" className="linkbtn" onClick={() => setStyleRef(null)}>Remove</button>
                    </div>
                  </div>
                )}
              </div>
            </Chip>
            <Chip pop={pop} onToggle={togglePop} id="scene" label="Scene" value={opts.oneSet ? "One set" : "Mixed"}>
              <div className="opt-list" role="radiogroup" aria-label="Scene">
                <button type="button" role="radio" aria-checked={!opts.oneSet} className={!opts.oneSet ? "on" : ""} data-testid="scene-mixed" onClick={choose(() => setOpts((o) => ({ ...o, oneSet: false })))}><b>Mixed shoot</b><small>Studio, lifestyle, model and UGC</small></button>
                <button type="button" role="radio" aria-checked={opts.oneSet} className={opts.oneSet ? "on" : ""} data-testid="scene-set" onClick={choose(() => setOpts((o) => ({ ...o, oneSet: true })))}><b>One set</b><small>Same place, many camera angles</small></button>
              </div>
            </Chip>
            <Chip pop={pop} onToggle={togglePop} id="variants" label="Variants" value={opts.variants ? `+${opts.variants} each` : "None"}>
              <div className="chips2" role="radiogroup" aria-label="Variants">
                {VARIANTS.map((n) => <button type="button" key={n} role="radio" aria-checked={opts.variants === n} className={`chip2 ${opts.variants === n ? "on" : ""}`} data-testid={`variants-${n}`} onClick={choose(() => setOpts((o) => ({ ...o, variants: n })))}>{n ? `+${n}` : "None"}</button>)}
              </div>
              <p className="hint">Feed, story, crops, colour grades and headline versions of every AI photo. Free, made in your browser.</p>
            </Chip>
            <Chip pop={pop} onToggle={togglePop} id="engine" label="Quality" value={engInfo.label} wide>
              <div className="engines" role="radiogroup" aria-label="Quality">
                {ENGINES.map((e) => {
                  const c = credits.ready ? credits.choice(e.value) : { available: true, note: "" };
                  return (
                    <button type="button" key={e.value} role="radio" aria-checked={opts.engine === e.value} disabled={!c.available} data-testid={`engine-${e.value}`}
                      className={`eng ${opts.engine === e.value ? "on" : ""} ${c.available ? "" : "dead"}`} onClick={choose(() => setOpts((o) => ({ ...o, engine: e.value })))}>
                      <span className="eng-main"><b>{e.label}</b>{e.tag && <span className="eng-tag">{e.tag}</span>}<small>{e.sub}</small></span>
                      <span className="eng-side"><span className="eng-cost">{e.cost ? <><Bolt s={11} />{e.cost}</> : "own"}</span><small>{engineNote(c)}</small></span>
                    </button>
                  );
                })}
              </div>
              {opts.engine === "puter" && (
                <div className="pmodels" role="radiogroup" aria-label="Premium model">
                  {eng_PUTER.map((m) => <button type="button" key={m.id} role="radio" aria-checked={opts.puterModel === m.id} className={`chip2 ${opts.puterModel === m.id ? "on" : ""}`} data-testid={`pmodel-${m.label.replace(/\W+/g, "-").toLowerCase()}`} onClick={() => setOpts((o) => ({ ...o, puterModel: m.id }))}>{m.label}</button>)}
                  <p className="hint">Runs on the visitor's own free Puter account. A sign-in popup appears the first time. We never pay for it and neither do you while their free allowance lasts.</p>
                </div>
              )}
                          <div className="brains" role="radiogroup" aria-label="AI brain">
                <p className="brain-h"><b>AI brain</b><small>Writes the plan, headlines and video scripts</small></p>
                {BRAINS.map((b) => (
                  <button type="button" key={b.value} role="radio" aria-checked={brain === b.value} data-testid={`brain-${b.value}`}
                    className={`brain ${brain === b.value ? "on" : ""}`} onClick={choose(() => setBrain(b.value))}>
                    <b>{b.label}</b>{b.tag && <span className="eng-tag">{b.tag}</span>}<small>{b.sub}</small>
                  </button>
                ))}
              </div>
            </Chip>
            <button type="button" className="chipbtn" onClick={() => { setPop(null); setAdv(true); }} data-testid="open-settings"><span className="cb-l">Shoot plan and checks</span><b>Open</b><span className="cb-car" aria-hidden="true">▾</span></button>
          </section>
        </div>
        <div className="wk-end">
          {error && <div className="toast2" role="alert" data-testid="shoot-error">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss">✕</button></div>}
          {busy && (
            <div className="c-progress"><span className="shimmer">{progress.text || "Working"}{tick > 4 ? ` · ${tick}s` : ""}{tick > 25 ? " · free engine is queueing, hang on" : ""}</span>
              <div className="bar"><div style={{ width: `${progress.total ? Math.max(4, (progress.done / progress.total) * 100) : 8}%` }} /></div>
              <button type="button" className="linkish small" onClick={() => { stop.current = true; }}>Stop</button></div>
          )}
          <button type="button" className="btn-go" data-testid="run" data-state={busy ? "busy" : "idle"} disabled={busy || !file} onClick={run} title="Ctrl + Enter">{busy ? `${progress.total ? `Shooting ${progress.done + 1 > progress.total ? progress.total : progress.done + 1} of ${progress.total}` : "Studying your product"}` : `Shoot ${totalOut} photos`}</button>
          <p className="wk-cost" data-testid="plan">{credits.userOut && opts.engine !== "puter" ? `Credits refill in ${fmtIn(u.resetAt - Date.now())}. Studio shots and variants still work.` : opts.engine === "puter" ? "Runs on your own account" : `About ${estCost} of your ${u ? u.left : "…"} credits`}</p>
        </div>
      </aside>

      <section className="wk-main">
      {all.length > 0 && (
        <div className="ws-bar">
          <div className="tabs" role="tablist">
            {[["all", "All"], ["cover", "Cover ads"], ["ai", "AI photos"], ["variant", "Ad variants"], ["studio", "Studio"]].map(([id, l]) => (
              <button type="button" role="tab" key={id} aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)} data-testid={`tab-${id}`}>{l}<span>{counts[id]}</span></button>))}
          </div>
          <div className="cbar-actions">
            <span className="muted small">{chosen.length} of {all.length} selected</span>
            <button type="button" className="linkish small" onClick={() => setRuns((rs) => rs.map((r) => ({ ...r, items: r.items.map((x) => ({ ...x, selected: chosen.length !== all.length })) })))}>{chosen.length === all.length ? "Select none" : "Select all"}</button>
            <button type="button" className="tbtn" data-testid="zip" disabled={!chosen.length} onClick={() => downloadZip(chosen)}>Download ZIP</button>
            <button type="button" className="tbtn" data-testid="save-project" onClick={saveProject}>{projectId ? "Saved ✓" : "Save"}</button>
            <button type="button" className="tbtn dark" data-testid="to-video" disabled={!chosen.length} onClick={toVideo}>Make video ad →</button>
          </div>
        </div>
      )}

      <div className="cscroll">
        {empty && (
          <div className="ps-start">
            <h2>{file ? "Pick a look, or shoot now" : "Pick a look to start from"}</h2>
            <div className="ps-looks">{LOOKS.slice(0, 8).map((l) => { const line = `${l.t}, ${l.g.toLowerCase()} style photo`; return <button type="button" key={l.id} aria-pressed={prompt === line} onClick={() => setPrompt((p) => (p === line ? "" : line))}><img src={pexels(l.id, 480)} alt="" loading="lazy" /><span><b>{l.t}</b>{l.g}</span></button>; })}</div>
            {projects.length > 0 && <><h2>Your last shoots</h2><div className="ps-last">{projects.slice(0, 6).map((x) => <button key={x.id} type="button" onClick={() => loadProject(x)}>{x.images?.[0] && <img src={URL.createObjectURL(x.images[0].blob)} alt="" />}<span><b>{x.name}</b>{x.images?.length || 0} photos</span></button>)}</div></>}
          </div>
        )}

        {analysis.status !== "idle" && (
          <div className="brief" data-testid="profile">
            <div className="msg-head"><Spark /><b>Creative brief</b>{analysis.status === "busy" ? <span className="shimmer">Studying your product…</span> :
              <span className="muted small">{analysis.source === "keywords" ? "basic" : ""}</span>}</div>
            {analysis.status !== "busy" && copyInfo && (
              copyInfo.error
                ? <p className="copy-by err" data-testid="copy-by">Headlines did not come through this time. The shoot uses the brief below.</p>
                : <div className="copy-by" data-testid="copy-by"><span>Headlines, tap to copy</span>
                    <div className="copy-heads">{copyInfo.headlines?.map((h) => <button type="button" key={h} className="chip2" title="Copy headline" onClick={() => navigator.clipboard?.writeText(h)}>{h}</button>)}</div></div>
            )}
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
                    <label className="wide">Printed text to keep exactly (separate with |)<input className="input" data-testid="visible-text" value={profile.visible_text.join(" | ")} onChange={(e) => setProfile({ ...profile, visible_text: e.target.value.split("|").map((x) => x.trim()).filter(Boolean) })} /></label>
                    <label>Colours<input className="input" value={profile.colors.map((c) => c.name).join(", ")} onChange={(e) => setProfile({ ...profile, colors: e.target.value.split(",").map((x) => ({ name: x.trim(), hex: "" })).filter((c) => c.name) })} /></label>
                    <label>Materials<input className="input" value={profile.materials.join(", ")} onChange={(e) => setProfile({ ...profile, materials: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {[...runs].reverse().map((r) => (
          <div key={r.id} className="run" data-testid="run-block">
            <div className="run-head"><div><b>{r.title}</b><div className="muted small">{r.meta}</div></div><span className="muted xsmall">{new Date(r.at || Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div>
            <div className="masonry">
              {busy && r === runs[runs.length - 1] && progress.total > 0 && (tab === "all" || tab === "ai") && Array.from({ length: Math.max(0, Math.min(3, progress.total - progress.done)) }).map((_, i) => (
                <div key={`sk${i}`} className="tile skel" style={{ aspectRatio: opts.aspect.replace(":", "/") }}>{i === 0 && <span>{progress.text}</span>}</div>
              ))}
              {r.items.map((it, i) => !showItem(it) ? null : it.error ? (
                <div key={it.id} className="tile err" style={{ aspectRatio: it.aspect.replace(":", "/") }}><span>{it.title}</span><small>{it.error}</small><button type="button" className="tbtn" disabled={busy} data-testid="retry" onClick={() => regenerate(r.id, it)}>Try again</button></div>
              ) : (
                <figure key={it.id} className={`tile ${it.selected ? "sel" : ""}`} data-testid="shot">
                  <div className="tile-img" style={{ aspectRatio: it.aspect.replace(":", "/") }}>
                    <img src={it.url} alt={it.title} loading="lazy" onClick={() => setLightbox(it)} />
                    <button type="button" className={`pick ${it.selected ? "on" : ""}`} onClick={() => setSelected(it.id)} aria-label="Select">{it.selected ? "✓" : ""}</button>
                    <span className={`kind k-${kindOf(it)}`}>{kindOf(it) === "studio" ? "Exact" : kindOf(it) === "cover" ? "Cover" : kindOf(it) === "variant" ? "Variant" : "AI"}</span>
                    {it.interpretation && <span className="tag tl2">AI interpretation</span>}
                    <div className="tile-bar">
                      <button type="button" onClick={() => download(it.blob, fname(it, i))} title="Download">↓</button>
                      {!it.variant && <button type="button" disabled={busy} onClick={() => regenerate(r.id, it)} title="Regenerate">↻</button>}
                      {!it.variant && <button type="button" disabled={busy} onClick={() => setEditing({ runId: r.id, id: it.id, prompt: it.prompt || buildPrompt({ ...it.shot, exact: false }, profile, { refsCount: 1 + extras.length, modelOpts: cast }) })} title="Edit prompt">✎</button>}
                    </div>
                  </div>
                  <figcaption><b>{it.title}</b>
                    <span className="chips">
                      <span className="chip">{it.engine === "browser" ? "Exact product" : it.cover ? "Cover ad" : it.variant ? "Ad variant" : it.swapped ? "Exact product (people shot failed QA)" : it.locked ? "Exact product · AI set" : it.handLocked ? "Real product in hand" : "Your product, new scene"}</span>
                      {it.qa && <span className={`chip ${it.qa.verdict === "pass" ? "ok" : it.qa.verdict === "fail" ? "bad" : ""}`} title={(it.qa.defects || []).join(", ")}>QA {it.qa.product_match}/10</span>}
                    </span>
                  </figcaption>
                  {editing?.id === it.id && (
                    <div className="edit-box">
                      <textarea className="textarea" rows={6} value={editing.prompt} onChange={(e) => setEditing({ ...editing, prompt: e.target.value })} />
                      <div className="row-btns"><button type="button" className="tbtn dark" disabled={busy} onClick={() => regenerate(editing.runId, it, editing.prompt)}>Generate with this prompt</button><button type="button" className="tbtn" onClick={() => setEditing(null)}>Cancel</button></div>
                    </div>
                  )}
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
      </section>

      {/* ---------------- settings drawer ---------------- */}
      {adv && <div className="scrim" onClick={() => setAdv(false)} />}
      <aside className={`drawer ${adv ? "open" : ""}`} aria-hidden={!adv} aria-label="Shoot settings">
        <div className="drawer-head"><b>Shoot settings</b><button type="button" className="icon-btn" onClick={() => setAdv(false)} aria-label="Close">✕</button></div>
        <div className="drawer-body">
          <label className="field-l">Product or brand name<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on headline variants" aria-label="Product name" /></label>
          <label className="field-l">Notes for the AI<input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Who it is for, what makes it special" /></label>
          <div className="ptitle">Shoot plan {prompt.trim() && <span className="hint">(your prompt overrides this)</span>}</div>
          {!profile && <span className="hint">After the first run the AI creative director fills this in for your product.</span>}
          {GROUPS.map((g) => {
            const items = !profile ? [] : g.id === "studio" ? STUDIO.map((x) => [x.id, x.name, x.hint]) : g.id === "angles" ? ANGLES.map((a) => [a.id, a.name, a.known ? "Faithful to your photo" : "AI interpretation"])
              : g.id === "lifestyle" ? lifestyleOptions : g.id === "model" ? cat.poses.map((x) => [x[0], x[1], x[2]]) : UGC.map((x) => [x.id, x.name, cat.ugc.includes(x.id) ? "Fits this product" : ""]);
            return (
              <div key={g.id} className={`grp ${on[g.id] ? "" : "off"}`} data-testid={`group-${g.id}`}>
                <label className="switch"><input type="checkbox" checked={on[g.id]} onChange={(e) => setOn((o) => ({ ...o, [g.id]: e.target.checked }))} /><span className="knob" /><b>{g.label}</b><span className="muted xsmall">{g.hint}</span></label>
                {on[g.id] && profile && <div className="pills">{items.map(([id, label, hint]) => (
                  <button type="button" key={id} title={hint} className={`pill ${sel[g.id].includes(id) ? "on" : ""}`} aria-pressed={sel[g.id].includes(id)} onClick={() => toggle(g.id, id)}>{label}</button>))}</div>}
              </div>
            );
          })}
          {profile && on.studio && (
            <>
              <div className="ptitle">Campaign colours</div>
              <div className="swatches">
                <button type="button" className={`sw auto ${backdrop === "auto" ? "on" : ""}`} onClick={() => setBackdrop("auto")}>Auto</button>
                {BACKDROPS.map((b) => <button type="button" key={b.id} aria-label={b.name} title={b.name} className={`sw ${backdrop === b.id ? "on" : ""}`} style={{ background: b.hex }} onClick={() => setBackdrop(b.id)} />)}
              </div>
              <label className="switch"><input type="checkbox" checked={opts.studioMode === "exact"} onChange={(e) => setOpts((o) => ({ ...o, studioMode: e.target.checked ? "exact" : "ai" }))} /><span className="knob" />Exact product on studio sets</label>
            </>
          )}
          <div className="ptitle">Quality</div>
          <label className="switch"><input type="checkbox" checked={opts.lock !== false} data-testid="lock-toggle" onChange={(e) => setOpts((o) => ({ ...o, lock: e.target.checked }))} /><span className="knob" />Product lock: AI paints the set, your real product is placed in it (100% exact)</label>
          <label className="switch"><input type="checkbox" checked={opts.covers !== false} data-testid="covers-toggle" onChange={(e) => setOpts((o) => ({ ...o, covers: e.target.checked }))} /><span className="knob" />Cover ads: magazine-style designs with your brand, benefits and tagline</label>
          <label className="switch"><input type="checkbox" checked={opts.handLock !== false} data-testid="handlock-toggle" onChange={(e) => setOpts((o) => ({ ...o, handLock: e.target.checked }))} /><span className="knob" />Hand lock: swap the AI's copy for your real product in model shots, fingers kept on top</label>
          <label className="switch"><input type="checkbox" checked={opts.qa} onChange={(e) => setOpts((o) => ({ ...o, qa: e.target.checked }))} /><span className="knob" />AI checks each image against your product</label>
          <label className="switch"><input type="checkbox" checked={opts.retry} disabled={!opts.qa} onChange={(e) => setOpts((o) => ({ ...o, retry: e.target.checked }))} /><span className="knob" />Auto-fix one failed image (costs credits)</label>
          <label className="field-l">Access code (if the site has one)<input className="input" value={accessCode} onChange={(e) => { setAccessCode(e.target.value); try { localStorage.setItem("ugc-access", e.target.value); } catch {} }} /></label>
        </div>
      </aside>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label={lightbox.title}>
          <img src={lightbox.url} alt={lightbox.title} />
          <div className="lb-cap"><b>{lightbox.title}</b>{lightbox.qa?.defects?.length > 0 && <span> · {lightbox.qa.defects.join(", ")}</span>}</div>
        </div>
      )}
    </div>
  );
}
