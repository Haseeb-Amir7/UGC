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

// v30 feed: 22 vertical clips across categories (Pexels free licence), 360p for the 3D tunnel, 540p for big players
const F = (id, fps) => ({ s: V(id, `sd_360_640_${fps}fps`), m: V(id, `sd_540_960_${fps}fps`) });
export const FEED = [
  { id: 7550880, ...F(7550880, 25), tag: "Skincare", caption: "My 3-step routine, zero filter", cta: "Shop the serum" },
  { id: 7815884, ...F(7815884, 25), tag: "Fragrance", caption: "Smells like a spring evening", cta: "Try it" },
  { id: 15689185, ...F(15689185, 24), tag: "Footwear", caption: "Wore them all week. Still clean.", cta: "Shop now" },
  { id: 6963730, ...F(6963730, 24), tag: "Coffee", caption: "The 7am ritual I never skip", cta: "Order beans" },
  { id: 6956637, ...F(6956637, 25), tag: "Unboxing", caption: "Okay the packaging is unreal", cta: "Get yours" },
  { id: 8479189, ...F(8479189, 24), tag: "Makeup", caption: "Blends in seconds, lasts all day", cta: "Shop the shade" },
  { id: 8738298, ...F(8738298, 25), tag: "Fashion", caption: "The coat everyone keeps asking about", cta: "Shop the look" },
  { id: 7290889, ...F(7290889, 25), tag: "Lipstick", caption: "One swipe. That colour.", cta: "Shop now" },
  { id: 7683361, ...F(7683361, 24), tag: "Audio", caption: "Focus mode: on", cta: "Listen now" },
  { id: 8802332, ...F(8802332, 30), tag: "Wellness", caption: "Breakfast in 60 seconds", cta: "Try it" },
  { id: 6801666, ...F(6801666, 30), tag: "Serum", caption: "Two drops. Glow all day.", cta: "Shop now" },
  { id: 8516555, ...F(8516555, 30), tag: "Jewelry", caption: "Catches the light every time", cta: "See the set" },
  { id: 6446140, ...F(6446140, 25), tag: "Self-care", caption: "Sunday reset, 10 minutes", cta: "Learn more" },
  { id: 7539227, ...F(7539227, 25), tag: "Streetwear", caption: "Built for the skatepark", cta: "Shop now" },
  { id: 5561960, ...F(5561960, 25), tag: "Menswear", caption: "Weekend fit, sorted", cta: "Shop the look" },
  { id: 8999072, ...F(8999072, 25), tag: "Beauty", caption: "My everyday nude", cta: "Find your shade" },
  { id: 7615789, ...F(7615789, 24), tag: "Natural", caption: "Real honey, real results", cta: "Shop now" },
  { id: 6565836, ...F(6565836, 24), tag: "Retail", caption: "Haul day!! here's everything", cta: "See more" },
  { id: 8055973, ...F(8055973, 30), tag: "Running", caption: "Soft landing, every step", cta: "Shop now" },
  { id: 9710787, ...F(9710787, 25), tag: "Apparel", caption: "Colour for every mood", cta: "Shop now" },
  { id: 7316981, ...F(7316981, 25), tag: "Gifting", caption: "Wrapped and ready", cta: "Gift it" },
  { id: 7563874, ...F(7563874, 30), tag: "Small brand", caption: "Thank you for shopping small", cta: "Visit store" },
];
