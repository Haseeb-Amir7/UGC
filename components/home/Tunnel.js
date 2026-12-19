"use client";
import { useRef } from "react";
import { px, U, TUB } from "./media";
import { usePinProgress } from "@/components/fx/pin";

// "The gallery" as a fly-through: real shots hang in 3D depth and scrolling pushes the
// camera through them. One CSS variable (--p) drives everything, so it stays smooth.
const SHOTS = [
  [U.budsCase, "Earbuds", "Studio"], [TUB.hold, "Supplements", "On model"], [U.phonesYellow, "Headphones", "Colour set"],
  [U.serum, "Skincare", "Pedestal"], [U.shoeBeige, "Sneakers", "Campaign"], [U.perfHand, "Fragrance", "In hand"],
  [U.watchRound, "Watch", "Night light"], [U.sunGold, "Sunglasses", "Colour set"], [U.holdJar, "Skincare", "UGC"],
  [U.camera, "Camera", "Clean white"], [U.perfOrange, "Fragrance", "Golden hour"], [U.shoeColor, "Sneakers", "Plinth"],
  [U.phonesClay, "Headphones", "Clay set"], [U.jar, "Skincare", "Stone"], [U.budsDark, "Earbuds", "Dark set"], [TUB.hug, "Supplements", "UGC"],
];
// spread left/right/up/down so the centre stays open for the camera path
const POS = [[-30, -14], [28, 10], [-24, 18], [30, -16], [-34, 4], [22, 20], [-18, -20], [34, 2], [-28, 14], [24, -12], [-32, -6], [20, 16], [-22, 20], [32, -18], [-26, -10], [26, 8]];
const GAP = 520;

export default function Tunnel() {
  const box = useRef(null);
  usePinProgress(box, (p) => box.current?.style.setProperty("--p", p.toFixed(4)));
  return (
    <div className="tn" ref={box} data-testid="tunnel" style={{ "--len": SHOTS.length * GAP }}>
      <div className="tn-pin">
        <div className="tn-world">
          {SHOTS.map(([id, k, set], i) => (
            <figure className="tn-card" key={i} style={{ "--x": POS[i][0], "--y": POS[i][1], "--z": -(i + 1) * GAP }}>
              <img src={px(id, 640)} alt={`${k}, ${set.toLowerCase()} shot`} loading="lazy" />
              <figcaption><b>{k}</b><span>{set}</span></figcaption>
            </figure>
          ))}
        </div>
        <div className="tn-hud" aria-hidden="true"><span>Scroll to fly through</span><i /></div>
      </div>
    </div>
  );
}
