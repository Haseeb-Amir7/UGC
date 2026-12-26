"use client";
import { useEffect, useRef, useState } from "react";
import { loadImage } from "@/components/fx/gl";
import { px, U } from "./media";

// A photo with a stamp burnt in. Rub it with the brush and the clean picture is underneath.
export default function Erase() {
  const cv = useRef(null), dot = useRef(null), api = useRef(null), [done, setDone] = useState(false);
  useEffect(() => {
    const c = cv.current, g = c.getContext("2d"), top = document.createElement("canvas"), t = top.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1); let img = null, W = 0, H = 0, last = null, on = true, vis = false, auto = 0, raf = 0, clean = false, boxes = [];
    const cover = (q) => { const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; q.drawImage(img, (W - w) / 2, (H - h) * 0.72, w, h); };
    const stamp = () => { clean = false; setDone(false); t.globalCompositeOperation = "source-over"; t.clearRect(0, 0, W, H); const u = Math.min(W / 1200, H / 520), f = Math.max(54, 128 * u); boxes = []; t.font = `800 ${f}px "Host Grotesk", sans-serif`; t.fillStyle = "rgba(255,255,255,.82)"; t.textBaseline = "alphabetic"; const w = t.measureText("SAMPLE").width, x = (W - w) / 2, y = H * 0.56; t.fillText("SAMPLE", x, y); boxes.push([x, y - f * 0.74, w, f * 0.78]); const d = Math.max(20, 34 * u); t.font = `600 ${d}px "JetBrains Mono", monospace`; t.fillStyle = "rgba(255,255,255,.9)"; const dt = "14 08 2026", dw = t.measureText(dt).width; t.fillText(dt, W - dw - 28 * u - 10, H - 28 * u - 10); boxes.push([W - dw - 28 * u - 10, H - 28 * u - 10 - d * 0.8, dw, d]); draw(); };
    const draw = () => { g.setTransform(dpr, 0, 0, dpr, 0, 0); if (img) cover(g); g.drawImage(top, 0, 0, W, H); };
    const size = () => { if (!img) return; W = c.clientWidth; H = c.clientHeight; for (const k of [c, top]) { k.width = W * dpr; k.height = H * dpr; } t.setTransform(dpr, 0, 0, dpr, 0, 0); stamp(); };
    const r = () => Math.max(26, Math.min(W, H) * 0.075);
    const rub = (x, y) => { t.globalCompositeOperation = "destination-out"; t.lineCap = "round"; t.lineWidth = r() * 2; t.beginPath(); t.moveTo(...(last || [x, y])); t.lineTo(x, y + 0.01); t.stroke(); last = [x, y]; draw(); };
    const left = () => { let n = 0, m = 0; for (const [x, y, w, h] of boxes) { const d = t.getImageData(x * dpr, y * dpr, Math.max(1, w * dpr), Math.max(1, h * dpr)).data; for (let i = 3; i < d.length; i += 64) { m++; if (d[i] > 60) n++; } } return n; };
    const check = () => { if (!clean && left() < 26) { clean = true; t.clearRect(0, 0, W, H); draw(); setDone(true); } };
    const pos = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; let down = false;
    const mv = (e) => { const [x, y] = pos(e); const d = dot.current; d.style.transform = `translate(${x}px,${y}px)`; d.style.setProperty("--r", `${r()}px`); if (down) rub(x, y); }, dn = (e) => { auto = 2; down = true; last = null; c.setPointerCapture(e.pointerId); rub(...pos(e)); }, up = () => { if (!down) return; down = false; last = null; check(); };
    c.addEventListener("pointermove", mv); c.addEventListener("pointerdown", dn); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    const play = () => { if (auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return; auto = 1; const [x, y, w, h] = boxes[0], t0 = performance.now(), D = 1700; last = null; const step = (n) => { if (auto !== 1 || !on) return; const k = Math.min(1, (n - t0) / D), e = k * k * (3 - 2 * k), px = x - 10 + (w * 0.52) * e, py = y + h / 2 + Math.sin(e * 26) * h * 0.42; dot.current.style.transform = `translate(${px}px,${py}px)`; dot.current.style.setProperty("--r", `${r()}px`); dot.current.classList.add("on"); rub(px, py); if (k < 1) raf = requestAnimationFrame(step); else { last = null; auto = 2; dot.current.classList.remove("on"); } }; raf = requestAnimationFrame(step); };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && img) setTimeout(play, 500); }, { threshold: 0.6 }); let ro;
    Promise.all([loadImage(px(U.sunGold, innerWidth < 760 ? 1000 : 1800)), document.fonts?.load('800 60px "Host Grotesk"').catch(() => {}), document.fonts?.load('600 30px "JetBrains Mono"').catch(() => {})]).then(([i]) => { if (!on || !i) return; img = i; ro = new ResizeObserver(() => { if (c.clientWidth !== W || c.clientHeight !== H) size(); }); ro.observe(c); size(); io.observe(c); });
    api.current = () => { last = null; auto = 2; stamp(); }; return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); ro?.disconnect(); };
  }, []);
  return (
    <section className="er2" data-testid="erase"><div className="hw">
      <div className="hw-h"><h2>Rub it out.</h2><div className="er2-b">{done && <button type="button" className="btn-line" onClick={() => api.current?.()}>Again</button>}<a href="/cleanup" className="btn-key">Clean my file</a></div></div>
      <div className="er2-c"><canvas ref={cv} aria-label="Photo with a stamp. Drag over it to remove the stamp." role="img" data-testid="erase-canvas" data-done={done ? 1 : undefined} /><i ref={dot} aria-hidden="true" /></div>
    </div></section>
  );
}
