"use client";
import { useEffect, useRef } from "react";
import { px, U } from "@/components/home/media";

// "The method": four chapters scroll past while one 3D product stays on stage and
// changes pose with them. Headlines start as outlines and fill with ink as you read,
// a lime rail tracks the chapter, a beam of light sweeps across between chapters.
const CH = [
  { n: "I / IV", h: ["Product", "photography."], p: "Studio sets, colour backdrops and still life, lit like a campaign. Your label, shape and colour stay exactly yours.", img: U.serum, alt: "Serum bottle on a pedestal in soft light", tag: "Skincare · still life", img2: U.phonesYellow, alt2: "Headphones on a yellow backdrop" },
  { n: "II / IV", h: ["UGC and", "models."], p: "Creator-style shots with AI models cast to your brief. The same face across every frame of a shoot.", img: U.holdBottle, alt: "Hands holding a dropper bottle", tag: "Skincare · in hand", img2: U.perfHand, alt2: "Hand holding a fragrance bottle" },
  { n: "III / IV", h: ["Video", "ads."], p: "Vertical ads with motion, captions and an AI voice, ready for Reels, TikTok and Shorts.", img: U.shoeBeige, alt: "Sneaker on an orange set", tag: "Sneakers · campaign", img2: U.watchRound, alt2: "Smartwatch on a dark table" },
  { n: "IV / IV", h: ["Retouch and", "cleanup."], p: "Logos, date stamps and stray text lifted off your own photos and videos, rebuilt so no one can tell.", img: U.budsCase, alt: "Earbuds case on a sage set", tag: "Earbuds · retouch", link: "/cleanup", img2: U.camera, alt2: "Camera on white" },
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
    <section className="mf" id="capabilities" ref={root} data-ch="0" data-testid="manifesto">
      <div className="mf-rail" aria-hidden="true"><div className="mf-rail-in"><i /></div></div>
      <div className="mf-text">
        <header className="mf-intro">
          <span className="ed-kicker">Capabilities</span>
          <h2 className="mf-title" data-split>Everything a launch needs.<br /><i>From one photo.</i></h2>
        </header>
        {CH.map((c, i) => (
          <article className={`mf-ch${c.qa ? " qa" : ""}`} key={c.n} data-i={i}>
            <span className="mf-n">{c.n}</span>
            <h3 className="mf-h">{c.h.map((l, k) => <span key={k}>{l}</span>)}</h3>
            <p className="mf-p">{c.p}</p>
            {c.link && <a className="mf-link" href={c.link}>Open the watermark remover →</a>}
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
                <figcaption><b>{c.tag}</b><em>{["Studio", "On model", "Video", "Retouch"][i]}</em></figcaption>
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
