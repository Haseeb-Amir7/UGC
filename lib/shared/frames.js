// Creative frames for still ad images. Our own scene recipes for common editorial product-ad genres,
// not copies of any specific campaign. Two ways to place the product:
//   exact: AI draws the scene WITHOUT the product; the app composites the user's real product photo
//          (label and shape stay 100% accurate). Layout says where it goes.
//   blend: AI draws the scene WITH the product from the reference photo (more natural hands and
//          interaction, but labels and small text can change).

export const FRAMES = [
  {
    id: "hero_lean", name: "Oversized hero", hint: "A giant product with a model leaning on it", swatch: "linear-gradient(160deg,#cdd8cf,#8fa597)", mode: "exact",
    scene: "minimal monochrome fashion studio in a soft color matching the brand, a stylish model in a tailored outfit leaning casually to the right side of the frame, huge empty space on the left half of the frame for a giant product, oversized bold typography texture on the back wall, soft diffused light",
    blend: "an oversized version of the product standing on the left like a giant sculpture, a stylish model in a tailored outfit leaning casually against it, minimal monochrome studio in a soft brand color, soft diffused light",
    layout: { "4:5": [0.36, 0.56, 0.7, -4], "9:16": [0.36, 0.58, 0.58, -4], "1:1": [0.35, 0.55, 0.72, -4] },
  },
  {
    id: "reach", name: "Reach out", hint: "Wide-angle shot, model reaching to the camera", swatch: "linear-gradient(160deg,#f4a9c4,#7a2b55)", mode: "blend",
    scene: "playful wide-angle fisheye fashion photo, a model in sunglasses reaching one hand toward the camera, bright pink set with a checkered floor, empty space in the lower middle foreground, glossy editorial lighting",
    blend: "playful wide-angle fisheye fashion photo, a model in sunglasses reaching toward the camera holding the product big in the foreground, bright pink set with a checkered floor, glossy editorial lighting",
    layout: { "4:5": [0.5, 0.72, 0.42, 6], "9:16": [0.5, 0.74, 0.36, 6], "1:1": [0.5, 0.72, 0.46, 6] },
  },
  {
    id: "hands", name: "Many hands", hint: "Hands reaching up toward the product", swatch: "linear-gradient(160deg,#c9653f,#7c2a16)", mode: "blend",
    scene: "several hands of different skin tones reaching upward from the bottom of the frame toward an empty space in the upper middle, solid warm terracotta backdrop, soft studio light",
    blend: "several hands of different skin tones reaching upward, the top hand holding up the product, solid warm terracotta backdrop, soft studio light",
    layout: { "4:5": [0.5, 0.33, 0.36, 0], "9:16": [0.5, 0.3, 0.3, 0], "1:1": [0.5, 0.34, 0.4, 0] },
  },
  {
    id: "bloom", name: "Bloom", hint: "Low angle among flowers and blue sky", swatch: "linear-gradient(160deg,#9cc7ef,#e98bb0)", mode: "blend",
    scene: "low-angle photo looking up through blooming pink peonies at a clear blue sky, a model looking down at the camera, empty space in the lower right foreground, bright natural sunlight",
    blend: "low-angle photo looking up through blooming pink peonies at a clear blue sky, a model holding the product toward the camera, bright natural sunlight",
    layout: { "4:5": [0.6, 0.66, 0.46, -8], "9:16": [0.6, 0.68, 0.38, -8], "1:1": [0.6, 0.64, 0.5, -8] },
  },
  {
    id: "splash", name: "Splash", hint: "Product bursting out of a water splash", swatch: "linear-gradient(160deg,#e7e5df,#9aa7ad)", mode: "exact",
    scene: "high-speed photograph of a crown-shaped clear water splash with droplets frozen in mid-air in the center of the frame, nothing inside the splash, clean light grey background, crisp studio strobe lighting",
    blend: "high-speed photograph of the product bursting out of a clear water splash with frozen droplets, clean light grey background, crisp studio strobe lighting",
    layout: { "4:5": [0.5, 0.5, 0.62, -12], "9:16": [0.5, 0.5, 0.5, -12], "1:1": [0.5, 0.5, 0.66, -12] },
  },
  {
    id: "neon", name: "Neon room", hint: "Glossy red neon tunnel, bold and premium", swatch: "linear-gradient(160deg,#ff3b4e,#3a0610)", mode: "exact",
    scene: "glossy red neon-lit tunnel room with reflective floor, a model in dark sunglasses posing in the background, empty space in the front center on the floor, cinematic moody lighting",
    blend: "glossy red neon-lit tunnel room with reflective floor, the product large in the front center, a model in sunglasses posing behind it, cinematic moody lighting",
    layout: { "4:5": [0.5, 0.64, 0.5, 0], "9:16": [0.5, 0.66, 0.42, 0], "1:1": [0.5, 0.62, 0.54, 0] },
  },
  {
    id: "podium", name: "Studio podium", hint: "Clean podium with soft shadows", swatch: "linear-gradient(160deg,#efe6da,#c9b49a)", mode: "exact",
    scene: "minimal product photography set, an empty round travertine stone podium in the center, dried botanicals and soft window shadows, warm neutral beige palette",
    blend: "the product standing on a round travertine stone podium, dried botanicals and soft window shadows, warm neutral beige palette",
    layout: { "4:5": [0.5, 0.5, 0.5, 0], "9:16": [0.5, 0.5, 0.4, 0], "1:1": [0.5, 0.48, 0.54, 0] },
  },
  {
    id: "flatlay", name: "Summer flat lay", hint: "Top-down towel, fruit and sunshine", swatch: "linear-gradient(160deg,#7fb4e6,#f0e2c9)", mode: "exact",
    scene: "top-down flat lay on a blue and white striped beach towel with sliced grapefruit, berries and sunglasses around the edges, empty space in the center, hard summer sunlight shadows",
    blend: "top-down flat lay of the product on a blue and white striped beach towel with sliced grapefruit, berries and sunglasses, hard summer sunlight shadows",
    layout: { "4:5": [0.5, 0.5, 0.5, -18], "9:16": [0.5, 0.5, 0.4, -18], "1:1": [0.5, 0.5, 0.54, -18] },
  },
  {
    id: "pastel", name: "Floating pastel", hint: "Pastel set with floating shapes", swatch: "linear-gradient(160deg,#f7d6e0,#c5d6f2)", mode: "exact",
    scene: "dreamy pastel studio set with a few small floating rounded shapes, a smiling model on the right pointing toward empty space on the left, soft even light",
    blend: "dreamy pastel studio set, the product floating on the left with small rounded shapes, a smiling model on the right pointing at it, soft even light",
    layout: { "4:5": [0.33, 0.5, 0.5, 8], "9:16": [0.33, 0.5, 0.4, 8], "1:1": [0.32, 0.5, 0.54, 8] },
  },
  {
    id: "glow", name: "Glow close-up", hint: "Sunlit face close-up with the product", swatch: "linear-gradient(160deg,#f1c27d,#b9774a)", mode: "blend",
    scene: "sunlit beauty close-up of a model with glowing skin on the right, warm golden hour light, empty space on the left side near the face",
    blend: "sunlit beauty close-up of a model with glowing skin holding the product next to her face, warm golden hour light",
    layout: { "4:5": [0.3, 0.55, 0.46, -6], "9:16": [0.3, 0.56, 0.36, -6], "1:1": [0.3, 0.55, 0.5, -6] },
  },
];

export const FRAME_SIZES = { "4:5": [1024, 1280], "9:16": [864, 1536], "1:1": [1024, 1024] };

export function framePrompt(frame, mode, product) {
  const quality = "photorealistic commercial advertising photography, high detail, natural skin, no text, no logos, no watermark";
  if (mode === "blend")
    return `${frame.blend}. The product is exactly the one in the reference image: same shape, colors, materials and label, product name "${product}". ${quality}.`;
  return `${frame.scene}. Do not show any bottle, jar, tube or product: that space must stay empty. ${quality}.`;
}

export const getFrame = (id) => FRAMES.find((f) => f.id === id);
