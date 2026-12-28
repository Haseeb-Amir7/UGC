"use client";
import { useEffect, useRef, useState } from "react";
import { detectImage, maskFromBoxes, inpaint } from "@/lib/cleanup/core";
import { fit, loadImage, imageData, loadVideo, analyseVideo, cleanVideo, stampSample, aiDetect, MAX_IMAGE, MAX_SECONDS } from "@/lib/cleanup/media";
import { px, U } from "@/components/home/media";

// Watermark & overlay remover. Everything runs in the visitor's browser: nothing is uploaded.
// Auto-detect suggests areas (static overlays in video, text/logo-like marks in images),
// a brush adds or erases, then the masked pixels are rebuilt from their surroundings.
export default function Cleanup() {
  const [kind, setKind] = useState(null);          // "image" | "video"
  const [name, setName] = useState("");
  const [rights, setRights] = useState(false);
  const [boxes, setBoxes] = useState([]);           // detected suggestions (analysis coords)
  const [picked, setPicked] = useState([]);         // indices of chosen boxes
  const [tool, setTool] = useState("add");          // brush mode
  const [size, setSize] = useState(22);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);       // { url, type, ms }
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [split, setSplit] = useState(50);
  const [engine, setEngine] = useState("ai");     // "ai" (MI-GAN) | "fast" (pure JS)
  const [finder, setFinder] = useState("");       // which vision model found the marks
  const [gpu, setGpu] = useState(false);
  useEffect(() => { (async () => { const a = "gpu" in navigator && (await navigator.gpu.requestAdapter().catch(() => null)); setGpu(!!a); })(); }, []);

  const view = useRef(null), over = useRef(null);   // preview canvas + mask overlay
  const st = useRef({});                             // working state that should not re-render
  const abort = useRef(null);

  useEffect(() => () => { if (st.current.url) URL.revokeObjectURL(st.current.url); }, []);

  useEffect(() => { import("@/lib/engine/store").then((m) => m.takeHandoff("cleanup")).then((h) => { if (h?.files?.[0]) openFile(h.files[0]); }).catch(() => {}); }, []); // a file picked on the start page

  function reset() { setBoxes([]); setPicked([]); setResult(null); setErr(""); setNote(""); setProgress(0); setFinder(""); }

  // merge vision-model boxes (0..1) with local suggestions; vision boxes first, overlapping local ones dropped
  async function withAi(local, small) {
    let ai = [];
    try {
      const r = await aiDetect(small);
      const W = small.width, H = small.height;
      ai = (r.marks || []).map((m) => ({ x: Math.round(m.box[0] * W), y: Math.round(m.box[1] * H), w: Math.max(4, Math.round((m.box[2] - m.box[0]) * W)), h: Math.max(4, Math.round((m.box[3] - m.box[1]) * H)), score: 10 + (m.confidence || 0.5), label: m.label, ai: true }));
      if (ai.length && r.provider) setFinder(r.provider.split("/").slice(1).join("/") || r.provider);
    } catch {}
    const ov = (a, b) => { const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); return (ix * iy) / Math.min(a.w * a.h, b.w * b.h); };
    const rest = local.filter((b) => !ai.some((a) => ov(a, b) > 0.3));
    return { all: [...ai, ...rest].slice(0, 8), aiCount: ai.length };
  }

  async function openFile(f) {
    if (!f) return;
    reset();
    if (st.current.url) URL.revokeObjectURL(st.current.url);
    const url = URL.createObjectURL(f); st.current = { url, file: f };
    setName(f.name);
    try {
      if (f.type.startsWith("video/")) { setKind("video"); await prepVideo(url); }
      else if (f.type.startsWith("image/")) { setKind("image"); await prepImage(await loadImage(url)); }
      else throw new Error("Pick an image (JPG, PNG, WebP) or a video (MP4, MOV, WebM).");
    } catch (e) { setErr(e.message); setKind(null); }
  }

  async function trySample() {
    reset(); setName("Sample: our own watermark on a product shot");
    try {
      setKind("image");
      const img = await loadImage(px(U.phonesYellow, 1400));
      const { w, h } = fit(img.naturalWidth, img.naturalHeight, 1400);
      const stamped = stampSample(imageData(img, w, h));
      st.current = { sample: true };
      await prepImage(null, stamped);
    } catch { setErr("Could not load the sample. Upload your own file instead."); setKind(null); }
  }

  function draw(base) {
    const c = view.current, o = over.current; if (!c || !o) return;
    c.width = o.width = base.width; c.height = o.height = base.height;
    c.getContext("2d").putImageData(base, 0, 0);
    st.current.brush = new Uint8Array(base.width * base.height);   // 1 add, 2 erase
    paintOverlay();
  }

  async function prepImage(img, given) {
    await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => requestAnimationFrame(r));
    const full = given || (() => { const { w, h } = fit(img.naturalWidth, img.naturalHeight, MAX_IMAGE); return imageData(img, w, h); })();
    const { w, h } = fit(full.width, full.height, 900);
    const small = w === full.width ? full : imageData(await createImageBitmap(full), w, h);
    st.current.full = full; st.current.small = small; st.current.aw = w; st.current.ah = h;
    draw(small);
    setBusy("Finding watermarks");
    const { all, aiCount } = await withAi(detectImage(small), small);
    setBusy("");
    setBoxes(all); setPicked(aiCount ? all.map((_, i) => i).slice(0, aiCount) : all.length ? [0] : []);
    setNote(all.length ? `${aiCount ? `AI found ${aiCount} mark${aiCount > 1 ? "s" : ""}. ` : ""}Selected boxes are lime. Tap a box to add or drop it, or brush over anything missed.` : "Nothing obvious found. Brush over the mark you want removed.");
  }

  async function prepVideo(url) {
    setBusy("Reading the video"); setProgress(0);
    const v = await loadVideo(url);
    if (v.duration > MAX_SECONDS + 0.5) setNote(`Only the first ${MAX_SECONDS} seconds will be processed.`);
    const a = await analyseVideo(v, setProgress);
    st.current = { ...st.current, v, aw: a.w, ah: a.h, vmask: a.mask, small: a.first };
    draw(a.first);
    setBusy("Finding watermarks");
    const { all, aiCount } = await withAi(a.boxes, a.first);
    // in video the still-overlay finder is very reliable, so its best box is picked along with the AI ones
    setBoxes(all); setPicked(all.length ? [...new Set([...all.map((_, i) => i).slice(0, aiCount), ...(all.length > aiCount ? [aiCount] : [])])] : []);
    setEngine(gpu ? "ai" : "fast");
    setBusy("");
    if (a.moving < 0.02) setNote("This clip barely moves, so still overlays are hard to tell apart from the scene. Brush over the mark.");
    else setNote(a.boxes.length ? "We found marks that stay still while the video moves. Check the highlighted area, then remove." : "No still overlay found. Brush over the mark you want removed.");
  }

  // final mask in analysis coordinates
  function currentMask() {
    const { aw: W, ah: H, small, vmask, brush } = st.current;
    const chosen = picked.map((i) => boxes[i]).filter(Boolean);
    let m;
    if (kind === "video") {
      m = new Uint8Array(W * H);
      for (const b of chosen) {
        let hit = 0;
        for (let y = b.y; y < Math.min(H, b.y + b.h); y++) for (let x = b.x; x < Math.min(W, b.x + b.w); x++) if (vmask[y * W + x]) { m[y * W + x] = 1; hit++; }
        if (hit < (b.w * b.h) * 0.03) { const sm = maskFromBoxes(small, [b]); for (let i = 0; i < sm.length; i++) if (sm[i]) m[i] = 1; }
      }
    } else m = chosen.length ? maskFromBoxes(small, chosen) : new Uint8Array(W * H);
    if (brush) for (let i = 0; i < m.length; i++) { if (brush[i] === 1) m[i] = 1; else if (brush[i] === 2) m[i] = 0; }
    return m;
  }

  function paintOverlay() {
    const o = over.current; if (!o || !st.current.aw) return;
    const { aw: W, ah: H } = st.current, m = currentMask(), g = o.getContext("2d"), id = g.createImageData(W, H);
    for (let i = 0; i < m.length; i++) if (m[i]) { const p = i * 4; id.data[p] = 255; id.data[p + 1] = 60; id.data[p + 2] = 90; id.data[p + 3] = 150; }
    g.putImageData(id, 0, 0);
  }
  useEffect(paintOverlay, [picked, boxes, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  // brush
  const drawing = useRef(false);
  function brushAt(e) {
    const o = over.current, { aw: W, ah: H, brush } = st.current; if (!o || !brush) return;
    const r = o.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const rad = (size / r.width) * W, v = tool === "add" ? 1 : 2;
    for (let yy = Math.max(0, Math.floor(y - rad)); yy < Math.min(H, Math.ceil(y + rad)); yy++)
      for (let xx = Math.max(0, Math.floor(x - rad)); xx < Math.min(W, Math.ceil(x + rad)); xx++)
        if ((xx - x) ** 2 + (yy - y) ** 2 <= rad * rad) brush[yy * W + xx] = v;
    paintOverlay();
  }

  async function run() {
    if (!rights) { setErr("Please confirm you own this content or have permission to edit it."); return; }
    setErr(""); setResult(null);
    const mask = currentMask();
    if (!mask.some(Boolean)) { setErr("Nothing is selected. Pick a box or brush over the mark first."); return; }
    const t0 = performance.now();
    try {
      if (kind === "image") {
        setBusy("Removing");
        await new Promise((r) => setTimeout(r, 30));
        const { full, aw, ah } = st.current;
        const { scaleMask } = await import("@/lib/cleanup/core");
        const big = scaleMask(mask, aw, ah, full.width, full.height);
        let out, used = "Fast";
        if (engine === "ai") {
          try {
            const { aiInpaint, aiReady } = await import("@/lib/cleanup/ai");
            if (!aiReady()) setBusy("Loading the AI model (28 MB, only the first time)");
            out = await aiInpaint(full, big, (p) => setProgress(p));
            used = "AI rebuild";
          } catch (e) { setNote("The AI rebuild is not available right now, so the fast fill was used."); }
        }
        if (!out) { out = new ImageData(new Uint8ClampedArray(full.data), full.width, full.height); inpaint(out, big, Math.max(4, Math.round(Math.max(full.width, full.height) / 240))); }
        const c = document.createElement("canvas"); c.width = out.width; c.height = out.height; c.getContext("2d").putImageData(out, 0, 0);
        const before = document.createElement("canvas"); before.width = full.width; before.height = full.height; before.getContext("2d").putImageData(full, 0, 0);
        const blob = await new Promise((r) => c.toBlob(r, "image/png"));
        setResult({ url: URL.createObjectURL(blob), before: before.toDataURL("image/jpeg", 0.85), type: "image", ms: Math.round(performance.now() - t0), used });
        st.current.lastOut = out;
      } else {
        setBusy("Cleaning every frame"); setProgress(0);
        abort.current = new AbortController();
        const { v, file, aw, ah } = st.current;
        let eng = engine;
        if (eng === "ai") { try { const { getSession, aiReady } = await import("@/lib/cleanup/ai"); if (!aiReady()) setBusy("Loading the AI model (28 MB, only the first time)"); await getSession(setProgress); setBusy("Cleaning every frame with AI"); setProgress(0); } catch (e) { eng = "fast"; setNote("The AI rebuild is not available right now, so the fast fill was used."); setBusy("Cleaning every frame"); } }
        const r = await cleanVideo({ v, file, mask, aw, ah, onProgress: setProgress, signal: abort.current.signal, engine: eng });
        setResult({ url: URL.createObjectURL(r.blob), type: "video", ms: Math.round(performance.now() - t0), size: `${r.W}×${r.H}`, seconds: r.seconds, used: eng === "ai" ? "AI rebuild" : "Fast" });
      }
    } catch (e) { setErr(e.message || "Something went wrong."); }
    setBusy("");
  }

  async function again() {
    // keep working on the cleaned image (for a second pass on what is left)
    const out = st.current.lastOut; if (!out) return;
    setResult(null);
    await prepImage(null, out);
  }

  const base = (name || "editside").replace(/\.[^.]+$/, "");
  return (
    <main className="cu" data-testid="cleanup">
      <header className="cu-head">
        <h1>Remove text and logos</h1>
        <p>Runs in your browser. Your file is never uploaded. Free.</p>
      </header>

      {!kind && (
        <div className="cu-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); openFile(e.dataTransfer.files?.[0]); }}>
          <label className="cu-pick">
            <input type="file" accept="image/*,video/*" data-testid="cu-file" onChange={(e) => openFile(e.target.files?.[0])} hidden /><i className="dz" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V5 M7 9.5L12 4.5l5 5 M5 19.5h14" /></svg></i>
            <b>Drop an image or video</b><span>JPG, PNG, WebP, MP4, MOV, WebM · video up to {MAX_SECONDS}s</span>
          </label>
          <button type="button" className="cu-sample" onClick={trySample} data-testid="cu-sample">Try a sample</button>
        </div>
      )}

      {kind && (
        <section className="cu-work">
          <div className="cu-stage">
            {result && (
              result.type === "image" ? (
                <div className="cu-ba" style={{ "--s": `${split}%` }} data-testid="cu-result">
                  <img src={result.url} alt="After: cleaned" />
                  <img className="b" src={result.before} alt="Before" />
                  <input type="range" min="0" max="100" value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" />
                  <span className="l">Before</span><span className="r">After</span>
                </div>
              ) : <video src={result.url} controls playsInline loop autoPlay muted data-testid="cu-result" />
            )}
            <div className="cu-canvas" style={{ display: result ? "none" : undefined }}>
                <canvas ref={view} />
                <canvas ref={over} className="ov" data-testid="cu-overlay"
                  onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); brushAt(e); }}
                  onPointerMove={(e) => drawing.current && brushAt(e)} onPointerUp={() => (drawing.current = false)} />
                {boxes.map((b, i) => {
                  const { aw: W, ah: H } = st.current;
                  return <button key={i} type="button" className={`cu-box${picked.includes(i) ? " on" : ""}`} data-testid={`cu-box-${i}`}
                    style={{ left: `${(b.x / W) * 100}%`, top: `${(b.y / H) * 100}%`, width: `${(b.w / W) * 100}%`, height: `${(b.h / H) * 100}%` }}
                    onClick={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))} aria-pressed={picked.includes(i)} aria-label={b.label || `Suggested area ${i + 1}`}>{b.ai && <em>AI</em>}</button>;
                })}
              </div>
            {busy && <div className="cu-busy"><b>{busy}…</b>{progress > 0 && progress < 1 && <><i style={{ "--p": progress }} /><span>{Math.round(progress * 100)}%</span></>}</div>}
          </div>

          <aside className="cu-side">
            <div className="cu-file"><b>{name}</b><button type="button" onClick={() => { reset(); setKind(null); }}>Change</button></div>
            {note && <p className="cu-note">{note}</p>}
            {!result && (
              <>
                <div className="cu-tools">
                  <span>Brush</span>
                  <div className="cu-seg">
                    <button type="button" className={tool === "add" ? "on" : ""} onClick={() => setTool("add")} data-testid="cu-add">Add</button>
                    <button type="button" className={tool === "erase" ? "on" : ""} onClick={() => setTool("erase")}>Erase</button>
                  </div>
                  <input type="range" min="6" max="70" value={size} onChange={(e) => setSize(+e.target.value)} aria-label="Brush size" />
                </div>
                <p className="cu-hint">{boxes.length} suggested area{boxes.length === 1 ? "" : "s"}. Pink is what will be rebuilt.</p>
                <div className="cu-eng">
                  <button type="button" className={engine === "ai" ? "on" : ""} onClick={() => setEngine("ai")} data-testid="cu-eng-ai"><b>AI rebuild</b><span>Smart fill{kind === "video" ? (gpu ? " · uses your GPU" : " · slow without a GPU") : " · best quality"}</span></button>
                  <button type="button" className={engine === "fast" ? "on" : ""} onClick={() => setEngine("fast")} data-testid="cu-eng-fast"><b>Fast</b><span>Instant · best for small text</span></button>
                </div>
                <label className="cu-rights">
                  <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} data-testid="cu-rights" />
                  <span>I own this content or have the rights holder&apos;s permission to edit it.</span>
                </label>
                <button type="button" className="cu-go" onClick={run} disabled={!!busy} data-testid="cu-run">{kind === "video" ? "Remove from video" : "Remove"}</button>
                {busy && kind === "video" && <button type="button" className="cu-stop" onClick={() => abort.current?.abort()}>Stop</button>}
              </>
            )}
            {result && (
              <div className="cu-done">
                <p data-testid="cu-done">Done in {(result.ms / 1000).toFixed(1)}s with the {result.used} engine{result.size ? ` · ${result.size} · ${result.seconds.toFixed(1)}s` : ""}.</p>
                <a className="cu-go" href={result.url} download={`${base}-clean.${result.type === "image" ? "png" : "mp4"}`} data-testid="cu-download">Download {result.type === "image" ? "PNG" : "MP4"}</a>
                {result.type === "image" && <button type="button" className="cu-sec" onClick={again}>Clean more on this result</button>}
                <button type="button" className="cu-sec" onClick={() => setResult(null)}>Back to the mask</button>
              </div>
            )}
            {err && <p className="cu-err" role="alert">{err}</p>}
            <p className="cu-policy">For your own logos, date stamps, captions and text. Don&apos;t use it to remove someone else&apos;s watermark or copyright notice from their work.</p>
          </aside>
        </section>
      )}
    </main>
  );
}
