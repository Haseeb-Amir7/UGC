"use client";
import { useEffect, useRef, useState } from "react";
import { px, P, U, OIL, TUB } from "./media";

// "The Issue": a 3D magazine that opens as you scroll. Cover -> on-model spread ->
// still-life spread -> back cover CTA. Pure CSS 3D page turns driven by GSAP scrub.
const BEATS = [
  ["The cover", "Your product, styled like a campaign. Masthead, cover lines and your brand colours, made from one upload."],
  ["On-model spread", "AI models who keep one face across the shoot, holding and wearing your real product."],
  ["Still life", "Your exact product photo placed on studio sets. Not redrawn, so the label stays true."],
  ["The video issue", "Every spread becomes a 9:16 ad with captions, music and voice, ready to post."],
];

export function Cover({ img = px(TUB.hold, 1000), compact, live, head = <>Your daily<br /><i>ritual</i></>, alt = "Cover photo: a model holding a white supplement tub" }) {
  // live: the cover swaps to the visitor's own product the moment they drop a photo in the hero
  const [mine, setMine] = useState(null);
  useEffect(() => {
    if (!live) return;
    const on = (e) => setMine(e.detail?.url || null);
    window.addEventListener("lumio:product", on);
    return () => window.removeEventListener("lumio:product", on);
  }, [live]);
  return (
    <div className={`mz-cover ${compact ? "sm" : ""} ${mine ? "mine" : ""}`} data-testid={live ? "hero-cover" : undefined}>
      <img src={img} alt={alt} />
      {mine && <div className="mz-mine" key={mine}><img src={mine} alt="Your product on the cover" /><span className="mz-mine-tag">Your product · live preview</span></div>}
      <div className="mz-mast">Lumio</div>
      <div className="mz-issue"><span>Issue Nº 01</span><span>The product issue</span><span>Free</span></div>
      <ul className="mz-lines">
        <li><b>100+</b> ads from<br />one photo</li>
        <li><b>Same face,</b><br />every shot</li>
        <li><i>Inside:</i> the<br />video issue</li>
      </ul>
      <div className="mz-head">{mine ? <>Your product,<br /><i>on the cover.</i></> : head}</div>
      <div className="mz-code" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ width: `${1 + ((i * 7) % 4)}px` }} />)}</div>
    </div>
  );
}

export default function Issue() {
  const sec = useRef(null);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    let ctx, alive = true;
    (async () => {
      const { gsap } = await import("gsap"); const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      if (!alive) return;
      gsap.registerPlugin(ScrollTrigger);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: { trigger: sec.current, start: "top top", end: "bottom bottom", scrub: 0.9,
          onUpdate: (s) => setBeat(Math.min(3, Math.floor(s.progress * 4.2))) } });
        tl.fromTo(".mz-book", { rotateX: 28, rotateZ: -8, x: "0%", scale: 0.86 }, { rotateX: 12, rotateZ: 0, x: "25%", scale: 1, duration: 1 })
          .to(".mz-leaf.l1", { rotateY: -178, duration: 1.4 }, 0.9)
          .to(".mz-book", { x: "50%", duration: 1.4 }, 0.9)
          .to(".mz-leaf.l2", { rotateY: -176, duration: 1.4 }, 2.6)
          .to(".mz-leaf.l3", { rotateY: -174, duration: 1.4 }, 4.2)
          .to(".mz-book", { rotateX: 0, scale: 0.96, duration: 1 }, 4.2)
          .to({}, { duration: 0.6 });
      }, sec);
    })();
    // drag the magazine sideways to turn its pages (moves the scroll position the pages are tied to)
    const st = sec.current.querySelector(".mz-stage");
    let d = null;
    const down = (e) => { if (e.button) return; d = { x: e.clientX, y: window.scrollY }; st.setPointerCapture(e.pointerId); st.classList.add("grab"); };
    const move = (e) => {
      if (!d) return;
      const per = (sec.current.offsetHeight - window.innerHeight) / Math.max(320, st.clientWidth * 1.6);
      const to = d.y + (d.x - e.clientX) * per;
      if (window.__lenis) window.__lenis.scrollTo(to, { immediate: true }); else window.scrollTo(0, to);
    };
    const up = () => { d = null; st.classList.remove("grab"); };
    st.addEventListener("pointerdown", down); st.addEventListener("pointermove", move);
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
    return () => { alive = false; ctx?.revert(); st.removeEventListener("pointerdown", down); st.removeEventListener("pointermove", move); st.removeEventListener("pointerup", up); st.removeEventListener("pointercancel", up); };
  }, []);
  return (
    <section className="mz" ref={sec} id="issue" aria-label="See a full shoot as a magazine">
      <div className="mz-pin">
        <div className="mz-copy">
          <span className="ed-kicker">The issue</span>
          <h2>One upload.<br /><i>A whole issue.</i></h2>
          <ol>{BEATS.map(([t, d], i) => <li key={t} className={i === beat ? "on" : i < beat ? "done" : ""}><span>{String(i + 1).padStart(2, "0")}</span><div><b>{t}</b><p>{d}</p></div></li>)}</ol>
        </div>
        <div className="mz-stage" data-testid="mz-stage">
          <span className="mz-drag" aria-hidden="true"><i>←</i> Drag the page</span>
          <div className="mz-book">
            {/* right-hand page that sits under everything: the back cover */}
            <div className="mz-page base">
              <div className="mz-back">
                <video src="https://videos.pexels.com/video-files/6801666/6801666-sd_540_960_30fps.mp4" muted loop playsInline autoPlay preload="none" />
                <div><span className="ed-kicker light">The video issue</span><b>Every spread,<br />now a reel.</b><a href="/studio" className="mz-cta">Start your issue →</a></div>
              </div>
            </div>
            {/* leaf 3: still life */}
            <div className="mz-leaf l3">
              <div className="mz-face front"><div className="mz-spread"><img src={px(U.perfOrange, 700)} alt="Still life: fragrance bottles in golden light" /><span className="mz-cap">Studio set · exact product</span></div></div>
              <div className="mz-face back"><div className="mz-spread txt"><span className="ed-kicker">Still life</span><b>Lit like<br /><i>glass.</i></b><p>Seven studio sets place your real photo. Unlimited, free, label perfect.</p><img src={px(U.serum, 500)} alt="Serum bottle on a pedestal" /></div></div>
            </div>
            {/* leaf 2: on-model */}
            <div className="mz-leaf l2">
              <div className="mz-face front"><div className="mz-spread"><img src={px(TUB.hug, 700)} alt="On-model shot: model holding the tub" /><span className="mz-cap">On model · same face</span></div></div>
              <div className="mz-face back"><div className="mz-spread duo"><img src={px(TUB.still, 500)} alt="The tub on a table" /><img src={px(TUB.hold, 500)} alt="Model holding the tub" /><span className="mz-cap">Product · on model</span></div></div>
            </div>
            {/* leaf 1: the cover */}
            <div className="mz-leaf l1">
              <div className="mz-face front"><Cover /></div>
              <div className="mz-face back"><div className="mz-spread txt"><span className="ed-kicker">Editor's letter</span><b>Shot in<br /><i>minutes.</i></b><p>An AI creative director reads your product, plans the shoot, casts a model and checks every frame against your photo.</p><span className="mz-sign">Lumio</span></div></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
