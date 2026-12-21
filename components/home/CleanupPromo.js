"use client";
import { useEffect, useRef, useState } from "react";
import { px, U } from "./media";
import { FEED } from "./Phone";

// Landing promo for the watermark remover. Both demos are live: the real algorithm runs in
// the visitor's browser on a real product shot / ad clip stamped with OUR sample watermark.
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });

function stamp(g, w, h, video) {
  const s = Math.round(w / (video ? 14 : 20));
  g.save();
  g.font = `800 ${s}px "Lumio Sans", system-ui, sans-serif`; g.lineWidth = Math.max(1, s / 16);
  g.strokeStyle = "rgba(0,0,0,.35)"; g.fillStyle = "rgba(255,255,255,.8)";
  if (video) { g.textAlign = "left"; g.strokeText("@yourbrand", s * 0.6, s * 1.5); g.fillText("@yourbrand", s * 0.6, s * 1.5); }
  else {
    g.textAlign = "right"; g.strokeText("© YOUR STUDIO", w - s * 0.8, h - s * 0.9); g.fillText("© YOUR STUDIO", w - s * 0.8, h - s * 0.9);
    g.font = `700 ${Math.round(s * 0.62)}px ui-monospace, monospace`; g.textAlign = "left"; g.fillStyle = "rgba(255,170,40,.92)"; g.fillText("12.20.2026", s * 0.7, s * 1.4);
  }
  g.restore();
}

// the narrated guide (made with /cleanup/guide); hidden until the file is in /public/promo
function GuideVideo() {
  const [ok, setOk] = useState(false);
  useEffect(() => { fetch("/promo/remover-guide.mp4", { method: "HEAD" }).then((r) => setOk(r.ok)).catch(() => {}); }, []);
  if (!ok) return null;
  return (
    <figure className="cp-guide" data-testid="cp-guide">
      <video src="/promo/remover-guide.mp4" controls playsInline preload="metadata" poster="/promo/remover-guide.jpg" />
      <figcaption><b>Watch the 30-second guide</b><span>Real footage, the real remover, start to finish.</span></figcaption>
    </figure>
  );
}

export default function CleanupPromo() {
  const box = useRef(null), before = useRef(null), after = useRef(null), vb = useRef(null), va = useRef(null);
  const [ms, setMs] = useState(null), [stillFail, setStillFail] = useState(false), [split, setSplit] = useState(62), [videoOk, setVideoOk] = useState(true), [started, setStarted] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(box.current); return () => io.disconnect();
  }, []);

  // still demo: stamp, detect, rebuild
  useEffect(() => {
    if (!started) return; let alive = true;
    (async () => {
      try {
        const { detectImage, maskFromBoxes, inpaint } = await import("@/lib/cleanup/core");
        const img = await loadImg(px(U.shoeBeige, 1000)); if (!alive) return;
        const w = 1000, h = 1000, iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih), cw = w / k, ch = h / k;
        for (const c of [before.current, after.current]) { c.width = w; c.height = h; }
        const gb = before.current.getContext("2d", { willReadFrequently: true });
        gb.drawImage(img, (iw - cw) / 2, (ih - ch) / 2, cw, ch, 0, 0, w, h); stamp(gb, w, h, false);
        const marked = gb.getImageData(0, 0, w, h);
        const t0 = performance.now();
        const boxes = detectImage(marked).slice(0, 2);
        const out = new ImageData(new Uint8ClampedArray(marked.data), w, h);
        inpaint(out, maskFromBoxes(out, boxes), 5);
        after.current.getContext("2d").putImageData(out, 0, 0);
        setMs(Math.round(performance.now() - t0));
      } catch { setStillFail(true); }
    })();
    return () => { alive = false; };
  }, [started]);

  // live video demo: every frame gets our sample mark; the right side rebuilds it in real time
  useEffect(() => {
    if (!started) return; let raf = 0, alive = true, vis = true;
    const v = document.createElement("video"); v.crossOrigin = "anonymous"; v.muted = true; v.loop = true; v.playsInline = true; v.src = FEED[3].s;
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; vis ? v.play().catch(() => {}) : v.pause(); }); io.observe(box.current);
    (async () => {
      const { inpaint, dilate } = await import("@/lib/cleanup/core");
      v.onerror = () => setVideoOk(false);
      await new Promise((ok) => { v.onloadeddata = ok; });
      if (!alive) return;
      const w = 360, h = 640;
      const vw = v.videoWidth, vh = v.videoHeight, k = Math.max(w / vw, h / vh), sw = w / k, sh = h / k, sx = (vw - sw) / 2, sy = (vh - sh) / 2;
      const [cb, ca] = [vb.current, va.current]; cb.width = ca.width = w; cb.height = ca.height = h;
      const gB = cb.getContext("2d"), gA = ca.getContext("2d", { willReadFrequently: true });
      // mask = where our stamp draws, found once on a blank canvas
      const m = document.createElement("canvas"); m.width = w; m.height = h; const gm = m.getContext("2d", { willReadFrequently: true });
      stamp(gm, w, h, true);
      const md = gm.getImageData(0, 0, w, h).data, raw = new Uint8Array(w * h);
      for (let i = 0; i < raw.length; i++) raw[i] = md[i * 4 + 3] > 8 ? 1 : 0;
      const mask = dilate(raw, w, h, 2);
      let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const roi = { x: Math.max(0, x0 - 6), y: Math.max(0, y0 - 6) }; roi.w = Math.min(w, x1 + 7) - roi.x; roi.h = Math.min(h, y1 + 7) - roi.y;
      const local = new Uint8Array(roi.w * roi.h); for (let y = 0; y < roi.h; y++) for (let x = 0; x < roi.w; x++) local[y * roi.w + x] = mask[(y + roi.y) * w + x + roi.x];
      try { v.play().catch(() => {}); } catch {}
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!vis || v.readyState < 2) return;
        gB.drawImage(v, sx, sy, sw, sh, 0, 0, w, h); stamp(gB, w, h, true);
        gA.drawImage(cb, 0, 0);
        try { const d = gA.getImageData(roi.x, roi.y, roi.w, roi.h); inpaint(d, local, 4); gA.putImageData(d, roi.x, roi.y); }
        catch { setVideoOk(false); cancelAnimationFrame(raf); }
      };
      tick();
    })();
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); v.pause(); v.removeAttribute("src"); };
  }, [started]);

  return (
    <div className="cp" ref={box} data-testid="cleanup-promo">
      <div className={`cp-grid${videoOk ? "" : " solo"}`}>
        <figure className="cp-still" style={{ "--s": `${split}%` }}>
          <canvas ref={after} aria-label="After: watermark removed" />
          <canvas ref={before} className="b" aria-label="Before: product shot with a sample watermark" />
          <input type="range" min="0" max="100" value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" />
          <span className="t l">Before</span><span className="t r">After</span>
          <figcaption>{ms != null ? <>Detected and rebuilt live in your browser in <b>{ms} ms</b></> : stillFail ? "Open the remover to try it on your own file." : "Running the remover in your browser…"}</figcaption>
        </figure>
        {videoOk && (
          <figure className="cp-video">
            <div className="cp-pair">
              <div><canvas ref={vb} /><span className="t">With watermark</span></div>
              <div><canvas ref={va} /><span className="t on">Cleaned, live</span></div>
            </div>
            <figcaption>Every frame rebuilt in real time. Your exports keep the original sound.</figcaption>
          </figure>
        )}
      </div>
      <GuideVideo />
      <div className="cp-cta">
        <a href="/cleanup" className="ed-go magnetic" data-testid="cp-open">Open the watermark remover →</a>
        <span>Images and videos · free · nothing is uploaded · for marks you own or have permission to remove</span>
      </div>
    </div>
  );
}
