"use client";
import { useEffect, useRef } from "react";
import { px, U } from "@/components/home/media";

// "The method": four chapters scroll past while one 3D product stays on stage and
// changes pose with them. Headlines start as outlines and fill with ink as you read,
// a lime rail tracks the chapter, a beam of light sweeps across between chapters.
const CH = [
  { n: "I / IV", h: ["Your product.", "Not a lookalike."], p: "One photo locks your label, shape and colour. Every frame Lumio makes is compared against it, so the product in the ad is the product you sell.", img: U.budsCase, alt: "Black earbuds case, studio shot", tag: "Earbuds · studio", img2: U.budsOpen, alt2: "Open earbuds case on dark set" },
  { n: "II / IV", h: ["Lit like", "a campaign."], p: "Studio sets, colour backdrops and models cast to your brief. Light that respects glass, gloss and skin, in the look of a real shoot.", img: U.phonesYellow, alt: "Headphones on a yellow backdrop", tag: "Headphones · colour set", img2: U.shoeBeige, alt2: "Sneaker on an orange set" },
  { n: "III / IV", h: ["Checked,", "frame by frame."], p: "An AI reviewer scores every shot against your product. Weak frames are reshot once, automatically, before you ever see them.", img: U.serum, alt: "Serum bottle on a pedestal", tag: "Skincare · still life", qa: true, img2: U.jar, alt2: "Cream jar on stone" },
  { n: "IV / IV", h: ["Every ad.", "Everywhere."], p: "Stills, UGC, covers and short video ads, sized for every feed. One photo in. A season of content out.", img: U.perfHand, alt: "Hand holding a fragrance bottle", tag: "Fragrance · in hand", img2: U.holdBottle, alt2: "Hands holding a dropper bottle" },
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
          gsap.from(ch.querySelectorAll(".mf-n, .mf-p, .mf-proof"), { y: 40, opacity: 0, duration: 1.1, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: ch, start: "top 70%" } });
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
              <figure className="mf-shot sm" data-tilt><img src={px(c.img2, 420)} alt={c.alt2} loading="lazy" /></figure>
              <figure className="mf-shot mob" data-tilt><img src={px(c.img, 520)} alt={c.alt} loading="lazy" /><figcaption>{c.tag}</figcaption></figure>
            </div>
          </article>
        ))}
      </div>
      <div className="mf-stage">
        <div className="mf-sticky">
          <div className="mf-floor" aria-hidden="true" />
          <div className="mf-deck">
            {CH.map((c, i) => (
              <figure className={`mf-big b${i}`} key={c.n}>
                <img src={px(c.img, 900)} alt={c.alt} loading="lazy" />
                <figcaption><b>{c.tag}</b>{c.qa ? <em>QA 9.6 ✓</em> : <em>4:5</em>}</figcaption>
                {c.qa && <span className="mf-scan" aria-hidden="true" />}
              </figure>
            ))}
          </div>
          <div className="mf-hud" aria-hidden="true">
            {CH.map((c, i) => <span key={i} className={`mf-dot d${i}`}>{c.n.split(" ")[0]}</span>)}
          </div>
          <div className="mf-beam" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
