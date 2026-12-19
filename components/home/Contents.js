"use client";
import { useRef, useState } from "react";
import { px, P, U, TUB } from "./media";

// Features as a magazine table of contents. Hovering a line floats its photo beside the cursor.
const ITEMS = [
  ["100+ ads from one photo", "AI shots plus feed, story, crop, colour and headline variants. Variants are made in your browser and cost no credits.", U.budsDuo, "p. 04"],
  ["Models who keep one face", "Pick a woman, man, girl, boy or hands only. One casting photo keeps the same person in every shot.", TUB.hold, "p. 12"],
  ["Your exact product", "Studio sets place your real photo, and every AI shot is checked against it. A weak image is fixed once, automatically.", U.serum, "p. 18"],
  ["Creator-style UGC", "Selfies, in-hand demos, unboxing and mirror shots: the formats people stop scrolling for.", U.holdJar, "p. 26"],
  ["Covers and campaigns", "Five magazine cover layouts with your headline, brand colours and readable type.", U.perfOrange, "p. 32"],
  ["The video issue", "1080p MP4 with motion, captions, music and AI voice, rendered in your browser.", U.phonesYellow, "p. 40"],
];

export default function Contents() {
  const [hover, setHover] = useState(-1);
  const prev = useRef(null);
  const move = (e) => { const el = prev.current; if (el) el.style.transform = `translate3d(${e.clientX + 24}px, ${e.clientY - 120}px, 0) rotate(${hover % 2 ? 4 : -4}deg)`; };
  return (
    <div className="toc" onPointerMove={move} onPointerLeave={() => setHover(-1)}>
      <ol>
        {ITEMS.map(([t, d, img, pg], i) => (
          <li key={t} onPointerEnter={() => setHover(i)} className={hover === i ? "on" : ""}>
            <span className="toc-n">{String(i + 1).padStart(2, "0")}</span>
            <div className="toc-t"><b>{t}</b><p>{d}</p></div>
            <img className="toc-thumb" src={px(img, 300)} alt="" loading="lazy" />
            <span className="toc-pg">{pg}</span>
          </li>
        ))}
      </ol>
      <div className={`toc-prev ${hover >= 0 ? "on" : ""}`} ref={prev} aria-hidden="true">
        {ITEMS.map(([t, , img], i) => <img key={t} src={px(img, 520)} alt="" className={hover === i ? "on" : ""} loading="lazy" />)}
      </div>
    </div>
  );
}
