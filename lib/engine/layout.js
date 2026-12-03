// Frame geometry per aspect and scene purpose (fractions of the frame).
export const ASPECTS = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] };
export const OVERSCAN = 1.14;

const LAYOUT = {
  "16:9": { hook: [0.5, 0.47, 0.64], intro: [0.71, 0.53, 0.7], benefit: [0.71, 0.52, 0.68], cta: [0.5, 0.4, 0.52] },
  "1:1": { hook: [0.5, 0.46, 0.62], intro: [0.5, 0.45, 0.56], benefit: [0.5, 0.45, 0.56], cta: [0.5, 0.4, 0.46] },
  "9:16": { hook: [0.5, 0.45, 0.5], intro: [0.5, 0.47, 0.46], benefit: [0.5, 0.44, 0.44], cta: [0.5, 0.4, 0.36] },
};
const MAX_W = {
  "9:16": { hook: 0.84, intro: 0.8, benefit: 0.78, cta: 0.7 },
  "1:1": { hook: 0.8, intro: 0.76, benefit: 0.76, cta: 0.64 },
  "16:9": { hook: 0.7, intro: 0.44, benefit: 0.42, cta: 0.5 },
};

export const layout = (aspect, purpose) => LAYOUT[aspect][purpose];

// Product height in px that fits both the height and width limits (wide products shrink).
export function fitHeight(aspect, purpose, W, H, cw, ch) {
  return Math.min(LAYOUT[aspect][purpose][2] * H, (MAX_W[aspect][purpose] * W * ch) / cw);
}

export function positions(aspect, purpose, W, H) {
  if (aspect === "16:9") {
    const side = purpose === "intro" || purpose === "benefit";
    return {
      caption: side ? [0.27 * W, 0.62 * H] : [0.5 * W, 0.885 * H],
      headline: side ? [0.27 * W, 0.42 * H] : [0.5 * W, 0.1 * H],
      tag: side ? [0.27 * W, 0.3 * H] : [0.5 * W, 0.08 * H],
      pillY: 0.745 * H, textWidth: side ? 0.42 * W : 0.86 * W,
    };
  }
  if (aspect === "1:1") return { caption: [0.5 * W, 0.86 * H], headline: [0.5 * W, 0.095 * H], tag: [0.5 * W, 0.085 * H], pillY: 0.705 * H, textWidth: 0.86 * W };
  return { caption: [0.5 * W, 0.765 * H], headline: [0.5 * W, 0.15 * H], tag: [0.5 * W, 0.14 * H], pillY: 0.645 * H, textWidth: 0.86 * W };
}

const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const easeOutBack = (u, s = 1.4) => { const x = u - 1; return x * x * ((s + 1) * x + s) + 1; };
export { easeOutCubic, easeOutBack };

// Product and camera motion per scene template.
export function sceneMotion(purpose, u, t) {
  if (purpose === "hook") {
    const e = easeOutCubic(Math.min(1, t / 0.55));
    return { scale: 1.28 - 0.28 * e, rot: -5 * (1 - e), dx: 0, dy: 0.02 * (1 - e), zoom: 1 + 0.06 * u, panX: 0, panY: 0 };
  }
  if (purpose === "intro") {
    const e = easeOutBack(Math.min(1, t / 0.6));
    return { scale: 0.98 + 0.04 * u, rot: 2 * (1 - Math.min(1, t / 0.6)), dx: 0, dy: 0.6 * (1 - e), zoom: 1.03, panX: -0.03 + 0.06 * u, panY: 0 };
  }
  if (purpose === "benefit") {
    const e = easeOutCubic(Math.min(1, t / 0.45));
    return { scale: 0.92 + 0.08 * e + 0.03 * u, rot: Math.sin(u * Math.PI) * 3, dx: Math.sin(u * Math.PI * 1.2) * 0.02, dy: 0, zoom: 1.08 - 0.06 * u, panX: 0, panY: 0.02 * u };
  }
  const e = easeOutCubic(Math.min(1, t / 0.5));
  return { scale: 0.9 + 0.1 * e, rot: 0, dx: 0, dy: Math.sin(t * 2.4) * 0.006, zoom: 1 + 0.03 * u, panX: 0, panY: 0 };
}
