"use client";
import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { px, OIL, TUB } from "@/components/home/media";

const Bottle3D = dynamic(() => import("@/components/home/Bottle3D"), { ssr: false });

// "The method": four chapters scroll past while one 3D product stays on stage and
// changes pose with them. Headlines start as outlines and fill with ink as you read,
// a lime rail tracks the chapter, a beam of light sweeps across between chapters.
const CH = [
  { n: "I / IV", h: ["Your product.", "Not a lookalike."], p: "One photo locks your label, shape and colour. Every frame Lumio makes is compared against it, so the bottle in the ad is the bottle you sell.", img: OIL.product, alt: "Cleansing oil pump bottle, product photo", tag: "Your photo" },
  { n: "II / IV", h: ["Lit like", "a campaign."], p: "Seven studio sets and models cast to your brief. Light that respects glass, gloss and skin, in the look of a real shoot.", img: OIL.silk, alt: "The same bottle on folded silk", tag: "Studio set", img2: TUB.hold, alt2: "Model holding a white tub" },
  { n: "III / IV", h: ["Checked,", "frame by frame."], p: "An AI reviewer scores every shot against your product. Weak frames are reshot once, automatically, before you ever see them.", img: OIL.marble, alt: "The same bottle on marble", tag: "QA pass", qa: true },
  { n: "IV / IV", h: ["Every ad.", "Everywhere."], p: "Stills, UGC, covers and short video ads, sized for every feed. One photo in. A season of content out.", img: OIL.duo, alt: "Two bottles styled together", tag: "Campaign", img2: OIL.drape, alt2: "Bottle on draped fabric" },
];

export default function Manifesto() {
  const root = useRef(null);
  const prog = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ctx;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      gsap.registerPlugin(ScrollTrigger);
      const el = root.current; if (!el) return;
      ctx = gsap.context(() => {
        ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (st) => {
          prog.current = st.progress;
          el.style.setProperty("--mp", st.progress.toFixed(4));
        } });
        gsap.utils.toArray(".mf-ch", el).forEach((ch, i) => ScrollTrigger.create({ trigger: ch, start: "top 55%", end: "bottom 55%", onToggle: (st) => { if (st.isActive) el.dataset.ch = String(i); } }));
        if (reduce) { el.querySelectorAll(".mf-h").forEach((h) => h.style.setProperty("--fill", 1)); return; }
        gsap.utils.toArray(".mf-ch", el).forEach((ch) => {
          gsap.fromTo(ch.querySelector(".mf-h"), { "--fill": 0 }, { "--fill": 1, ease: "none", scrollTrigger: { trigger: ch, start: "top 80%", end: "top 25%", scrub: true } });
          gsap.from(ch.querySelectorAll(".mf-n, .mf-p, .mf-proof"), { y: 40, opacity: 0, filter: "blur(10px)", duration: 1.1, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: ch, start: "top 70%" } });
          gsap.fromTo(ch.querySelectorAll(".mf-shot"), { rotateY: -38, rotateX: 12, z: -120 }, { rotateY: 0, rotateX: 0, z: 0, ease: "none", scrollTrigger: { trigger: ch, start: "top 90%", end: "center 50%", scrub: true } });
        });
        // the light beam sweeps across at each chapter change
        gsap.utils.toArray(".mf-ch", el).slice(1).forEach((ch) => {
          gsap.fromTo(el.querySelector(".mf-beam"), { yPercent: 520, opacity: 0 }, { keyframes: [{ yPercent: 0, opacity: 1, duration: 0.5 }, { yPercent: -520, opacity: 0, duration: 0.5 }], ease: "none", scrollTrigger: { trigger: ch, start: "top 95%", end: "top 15%", scrub: true }, immediateRender: false });
        });
      }, el);
    })();
    return () => ctx?.revert();
  }, []);

  return (
    <section className="mf" id="method" ref={root} data-ch="0" data-testid="manifesto">
      <div className="mf-rail" aria-hidden="true"><div className="mf-rail-in"><i /></div></div>
      <div className="mf-text">
        <header className="mf-intro">
          <span className="ed-kicker">The method</span>
          <h2 className="mf-title" data-split>One product.<br /><i>Four ways to win.</i></h2>
        </header>
        {CH.map((c, i) => (
          <article className={`mf-ch${c.qa ? " qa" : ""}`} key={c.n} data-i={i}>
            <span className="mf-n">{c.n}</span>
            <h3 className="mf-h">{c.h.map((l, k) => <span key={k}>{l}</span>)}</h3>
            <p className="mf-p">{c.p}</p>
            <div className="mf-proof">
              <figure className="mf-shot" data-tilt>
                <img src={px(c.img, 640)} alt={c.alt} loading="lazy" />
                <figcaption>{c.tag}{c.qa && <b>QA ✓</b>}</figcaption>
                {c.qa && <span className="mf-scan" aria-hidden="true" />}
              </figure>
              {c.img2 && <figure className="mf-shot sm" data-tilt><img src={px(c.img2, 480)} alt={c.alt2} loading="lazy" /></figure>}
            </div>
          </article>
        ))}
      </div>
      <div className="mf-stage">
        <div className="mf-sticky">
          <div className="mf-floor" aria-hidden="true" />
          <Bottle3D progressRef={prog} />
          <div className="mf-hud" aria-hidden="true">
            {CH.map((c, i) => <span key={i} className={`mf-dot d${i}`}>{c.n.split(" ")[0]}</span>)}
          </div>
          <div className="mf-beam" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
