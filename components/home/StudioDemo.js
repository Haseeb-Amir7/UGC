"use client";
import { useEffect, useRef, useState } from "react";
import { FEED } from "./Phone";

// Live product demo: the real studio flow played as a loop inside an app window.
// Images are Pexels style examples (free licence); the window mirrors the actual studio UI.
import { px, OIL } from "./media";
export const DEMO_PRODUCT = px(OIL.product, 500);
export const DEMO_SHOTS = [
  { src: px(OIL.silk, 520), k: "Silk set", qa: "9.7" },
  { src: px(OIL.moss, 520), k: "Moss & wood", qa: "9.4" },
  { src: px(OIL.florals, 520), k: "Dried florals", qa: "9.8" },
  { src: px(OIL.vanity, 520), k: "Vanity", qa: "9.5" },
];
const PLAN = ["Read label, glass and pump", "Match light to the bottle", "Plan 4 sets: silk, moss, florals, vanity", "Check every image against your photo", "Cut a 9:16 video ad"];
const T = { analyse: 900, plan: 1800, shots: 3000, video: 7200, end: 11500 };

export default function StudioDemo() {
  const [t, setT] = useState(0);
  const box = useRef(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setT(T.end - 1); return; }
    let start = performance.now(), raf = 0, visible = true, last = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { start = performance.now() - last; raf = requestAnimationFrame(tick); } });
    io.observe(box.current);
    function tick(now) {
      raf = 0; if (!visible) return;
      last = (now - start) % T.end;
      setT(Math.floor(last / 100) * 100); // 10 updates a second is plenty
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);
  const vid = useRef(null);
  const videoOn = t >= T.video;
  useEffect(() => { const v = vid.current; if (!v) return; if (videoOn) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); }, [videoOn]);
  const planDone = Math.max(0, Math.min(PLAN.length, Math.floor((t - T.plan) / 900) + 1));
  const shotOn = (i) => t >= T.shots + i * 700;
  const shotReady = (i) => t >= T.shots + i * 700 + 1100;
  const progress = Math.max(0, Math.min(1, (t - T.shots) / (T.video - T.shots)));
  const head = Math.max(0, Math.min(1, (t - T.video) / (T.end - T.video)));
  const status = t < T.analyse ? "Uploading product.jpg" : t < T.plan ? "Analysing product" : t < T.shots ? "Planning the shoot" : t < T.video ? `Shooting ${Math.min(4, Math.floor((t - T.shots) / 700) + 1)} of 4` : "Rendering video ad";

  return (
    <div className="sd" ref={box}>
      <div className="sd-bar">
        <span className="sd-dots"><i /><i /><i /></span>
        <span className="sd-tab"><img className="sd-fav" src="/lumio-mark.svg" alt="" />Cleansing oil · Issue 01</span>
        <span className="sd-sp" />
        <span className="sd-pill">4:5</span>
        <span className="sd-pill">Studio sets</span>
        <span className="sd-export">Export ZIP</span>
      </div>
      <div className="sd-body">
        <aside className="sd-left">
          <span className="sd-lab">Product</span>
          <div className={`sd-prod ${t >= T.analyse ? "ok" : ""}`}>
            <img src={DEMO_PRODUCT} alt="Product photo: cleansing oil pump bottle" />
            {t < T.analyse && <i className="sd-up" style={{ width: `${(t / T.analyse) * 100}%` }} />}
            {t >= T.analyse && t < T.plan && <i className="sd-scan" />}
          </div>
          <div className="sd-tags">
            {["Skincare", "Frosted glass", "White pump", "Label read"].map((x, i) => <span key={x} className={t >= T.analyse + 200 + i * 180 ? "on" : ""}>{x}</span>)}
          </div>
          <span className="sd-lab">Model</span>
          <div className="sd-cast">{["—", "W", "M", "H"].map((c, i) => <span key={c} className={i === 0 ? "on" : ""}>{c}</span>)}</div>
          <span className="sd-lab">Engine</span>
          <div className="sd-eng"><b />Cloudflare FLUX<small>free</small></div>
        </aside>
        <main className="sd-main">
          <div className="sd-status"><span className="sd-spin" />{status}<em>{Math.round(progress * 100)}%</em></div>
          <div className="sd-grid">
            {DEMO_SHOTS.map((s, i) => (
              <figure key={s.k} className={`sd-shot ${shotOn(i) ? "on" : ""} ${shotReady(i) ? "ready" : ""}`}>
                <img src={s.src} alt={`Example ${s.k.toLowerCase()} shot`} loading="lazy" />
                <span className="sd-k">{s.k}</span>
                {shotReady(i) && <span className="sd-qa">QA {s.qa}</span>}
              </figure>
            ))}
          </div>
        </main>
        <aside className="sd-right">
          <span className="sd-lab">Creative director</span>
          <p className="sd-me">Soft natural sets for my cleansing oil: silk, moss, florals and a vanity.</p>
          <ol className="sd-plan">{PLAN.map((p, i) => <li key={p} className={i < planDone ? "done" : i === planDone ? "now" : ""}><i />{p}</li>)}</ol>
          <div className={`sd-reel ${videoOn ? "on" : ""}`}>
            <video ref={vid} src={FEED[10].s} muted playsInline loop preload="none" />
            <span>9:16 video ad</span>
          </div>
        </aside>
      </div>
      <div className="sd-tl">
        <div className="sd-row"><b>Video</b><div className="sd-clips">{DEMO_SHOTS.map((s, i) => <span key={s.k} style={{ backgroundImage: `url(${s.src})`, opacity: shotReady(i) ? 1 : 0.15 }} />)}</div></div>
        <div className="sd-row"><b>Captions</b><div className="sd-caps">{["Melts makeup", "in seconds", "no residue", "Shop now"].map((c, i) => <span key={c} className={head > i * 0.24 ? "on" : ""}>{c}</span>)}</div></div>
        <div className="sd-row"><b>Voice</b><div className="sd-wave">{Array.from({ length: 64 }, (_, i) => <i key={i} style={{ height: `${20 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)) * 80}%` }} />)}</div></div>
        <i className="sd-head" style={{ left: `calc(84px + (100% - 96px) * ${head})` }} />
      </div>
    </div>
  );
}
