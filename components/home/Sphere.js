"use client";
import { useCallback, useRef } from "react";
import { usePinProgress } from "@/components/fx/pin";
import HeroField from "./HeroField";
// Hundreds of shots pull into one photo, then open into a room of ads around you.
export default function Sphere({ children }) {
  const box = useRef(null), prog = useRef(0.1), go = useCallback((p) => { prog.current = 0.1 + p * 0.85; const s = box.current?.style; s?.setProperty("--a", Math.max(0, 1 - Math.abs(p - 0.34) / 0.16).toFixed(3)); s?.setProperty("--b", Math.min(1, Math.max(0, (p - 0.72) / 0.14)).toFixed(3)); if (box.current) box.current.dataset.in = p > 0.76 ? "1" : ""; }, []); usePinProgress(box, go);
  return <section className="sp1" ref={box} data-testid="sphere"><div className="sp1-pin"><HeroField progressRef={prog} /><h2 className="sp1-a">One photo in.</h2><div className="sp1-b"><h2>A whole campaign out.</h2>{children}</div></div></section>;
}
