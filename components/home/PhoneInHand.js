"use client";
import { useEffect, useRef } from "react";
import { FEED } from "./Phone";
import { px, U } from "./media";
import { usePinProgress } from "@/components/fx/pin";

// A real hand holds a phone playing ads. The scene opens tight on the screen and dollies
// out as you scroll, the phone turns toward you, and what Lumio checks floats in from depth.
// Feature cards, not testimonials: we do not invent reviews.
const CARDS = [
  ["Same face", "One casting photo keeps your model consistent in every shot.", "l", 0.18],
  ["Label true", "Every AI image is compared with your product photo.", "r", 0.26],
  ["QA or reshoot", "Weak images are fixed once, automatically.", "l", 0.36],
  ["Captions + voice", "Word-by-word captions and an AI voice in 3 languages.", "r", 0.44],
  ["Every format", "9:16 for Reels and TikTok, 4:5 for feed, 1:1 for shops.", "l", 0.54],
  ["Yours to post", "No watermark. Download a ZIP or the MP4.", "r", 0.62],
];
const REELS = [FEED[6], FEED[1], FEED[10]];

export default function PhoneInHand() {
  const box = useRef(null), vids = useRef([]), cur = useRef(-1), seen = useRef(false);
  const show = (n) => {
    if (n === cur.current) return; cur.current = n;
    vids.current.forEach((v, i) => { if (!v) return; v.classList.toggle("on", i === n); if (i === n && seen.current) v.play().catch(() => {}); else v.pause(); });
  };
  usePinProgress(box, (p) => { box.current?.style.setProperty("--p", p.toFixed(4)); show(Math.min(REELS.length - 1, Math.floor(p * REELS.length))); });
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      seen.current = e.isIntersecting;
      const v = vids.current[Math.max(0, cur.current)];
      if (v) e.isIntersecting ? v.play().catch(() => {}) : v.pause();
    }, { threshold: 0.2 });
    io.observe(box.current); return () => io.disconnect();
  }, []);
  return (
    <div className="ph" ref={box} data-testid="phone-in-hand">
      <div className="ph-pin">
        <div className="ph-light" aria-hidden="true" />
        <div className="ph-rig">
          <img className="ph-photo" src={px(U.phoneHand, 1400)} alt="A hand holding a phone that plays an ad made with Lumio" loading="lazy" />
          <div className="ph-screen">
            {REELS.map((c, i) => (
              <video key={c.id} ref={(e) => (vids.current[i] = e)} className={i === 0 ? "on" : ""} src={c.m} muted loop playsInline preload={i === 0 ? "metadata" : "none"} aria-label={`Example ad: ${c.caption}`} />
            ))}
            <div className="ph-ui" aria-hidden="true"><span className="ph-h"><i />@yourbrand</span><p>{"Made with Lumio"}</p></div>
            <span className="ph-notch" aria-hidden="true" />
          </div>
        </div>
        {CARDS.map(([t, d, side, at], i) => (
          <div className={`ph-card ${side}`} key={t} style={{ "--t": at, "--row": Math.floor(i / 2) }}>
            <span className="ph-tick">✓</span><div><b>{t}</b><p>{d}</p></div>
          </div>
        ))}
      </div>
    </div>
  );
}
