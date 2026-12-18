"use client";
import { useEffect, useRef } from "react";
import { px, P, OIL, TUB } from "./media";

// A photographer's contact sheet on a light box. Frames scroll past in film strips,
// and the grease-pencil circles draw themselves on the keepers (Lumio's QA picks).
const ROWS = [
  [OIL.product, OIL.silk, OIL.moss, OIL.florals, OIL.vanity, OIL.marble, OIL.duo, OIL.flatlay],
  [TUB.hold, TUB.hug, TUB.still, P.watchWrist, P.watchDark, P.watches, P.dropper, P.serumWhite],
  [P.coffeeHand, P.coffeePack, P.bagWoman, P.bagRed, P.sunniesWoman, P.phonesTrench, P.lipsPink, P.cosmeticsWhite],
];
const PICKS = { "0-0": 1, "0-3": 1, "1-2": 1, "1-5": 1, "2-0": 1, "2-4": 1 };

export default function ContactSheet() {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("drawn")), { threshold: 0.6 });
    el.querySelectorAll(".cs-pick").forEach((n) => io.observe(n));
    let ctx, alive = true;
    (async () => {
      const { gsap } = await import("gsap"); const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      if (!alive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        gsap.utils.toArray(".cs-strip").forEach((s, i) => gsap.fromTo(s, { xPercent: i % 2 ? -14 : 2 }, { xPercent: i % 2 ? 2 : -14, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } }));
        gsap.fromTo(".cs-box", { rotateX: 22, y: 60 }, { rotateX: 0, y: 0, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 25%", scrub: true } });
      }, el);
    })();
    return () => { alive = false; io.disconnect(); ctx?.revert(); };
  }, []);
  return (
    <div className="cs" ref={box}>
      <div className="cs-box">
        {ROWS.map((row, r) => (
          <div className="cs-strip" key={r}>
            <span className="cs-edge">LUMIO 400 · {String(r + 1).padStart(2, "0")}A ▸ ▸ ▸</span>
            {row.map((id, i) => {
              const pick = PICKS[`${r}-${i}`];
              return (
                <figure key={id} className={`cs-frame ${pick ? "cs-pick" : ""}`}>
                  <img src={px(id, 360)} alt="" loading="lazy" />
                  <span className="cs-no">{r * 8 + i + 1}</span>
                  {pick && <svg className="cs-ring" viewBox="0 0 120 150" aria-hidden="true"><path d="M60 6 C 104 4, 116 40, 114 78 C 112 120, 90 146, 56 144 C 20 142, 4 112, 6 72 C 8 34, 26 10, 66 8" pathLength="1" /></svg>}
                  {pick && <span className="cs-qa">QA ✓</span>}
                </figure>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
