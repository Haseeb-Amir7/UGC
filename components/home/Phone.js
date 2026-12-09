"use client";
import { useEffect, useRef } from "react";

// Free-licence creator footage from Pexels (pexels.com/license), streamed from the Pexels CDN.
// Used as style references for the kind of UGC ads the tool produces; credited on the page.
const V = (id, f) => `https://videos.pexels.com/video-files/${id}/${id}-${f}.mp4`;
export const CLIPS = [
  { id: 8131881, src: V(8131881, "sd_506_960_25fps"), handle: "@yourbrand", caption: "3 drops, 30 days. My skin has never looked like this ✨", tag: "Skincare", cta: "Shop the serum" },
  { id: 8938175, src: V(8938175, "sd_540_960_30fps"), handle: "@yourbrand", caption: "Unboxing day!! the packaging alone 😍", tag: "Unboxing", cta: "Get yours" },
  { id: 8410454, src: V(8410454, "sd_540_960_30fps"), handle: "@yourbrand", caption: "The only white sneaker I wear now", tag: "Footwear", cta: "Shop now" },
  { id: 8447665, src: V(8447665, "sd_506_960_25fps"), handle: "@yourbrand", caption: "One spray lasts all day. Not kidding.", tag: "Fragrance", cta: "Try it" },
  { id: 7710823, src: V(7710823, "sd_506_960_25fps"), handle: "@yourbrand", caption: "POV: you finally found the one that works", tag: "In hand", cta: "Learn more" },
  { id: 8131891, src: V(8131891, "sd_506_960_25fps"), handle: "@yourbrand", caption: "Morning routine, real results, no filter", tag: "Routine", cta: "Shop now" },
  { id: 6612518, src: V(6612518, "sd_540_960_25fps"), handle: "@yourbrand", caption: "We tested it so you don't have to", tag: "Review", cta: "See more" },
  { id: 8116582, src: V(8116582, "sd_506_960_24fps"), handle: "@yourbrand", caption: "Comfort that still looks this clean", tag: "Fashion", cta: "Shop the look" },
  { id: 4443537, src: V(4443537, "sd_540_960_20fps"), handle: "@yourbrand", caption: "Swapped my old one for this. Huge upgrade.", tag: "Demo", cta: "Order now" },
];

// plays only while on screen (saves data and battery on phones)
export function useAutoplay(ref) {
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { v.play().catch(() => {}); } else v.pause(); }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, [ref]);
}

export default function Phone({ clip, className = "", style, lazy = true, children }) {
  const vref = useRef(null);
  useAutoplay(vref);
  return (
    <div className={`phone ${className}`} style={style}>
      <div className="phone-screen">
        <video ref={vref} src={clip.src} muted loop playsInline preload={lazy ? "none" : "metadata"} aria-label={`Example ad: ${clip.caption}`} />
        <div className="ad-ui">
          <div className="ad-top"><span className="ad-live">Sponsored</span></div>
          <div className="ad-side" aria-hidden="true"><i className="ic-heart" /><i className="ic-chat" /><i className="ic-share" /></div>
          <div className="ad-bottom">
            <b>{clip.handle}</b>
            <p>{clip.caption}</p>
            <span className="ad-cta">{clip.cta}<em>›</em></span>
          </div>
          <div className="ad-bar"><i /></div>
        </div>
        {children}
      </div>
    </div>
  );
}
