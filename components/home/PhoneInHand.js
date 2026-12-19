"use client";
import { useEffect, useRef } from "react";
import { FEED } from "./Phone";

// A phone held in an illustrated hand plays an ad; what Lumio checks floats around it.
// Feature cards, not testimonials: we do not invent reviews.
const LEFT = [
  ["Same face", "One casting photo keeps your model consistent in every shot."],
  ["Label true", "Every AI image is compared with your product photo."],
  ["QA or reshoot", "Weak images are fixed once, automatically."],
];
const RIGHT = [
  ["Captions + voice", "Word-by-word captions and an AI voice in 3 languages."],
  ["Every format", "9:16 for Reels and TikTok, 4:5 for feed, 1:1 for shops."],
  ["Yours to post", "No watermark. Download a ZIP or the MP4."],
];

export default function PhoneInHand() {
  const v = useRef(null), box = useRef(null);
  useEffect(() => {
    const el = v.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { threshold: 0.3 });
    io.observe(el);
    let ctx, alive = true;
    (async () => {
      const { gsap } = await import("gsap"); const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      if (!alive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        gsap.fromTo(".pih-hold", { y: 160, rotate: 8 }, { y: 0, rotate: -4, ease: "none", scrollTrigger: { trigger: box.current, start: "top bottom", end: "center center", scrub: true } });
        gsap.utils.toArray(".pih-card").forEach((c, i) => gsap.from(c, { x: c.classList.contains("l") ? -80 : 80, y: 30, opacity: 0, rotate: c.classList.contains("l") ? -6 : 6, duration: 1, ease: "power3.out", delay: (i % 3) * 0.1, scrollTrigger: { trigger: c, start: "top 90%" } }));
      }, box);
    })();
    return () => { alive = false; io.disconnect(); ctx?.revert(); };
  }, []);
  const clip = FEED[6];
  return (
    <div className="pih" ref={box} data-testid="phone-in-hand">
      <div className="pih-col">{LEFT.map(([t, d]) => <div key={t} className="pih-card l" data-tilt="10"><b>{t}</b><p>{d}</p></div>)}</div>
      <div className="pih-hold" aria-hidden="true">
        <svg className="pih-hand back" viewBox="0 0 300 420"><defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1c7a4" /><stop offset=".6" stopColor="#d99b74" /><stop offset="1" stopColor="#b97955" /></linearGradient></defs>
          <path d="M18 420 C 14 356, 28 300, 60 262 L 246 252 C 280 276, 294 322, 290 376 L 288 420 Z" fill="url(#sk)" /></svg>
        <div className="pih-phone">
          <video ref={v} src={clip.m} muted loop playsInline preload="none" />
          <span className="pih-top"><i /><i /><i /></span>
          <div className="ft-cap"><b>@yourbrand</b><p>{clip.caption}</p><i>{clip.cta} ›</i></div>
        </div>
        <svg className="pih-hand front" viewBox="0 0 300 420"><defs><linearGradient id="sk2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3cdab" /><stop offset="1" stopColor="#c98762" /></linearGradient></defs>
          <g fill="url(#sk2)">
            <rect x="18" y="246" width="54" height="27" rx="13.5" transform="rotate(-8 45 259)" />
            <rect x="14" y="279" width="58" height="28" rx="14" transform="rotate(-5 43 293)" />
            <rect x="16" y="313" width="56" height="27" rx="13.5" transform="rotate(-3 44 326)" />
            <rect x="22" y="346" width="48" height="25" rx="12.5" />
            <rect x="214" y="268" width="78" height="32" rx="16" transform="rotate(-38 253 284)" />
          </g>
          <g fill="rgba(255,255,255,.35)"><rect x="24" y="252" width="12" height="9" rx="4" transform="rotate(-8 45 259)" /><rect x="20" y="285" width="12" height="9" rx="4" transform="rotate(-5 43 293)" /><rect x="22" y="319" width="12" height="9" rx="4" /></g>
          </svg>
      </div>
      <div className="pih-col">{RIGHT.map(([t, d]) => <div key={t} className="pih-card r" data-tilt="10"><b>{t}</b><p>{d}</p></div>)}</div>
    </div>
  );
}
