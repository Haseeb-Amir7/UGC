"use client";
import { useRef, useState } from "react";
import { FEED } from "./Phone";

import { px, OIL, TUB } from "./media";
const PX = px;
// each tab pairs a product photo with a shot of the SAME product
const TABS = [
  { k: "Model", before: TUB.still, src: PX(TUB.hold), note: "A model holds your product, same face in every shot." },
  { k: "Studio", before: OIL.product, src: PX(OIL.moss), note: "Your exact product placed on a styled studio set." },
  { k: "UGC", before: TUB.still, src: PX(TUB.hug), note: "Creator-style shots: in hand, close to camera, natural light." },
  { k: "Cover", before: OIL.product, src: PX(OIL.silk), cover: true, note: "Magazine cover layouts with your headline and brand." },
  { k: "Video", beforeVideo: true, video: FEED[10].m, note: "A 9:16 video ad with captions, music and AI voice." },
];

// Before/after with a draggable divider (pointer + keyboard). Right side is a style example.
export default function BeforeAfter() {
  const [tab, setTab] = useState(0);
  const [pos, setPos] = useState(50);
  const box = useRef(null);
  const drag = (e) => {
    const r = box.current.getBoundingClientRect();
    setPos(Math.max(4, Math.min(96, ((e.clientX - r.left) / r.width) * 100)));
  };
  const t = TABS[tab];
  return (
    <div className="ba">
      <div className="ba-tabs" role="tablist" aria-label="Output type">
        {TABS.map((x, i) => <button key={x.k} type="button" role="tab" aria-selected={tab === i} className={tab === i ? "on" : ""} onClick={() => { setTab(i); setPos(50); }} data-testid={`ba-${x.k.toLowerCase()}`}>{x.k}</button>)}
      </div>
      <div className="ba-frame" ref={box} style={{ "--p": `${pos}%` }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
        onPointerMove={(e) => { if (e.buttons) drag(e); }}>
        <div className="ba-after" key={t.k}>
          {t.video ? <video src={t.video} muted loop playsInline autoPlay /> : <img src={t.src} alt={`${t.k} style example`} />}
          {t.cover && <div className="ba-cover" aria-hidden="true"><b>LUMIO</b><span>Clean skin,<br />slow mornings</span><small>No. 07 · The skincare issue</small></div>}
          <span className="ba-lab r">{t.k} · style example</span>
        </div>
        <div className="ba-before">
          {t.beforeVideo ? <video src={t.video} muted playsInline preload="metadata" className="ba-still" onLoadedMetadata={(e) => { e.currentTarget.currentTime = 1.2; }} /> : <img src={px(t.before, 900)} alt="Your product photo" />}
          <span className="ba-lab">Your photo</span>
        </div>
        <div className="ba-handle" role="slider" tabIndex={0} aria-label="Compare before and after" aria-valuemin={4} aria-valuemax={96} aria-valuenow={Math.round(pos)}
          onKeyDown={(e) => { if (e.key === "ArrowLeft") setPos((p) => Math.max(4, p - 5)); if (e.key === "ArrowRight") setPos((p) => Math.min(96, p + 5)); }}><i>‹ ›</i></div>
      </div>
      <p className="ba-note">{t.note}</p>
    </div>
  );
}
