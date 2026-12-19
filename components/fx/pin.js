"use client";
import { useEffect } from "react";

// Scroll progress (0..1) of a tall section while its sticky child is pinned.
// Calls onProgress on every ScrollTrigger update and once at start.
export function usePinProgress(ref, onProgress) {
  useEffect(() => {
    let st, alive = true;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (!alive || !ref.current) return;
      gsap.registerPlugin(ScrollTrigger);
      st = ScrollTrigger.create({ trigger: ref.current, start: "top top", end: "bottom bottom", onUpdate: (s) => onProgress(s.progress) });
      onProgress(st.progress);
    })();
    return () => { alive = false; st?.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
