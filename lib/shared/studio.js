// "Studio" pack: editorial product-ad shots like modern brand campaigns. One bold seamless color
// backdrop, a hand or cropped person interacting with the product, hard flash light, lots of space
// for one headline. Works for any product: the product type decides how it is held or used.

// ---- product types ---------------------------------------------------------------------------
// Each type: keywords for auto-detect, the noun used in prompts, and how each pose looks for it.
export const CATEGORIES = [
  {
    id: "footwear", label: "Shoes & footwear", noun: "shoe",
    keys: ["shoe", "sneaker", "boot", "loafer", "heel", "sandal", "slipper", "trainer", "footwear", "oxford", "derby", "moccasin", "slide", "flip flop", "khussa", "chappal", "juta", "joota", "kolhapuri", "peshawari"],
    poses: {
      offer: "one hand entering from the right edge of the frame, holding the single shoe from underneath by its sole and presenting it toward the camera, wrist in a plain dark sleeve",
      top: "a hand reaching down from the top edge of the frame, holding the shoe by its heel so it hangs in mid-air at a slight angle",
      held: "a person in dark tailored trousers holding the pair of shoes by their heels with one hand at thigh height, laces hanging loose, body cropped at the waist and knees",
      reveal: "two hands lifting the shoe out of an open shoe box with tissue paper, the box partly in frame",
      seated: "a well-dressed man sitting on a simple wooden chair wearing the shoes, legs crossed, framed from the waist down so the shoes are the sharp focus",
      use: "low-angle close-up of feet wearing the pair of shoes mid-step, cuffed trousers, cropped at the shins",
    },
  },
  {
    id: "beauty", label: "Bottles, skincare & beauty", noun: "bottle",
    keys: ["serum", "cream", "lotion", "moisturizer", "moisturiser", "cleanser", "toner", "sunscreen", "spf", "perfume", "fragrance", "attar", "itr", "cologne", "shampoo", "conditioner", "hair oil", "oil", "lipstick", "mascara", "foundation", "skincare", "skin", "face wash", "body wash", "soap", "gel", "balm", "bottle", "jar", "spray", "mist", "cosmetic", "nail", "deodorant"],
    poses: {
      offer: "one hand entering from the right edge of the frame, holding the bottle upright between thumb and fingers and presenting it toward the camera, elegant manicured hand",
      top: "a hand reaching down from the top edge of the frame, holding the bottle by its cap so it hangs in mid-air",
      held: "two hands cupping the bottle at chest height in front of a plain knit top, body cropped at the shoulders and waist",
      reveal: "a hand lifting the bottle out of its open gift box, the box partly in frame",
      seated: "an elegant model sitting on a stool holding the bottle at chest height, face cropped out at the top of the frame, the bottle in sharp focus",
      use: "close-up of a hand applying the product, a few drops or a soft mist visible, the bottle clearly in frame",
    },
  },
  {
    id: "apparel", label: "Clothing", noun: "garment",
    keys: ["shirt", "t-shirt", "tee", "hoodie", "sweatshirt", "jacket", "coat", "kurta", "kurti", "dress", "jeans", "trouser", "pants", "shorts", "skirt", "shalwar", "kameez", "suit", "blazer", "sweater", "cardigan", "polo", "cap", "hat", "beanie", "scarf", "shawl", "dupatta", "abaya", "hijab", "socks", "clothing", "apparel", "lawn"],
    poses: {
      offer: "a hand holding the garment on a wooden hanger, extended into the frame from the right edge",
      top: "the garment hanging from a hand at the top edge of the frame, falling naturally with soft folds",
      held: "two hands holding the garment up flat toward the camera, the person behind cropped out except the hands and forearms",
      reveal: "two hands unfolding the garment from tissue paper inside an open box",
      seated: "a model sitting on a simple chair wearing the garment in a relaxed pose, framed from the chin down so the garment is the focus",
      use: "close crop of a model wearing the garment mid-movement, showing the fabric texture and fit, face out of frame",
    },
  },
  {
    id: "bag", label: "Bags & wallets", noun: "bag",
    keys: ["bag", "handbag", "wallet", "purse", "backpack", "clutch", "tote", "satchel", "duffel", "briefcase", "pouch", "card holder", "luggage"],
    poses: {
      offer: "a hand holding the bag by its handle, extended into the frame from the right edge",
      top: "a hand at the top edge of the frame dangling the bag by its strap in mid-air",
      held: "a person in tailored trousers holding the bag at hip height, body cropped at the chest and knees",
      reveal: "two hands lifting the bag out of its dust bag and open box",
      seated: "a stylish model sitting on a chair with the bag on the lap, face cropped out, the bag in sharp focus",
      use: "close crop of the bag carried on a shoulder while walking, face out of frame",
    },
  },
  {
    id: "accessory", label: "Watches, jewelry & eyewear", noun: "piece",
    keys: ["watch", "ring", "necklace", "bracelet", "earring", "chain", "pendant", "jewel", "jewelry", "jewellery", "bangle", "anklet", "cufflink", "sunglass", "glasses", "eyewear", "belt", "tie"],
    poses: {
      offer: "an open palm entering from the right edge of the frame with the piece resting on it",
      top: "fingers at the top edge of the frame holding the piece so it hangs in mid-air",
      held: "two hands holding the piece close to the camera at chest height, plain dark sleeves",
      reveal: "fingers lifting the piece out of an open velvet jewelry box",
      seated: "a model sitting with one hand resting on the knee wearing the piece, framed tightly so it is the clear focus, face out of frame",
      use: "close-up of the piece being worn on the wrist, neck or face, crisp detail, minimal skin and clothing",
    },
  },
  {
    id: "gadget", label: "Gadgets & electronics", noun: "device",
    keys: ["phone", "earbud", "airpod", "headphone", "earphone", "speaker", "charger", "power bank", "powerbank", "smartwatch", "laptop", "tablet", "mouse", "keyboard", "camera", "cable", "case", "cover", "gadget", "console", "controller", "trimmer", "shaver", "dryer", "fan", "lamp", "bulb"],
    poses: {
      offer: "one hand entering from the right edge of the frame holding the device and presenting it toward the camera",
      top: "a hand at the top edge of the frame holding the device so it hangs in mid-air at an angle",
      held: "two hands holding the device at chest height as if about to use it, plain dark sleeves, body cropped",
      reveal: "two hands lifting the device out of its open retail box",
      seated: "a person sitting on a chair using the device, face out of frame, the device in sharp focus",
      use: "close-up of the device being used by a hand, crisp detail on the device",
    },
  },
  {
    id: "food", label: "Food & drinks", noun: "pack",
    keys: ["snack", "chips", "crisps", "chocolate", "coffee", "tea", "chai", "honey", "sauce", "ketchup", "biscuit", "cookie", "spice", "masala", "juice", "soda", "drink", "can", "cereal", "granola", "protein", "nuts", "dates", "pickle", "achar", "jam", "candy", "noodle", "rice", "flour", "milk", "water"],
    poses: {
      offer: "one hand entering from the right edge of the frame holding the pack and presenting it toward the camera",
      top: "a hand at the top edge of the frame holding the pack so it hangs in mid-air",
      held: "two hands holding the pack at chest height in front of a plain top, body cropped",
      reveal: "a hand pulling the pack out of a brown paper bag",
      seated: "a person sitting at a small table holding the pack, face out of frame, the pack in sharp focus",
      use: "close-up of the product being opened or poured, a little of the contents visible",
    },
  },
  {
    id: "generic", label: "Other product", noun: "product",
    keys: [],
    poses: {
      offer: "one hand entering from the right edge of the frame holding the product and presenting it toward the camera",
      top: "a hand at the top edge of the frame holding the product so it hangs in mid-air",
      held: "two hands holding the product at chest height, plain dark sleeves, body cropped",
      reveal: "two hands lifting the product out of its open box",
      seated: "a person sitting on a chair holding the product, face out of frame, the product in sharp focus",
      use: "close-up of the product being used by a hand",
    },
  },
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];

// Auto-detect from the product name and description. Name matches count double.
export function detectCategory(name = "", description = "") {
  const n = ` ${name.toLowerCase()} `, d = ` ${description.toLowerCase()} `;
  let best = { id: "generic", score: 0 };
  for (const c of CATEGORIES) {
    let s = 0;
    for (const k of c.keys) { const re = new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(e?s)?([^a-z]|$)`); if (re.test(n)) s += 2; if (re.test(d)) s += 1; }
    if (s > best.score) best = { id: c.id, score: s };
  }
  return best.id;
}

// ---- poses -----------------------------------------------------------------------------------
// model: a hand or cropped person is in the shot. AI poses use the product photo as a reference.
// "studio" poses are drawn in the browser with the real product cutout (no AI, label stays exact,
// no daily image limit).
export const POSES = [
  { id: "offer", model: true, ai: true, name: "Hand offer", hint: "A hand presents it from the side" },
  { id: "top", model: true, ai: true, name: "From above", hint: "Held from the top edge, hanging" },
  { id: "held", model: true, ai: true, name: "Held close", hint: "Held in front of a cropped outfit" },
  { id: "reveal", model: true, ai: true, name: "Box reveal", hint: "Lifted out of its box" },
  { id: "seated", model: true, ai: true, name: "Seated model", hint: "Model seated, product in focus" },
  { id: "use", model: true, ai: true, name: "In use", hint: "Worn or used, tight crop" },
  { id: "hero", model: false, ai: false, name: "Floating hero", hint: "Mid-air with a spotlight. Exact product" },
  { id: "block", model: false, ai: false, name: "Color block", hint: "On a block, hard shadow. Exact product" },
  { id: "lean", model: false, ai: false, name: "Long shadow", hint: "Tilted with a long flash shadow. Exact product" },
  { id: "detail", model: false, ai: true, name: "Detail macro", hint: "Close-up of material and finish" },
];
export const getPose = (id) => POSES.find((p) => p.id === id);

// ---- backdrops -------------------------------------------------------------------------------
export const BACKDROPS = [
  { id: "oxblood", name: "deep oxblood red", hex: "#6e1a22" },
  { id: "red", name: "rich crimson red", hex: "#a51f2d" },
  { id: "orange", name: "burnt orange", hex: "#b4521e" },
  { id: "charcoal", name: "dark charcoal", hex: "#232325" },
  { id: "grey", name: "cool pale grey", hex: "#c8d0d6" },
  { id: "beige", name: "warm sand beige", hex: "#d8c4a6" },
  { id: "chocolate", name: "dark chocolate brown", hex: "#3e2a22" },
  { id: "sage", name: "muted sage green", hex: "#94a38e" },
  { id: "forest", name: "deep forest green", hex: "#24402f" },
  { id: "cobalt", name: "cobalt blue", hex: "#2442a0" },
  { id: "butter", name: "soft butter yellow", hex: "#e8cf74" },
  { id: "blush", name: "dusty blush pink", hex: "#e0b2b6" },
];
export const getBackdrop = (id) => BACKDROPS.find((b) => b.id === id);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex) => { const [r, g, b] = rgb(hex).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// Backdrops ranked for a product: enough contrast that the product pops, preferring rich colors
// like the campaign references. Returns ids, best first.
export function rankBackdrops(productHexes) {
  const prod = productHexes.map(rgb);
  const scored = BACKDROPS.map((b, order) => {
    const c = rgb(b.hex);
    const dist = Math.min(...prod.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
    const [r, g, bb] = c; const mx = Math.max(r, g, bb), mn = Math.min(r, g, bb); const sat = mx ? (mx - mn) / mx : 0;
    const campaign = { oxblood: 14, red: 12, orange: 10, charcoal: 8, cobalt: 4, beige: 4 }[b.id] || 0;   // the classic studio-ad colors
    const score = Math.min(dist, 200) + sat * 30 + campaign - order * 0.5;
    return { id: b.id, score, dist };
  });
  return scored.filter((s) => s.dist > 70).sort((a, b) => b.score - a.score).map((s) => s.id).concat(scored.filter((s) => s.dist <= 70).map((s) => s.id));
}

// ---- prompts ---------------------------------------------------------------------------------
export function studioPrompt(poseId, categoryId, backdropId, product) {
  const cat = getCategory(categoryId), bd = getBackdrop(backdropId) || BACKDROPS[0];
  const pose = poseId === "detail"
    ? `extreme close-up macro shot of the ${cat.noun}, showing its material texture, stitching and finish, part of the ${cat.noun} filling the frame at an angle`
    : cat.poses[poseId] || cat.poses.offer;
  const person = getPose(poseId)?.model;
  return [
    `Premium studio product advertisement photograph. ${pose}.`,
    `The ${cat.noun} is exactly the product in the reference image: identical shape, colors, materials, details, logo and proportions${product ? `, product name "${product}"` : ""}.`,
    `Background: a seamless ${bd.name} paper backdrop filling the entire background, smooth and clean, no props.`,
    "Lighting: one hard studio flash from the upper left casting a crisp defined shadow, subtle rim light, rich contrast, true-to-life colors.",
    person ? "Only hands or a cropped body appear, realistic natural skin, anatomically correct hands with five fingers." : "",
    "Shot on a medium format camera with an 85mm lens, sharp focus on the product, minimal editorial composition with the product as the clear hero and clean empty space in the top quarter of the frame.",
    "No text, no watermark, no extra products.",
  ].filter(Boolean).join(" ");
}

// ---- headlines -------------------------------------------------------------------------------
export const HEADLINES = {
  en: ["Back in stock", "Made to be noticed", "Your new everyday", "Built for the city", "Quietly iconic", "Step into it"],
  ur: ["واپس آ گیا", "نظر میں آنے کے لیے", "آپ کا نیا انداز", "ہر دن کے لیے", "سادہ مگر خاص"],
  hi: ["फिर से आ गया", "नज़र में आने के लिए", "आपका नया अंदाज़", "हर दिन के लिए", "सादा पर ख़ास"],
};
