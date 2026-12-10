// AI product photoshoot: product categories, original style library, the automatic creative
// director and the prompt builder. Everything here is plain data + pure functions so it runs the
// same on the server and in the browser, and can be unit tested.
import { rankBackdrops, getBackdrop, BACKDROPS } from "./studio.js";

export const ASPECTS = {
  "1:1": { size: [1024, 1024], label: "1:1 Catalogue" },
  "4:5": { size: [1024, 1280], label: "4:5 Instagram" },
  "9:16": { size: [864, 1536], label: "9:16 Stories / Reels" },
  "16:9": { size: [1536, 864], label: "16:9 Banners" },
  "3:2": { size: [1344, 896], label: "3:2 Photography" },
};

// ---- product categories ------------------------------------------------------------------------
// usage decides how a person interacts with it. lifestyle = environments that fit the category.
// poses = model shots that make sense for it.
// every category gets a magazine-cover pose first: the browser turns it into editorial cover ads
const COVER_POSE = ["cover", "Magazine cover", "editorial magazine-cover portrait, head and shoulders, head turned three-quarter with the chin slightly down, eyes to the camera with a soft natural expression, holding the product up beside the cheek"];
const COVER_BY = {
  worn_wrist: "beauty editorial magazine-cover portrait, tight head-and-shoulders crop, wearing the watch on the wrist with that hand raised so the wrist rests right beside the cheek, back of the hand toward the camera so the watch dial faces the lens, the watch close to the camera, large (at least a fifth of the image width), sharp and clearly visible",
  worn_face: "beauty editorial magazine-cover portrait, head and shoulders, wearing the eyewear, one hand lightly touching the frame, looking into the camera",
  worn_feet: "fashion editorial magazine-cover photo, sitting on a low stool with one leg stretched toward the camera, wearing the shoes, both shoes large and fully visible in the lower half",
  carried: "fashion editorial magazine-cover portrait, waist up, carrying the bag in front of the body at chest height with both hands, the whole bag clearly visible",
  jewelry: "beauty editorial magazine-cover portrait, head and shoulders, wearing the jewelry piece, one hand resting near the jawline or collarbone so the piece is large and clearly visible",
  apparel: "fashion editorial magazine-cover portrait, three-quarter body, wearing the garment, confident relaxed pose, the whole garment clearly visible",
};
const coverPose = (id, usage) => ["cover", "Magazine cover", COVER_BY[id] || COVER_BY[usage] || COVER_POSE[2]];
const C = (id, label, noun, usage, keys, lifestyle, poses, ugc) => ({ id, label, noun, usage, keys, lifestyle, poses: [coverPose(id, usage), ...poses], ugc });
export const CATEGORIES = [
  C("perfume", "Perfume & fragrance", "perfume bottle", "held",
    ["perfume", "fragrance", "attar", "itr", "cologne", "eau de", "parfum", "body mist", "oud"],
    [["dresser", "Dressing table", "on a luxury dressing table with a marble top, a gold-framed mirror and soft evening light"],
     ["marble", "Marble & florals", "on a polished marble slab with a few fresh white flowers and soft morning light"],
     ["interior", "Premium interior", "on a console table in a premium modern interior with warm lamps and deep shadows"],
     ["water", "Water ripple", "standing in shallow still water with gentle ripples and caustic light"]],
    [["wrist", "Spray on wrist", "spraying the perfume onto the inside of the wrist, a fine mist visible"],
     ["hold_face", "Held near face", "holding the bottle near the collarbone, face partly out of frame, elegant"],
     ["evening", "Evening look", "in elegant evening wear holding the bottle, softly lit"]],
    ["in_hand", "vanity", "influencer", "unboxing", "mirror_selfie", "social_ad"]),
  C("skincare", "Skincare", "skincare product", "applied",
    ["serum", "cream", "lotion", "moisturizer", "moisturiser", "cleanser", "toner", "sunscreen", "spf", "face wash", "skincare", "skin", "mask", "balm", "essence", "retinol", "niacinamide", "vitamin c"],
    [["bathroom", "Bright bathroom", "on a clean bathroom shelf with white tiles, a folded towel and soft daylight"],
     ["vanity", "Vanity setup", "on a minimal vanity with a round mirror, a small plant and morning light"],
     ["spa", "Luxury spa", "in a calm luxury spa setting with stone, eucalyptus and warm diffused light"],
     ["clean", "Clean beauty", "on pale stone with water droplets and fresh green leaves, airy and fresh"]],
    [["apply", "Applying", "applying a small amount of the product to the cheek, eyes softly closed, fresh skin"],
     ["hold", "Holding", "holding the product beside the face with a soft smile, natural skin texture"],
     ["routine", "Routine", "in a bathroom mirror during a morning skincare routine, holding the product"]],
    ["vanity", "in_hand", "everyday", "influencer", "mirror_selfie", "unboxing", "natural_indoor"]),
  C("makeup", "Makeup", "makeup product", "applied",
    ["lipstick", "mascara", "foundation", "concealer", "blush", "eyeliner", "eyeshadow", "palette", "lip gloss", "highlighter", "makeup", "nail polish"],
    [["vanity", "Vanity", "on a glam vanity with a lit mirror and soft pink tones"],
     ["silk", "Silk & mirror", "on draped silk next to a small round mirror, soft light"],
     ["flatlay", "Beauty flat lay", "in an overhead beauty flat lay with brushes and swatches"]],
    [["apply", "Applying", "applying the product in a mirror, close crop on the face area being made up"],
     ["hold", "Holding", "holding the product beside the face, polished makeup look"]],
    ["vanity", "in_hand", "influencer", "mirror_selfie", "unboxing", "social_ad"]),
  C("haircare", "Haircare", "haircare product", "applied",
    ["shampoo", "conditioner", "hair oil", "hair mask", "hair serum", "hair spray", "hair gel", "hair"],
    [["shower", "Shower shelf", "on a shower shelf with stone tiles and water droplets"],
     ["bathroom", "Bathroom", "on a bright bathroom counter with towels and plants"]],
    [["hair", "Hair moment", "running fingers through glossy hair while holding the product"]],
    ["vanity", "in_hand", "everyday", "influencer", "mirror_selfie"]),
  C("footwear", "Shoes", "shoe", "worn_feet",
    ["shoe", "sneaker", "boot", "loafer", "heel", "sandal", "slipper", "trainer", "footwear", "oxford", "derby", "moccasin", "khussa", "chappal", "juta", "kolhapuri", "peshawari"],
    [["street", "City street", "on a sunlit city sidewalk with concrete texture and soft street shadows"],
     ["studio", "Fashion studio", "on a fashion studio set with a concrete plinth and directional light"],
     ["court", "Court & sport", "on an outdoor court surface with painted lines in late-afternoon light"],
     ["urban", "Urban steps", "on urban stone steps with a shallow depth of field"]],
    [["walk", "Walking", "walking mid-step wearing the shoes, framed from the knees down, cuffed trousers"],
     ["sit", "Seated", "sitting on a low wall wearing the shoes, legs crossed, framed from the waist down"],
     ["lace", "Lacing up", "crouching and tying the laces, close crop on hands and shoes"]],
    ["in_hand", "unboxing", "mirror_selfie", "everyday", "social_ad", "premium_casual"]),
  C("apparel", "Clothing", "garment", "worn_body",
    ["shirt", "t-shirt", "tee", "hoodie", "sweatshirt", "jacket", "coat", "kurta", "kurti", "dress", "jeans", "trouser", "pants", "shorts", "skirt", "shalwar", "kameez", "suit", "blazer", "sweater", "cardigan", "polo", "cap", "hat", "beanie", "scarf", "shawl", "dupatta", "abaya", "hijab", "clothing", "apparel", "lawn"],
    [["editorial", "Outdoor editorial", "outdoors in soft golden-hour light with an architectural background"],
     ["studio", "Fashion studio", "in a clean fashion studio with a seamless backdrop and soft key light"],
     ["street", "Street style", "on a lively city street, candid street-style moment"],
     ["home", "At home", "in a bright minimal apartment with natural window light"]],
    [["stand", "Standing pose", "standing in a confident relaxed pose wearing the garment, full outfit visible"],
     ["walk", "Walking", "walking toward the camera wearing the garment, natural movement in the fabric"],
     ["detail", "Fit detail", "close crop showing the fit, fabric and details of the garment being worn"]],
    ["mirror_selfie", "everyday", "influencer", "unboxing", "premium_casual", "social_ad"]),
  C("bag", "Bags & wallets", "bag", "carried",
    ["bag", "handbag", "wallet", "purse", "backpack", "clutch", "tote", "satchel", "duffel", "briefcase", "pouch", "card holder", "luggage"],
    [["cafe", "Cafe table", "on a marble cafe table with a coffee cup and soft daylight"],
     ["street", "City walk", "on a city street in warm afternoon light"],
     ["interior", "Premium interior", "on a velvet armchair in a premium interior"]],
    [["shoulder", "On shoulder", "carrying the bag on the shoulder while walking, face partly out of frame"],
     ["hand", "In hand", "holding the bag by its handle at hip height, stylish outfit"]],
    ["in_hand", "mirror_selfie", "unboxing", "everyday", "premium_casual", "social_ad"]),
  C("watch", "Watches", "watch", "worn_wrist",
    ["watch", "smartwatch", "chronograph", "timepiece"],
    [["desk", "Luxury desk", "on a dark walnut desk with a leather notebook and a fountain pen, warm lamp light"],
     ["stone", "Stone & shadow", "on dark slate stone with dramatic side light"],
     ["travel", "Travel", "next to a passport and a leather wallet on linen, soft daylight"]],
    [["wrist", "On the wrist", "wearing the watch on the wrist, hand resting on a desk, crisp detail on the dial"],
     ["cuff", "Shirt cuff", "adjusting a shirt cuff with the watch clearly visible on the wrist"]],
    ["in_hand", "unboxing", "desk", "everyday", "premium_casual", "social_ad"]),
  C("jewelry", "Jewelry", "jewelry piece", "worn_body",
    ["ring", "necklace", "bracelet", "earring", "chain", "pendant", "jewel", "jewelry", "jewellery", "bangle", "anklet"],
    [["velvet", "Velvet", "on dark velvet with soft sparkling highlights"],
     ["vanity", "Vanity dish", "in a small ceramic dish on a vanity with soft morning light"]],
    [["wear", "Worn", "wearing the piece, close crop on the neck, ear, wrist or hand where it is worn"]],
    ["in_hand", "unboxing", "mirror_selfie", "premium_casual", "social_ad"]),
  C("eyewear", "Eyewear", "eyewear", "worn_face",
    ["sunglass", "glasses", "eyewear", "spectacles"],
    [["beach", "Sunny outdoors", "on a sunny outdoor ledge with hard sunlight and blue sky reflections"],
     ["desk", "Desk", "on a desk next to a book and coffee in soft daylight"]],
    [["wear", "Wearing", "wearing the eyewear, head-and-shoulders portrait, outdoor light"]],
    ["in_hand", "mirror_selfie", "everyday", "premium_casual", "social_ad"]),
  C("electronics", "Electronics & gadgets", "device", "used",
    ["phone", "earbud", "airpod", "headphone", "earphone", "speaker", "charger", "power bank", "powerbank", "laptop", "tablet", "mouse", "keyboard", "camera", "cable", "case", "gadget", "console", "controller", "trimmer", "shaver", "dryer", "monitor", "router"],
    [["desk", "Modern desk", "on a modern minimal desk with a laptop, a plant and soft daylight"],
     ["workspace", "Workspace", "in a clean tech workspace with a monitor glow and cool tones"],
     ["dark", "Dark tech", "on a dark matte surface with subtle blue rim light"]],
    [["use", "In use", "using the device naturally, close crop on hands and the device"],
     ["listen", "Everyday use", "using the device in an everyday moment, relaxed, face partly out of frame"]],
    ["in_hand", "unboxing", "desk", "everyday", "influencer", "social_ad"]),
  C("food", "Food & packaging", "food package", "eaten",
    ["snack", "chips", "crisps", "chocolate", "biscuit", "cookie", "spice", "masala", "cereal", "granola", "protein", "nuts", "dates", "pickle", "achar", "jam", "candy", "noodle", "rice", "flour", "honey", "sauce", "ketchup", "food"],
    [["kitchen", "Kitchen counter", "on a warm kitchen counter with fresh ingredients around it"],
     ["table", "Dining table", "on a styled dining table with a plate of the food served next to it"],
     ["picnic", "Picnic", "on a picnic blanket outdoors in soft sunlight"]],
    [["eat", "Enjoying", "enjoying the food from the pack, natural smile, face partly out of frame"],
     ["pour", "Serving", "pouring or serving the food from the pack into a bowl"]],
    ["in_hand", "unboxing", "everyday", "natural_indoor", "social_ad"]),
  C("beverage", "Drinks", "drink", "eaten",
    ["coffee", "tea", "chai", "juice", "soda", "drink", "can", "water", "milk", "energy drink", "kombucha"],
    [["cafe", "Cafe", "on a cafe counter with soft morning light"],
     ["ice", "Ice & splash", "surrounded by ice cubes with fresh condensation droplets"],
     ["outdoor", "Outdoors", "outdoors in bright sunlight on a wooden table"]],
    [["sip", "Sipping", "holding the drink and taking a sip, face partly out of frame"]],
    ["in_hand", "everyday", "desk", "natural_indoor", "social_ad"]),
  C("home_decor", "Home decor", "decor piece", "placed",
    ["vase", "candle", "lamp", "cushion", "pillow", "frame", "rug", "planter", "pot", "clock", "mirror", "decor", "sculpture", "diffuser", "bedsheet", "throw"],
    [["living", "Living room", "in a modern living room on a side table, warm natural light"],
     ["bedroom", "Bedroom", "in a calm bedroom on a nightstand with linen bedding"],
     ["shelf", "Styled shelf", "on a styled open shelf with books and ceramics"]],
    [["place", "Placing it", "hands placing the piece on a table, close crop on hands and the piece"]],
    ["in_hand", "unboxing", "natural_indoor", "everyday", "social_ad"]),
  C("other", "Other product", "product", "held", [],
    [["desk", "Desk", "on a clean desk in soft daylight"], ["home", "At home", "in a bright modern home on a wooden table"], ["outdoor", "Outdoors", "outdoors in soft natural light"]],
    [["hold", "Holding", "holding the product toward the camera, face partly out of frame"]],
    ["in_hand", "unboxing", "everyday", "social_ad"]),
];
export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];

export function detectCategory(name = "", description = "") {
  const n = ` ${name.toLowerCase()} `, d = ` ${description.toLowerCase()} `;
  let best = { id: "other", score: 0 };
  for (const c of CATEGORIES) {
    let s = 0;
    for (const k of c.keys) {
      const re = new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(e?s)?([^a-z]|$)`);
      if (re.test(n)) s += 2 + k.length / 20; if (re.test(d)) s += 1;
    }
    if (s > best.score) best = { id: c.id, score: s };
  }
  return best.id;
}

// ---- style library -----------------------------------------------------------------------------
// Original styles built from broad commercial-photography conventions, not copied from any image.
export const STUDIO = [
  { id: "white", name: "Premium white", hint: "Seamless white, soft contact shadow", scene: "on a seamless pure white studio sweep with a soft natural contact shadow, high-key lighting" },
  { id: "dark", name: "Luxury dark", hint: "Black set, rim light, reflection", scene: "on a glossy black surface against a deep black background, thin rim lights tracing the edges, a subtle reflection below" },
  { id: "minimal", name: "Minimal", hint: "Warm grey, one soft shadow", scene: "on a warm light-grey seamless backdrop, minimal and calm, one soft directional shadow" },
  { id: "soft", name: "Soft shadow", hint: "Pastel, window-blind shadows", scene: "on a soft pastel backdrop with gentle window-blind light patterns falling across the set" },
  { id: "spotlight", name: "Dramatic spotlight", hint: "Dark set, single spotlight", scene: "in a dark studio lit by a single dramatic spotlight from above, falloff into shadow" },
  { id: "catalog", name: "Catalogue", hint: "E-commerce white, centred", scene: "centred on pure white for an e-commerce catalogue, evenly lit, crisp edges" },
  { id: "campaign", name: "Brand campaign", hint: "Bold colour, hard flash", scene: "on a bold seamless coloured paper backdrop with a hard studio flash and a crisp shadow" },
];

export const ANGLES = [
  { id: "front", name: "Front view", camera: "straight-on front view at product height, centred", known: true },
  { id: "three_quarter", name: "Three-quarter", camera: "three-quarter front view, rotated about 35 degrees, slightly above product height" },
  { id: "side", name: "Side view", camera: "exact side profile view at product height" },
  { id: "back", name: "Back view", camera: "view from directly behind the product at product height" },
  { id: "top", name: "Top view", camera: "top-down view looking straight down at the product" },
  { id: "detail", name: "Close-up detail", camera: "close-up of the most distinctive detail of the product, shallow depth of field", known: true },
  { id: "macro", name: "Macro texture", camera: "extreme macro of the material texture and finish, very shallow depth of field", known: true },
  { id: "packaging", name: "Packaging shot", camera: "the product next to its retail packaging box, three-quarter view" },
  { id: "hero", name: "Hero shot", camera: "low hero angle, the product towering and powerful, dramatic perspective", known: true },
  { id: "creative", name: "Creative ad", camera: "creative advertising composition with a dynamic diagonal layout and a graphic shadow", known: true },
];

export const UGC = [
  { id: "in_hand", name: "Product in hand", scene: "first-person point of view of one hand holding the product up toward the viewer, cosy home background softly blurred, no phone or screen anywhere in the frame" },
  { id: "mirror_selfie", name: "Mirror selfie", scene: "a fictional adult taking a mirror selfie with a phone that hides most of the face, with the product clearly visible, bedroom mirror, natural light" },
  { id: "unboxing", name: "Unboxing", scene: "top-down phone shot of hands opening a shipping box with tissue paper, revealing the product" },
  { id: "everyday", name: "Everyday use", scene: "the product being used in an ordinary everyday moment at home" },
  { id: "influencer", name: "Creator presenting", scene: "a fictional creator presenting the product to the camera at arm's length, bedroom backdrop, ring-light catchlights" },
  { id: "flatlay", name: "Phone flat lay", scene: "phone-shot flat lay on linen bedding with a few everyday items around the product" },
  { id: "natural_indoor", name: "Natural indoor", scene: "the product on a windowsill or wooden table in soft natural window light" },
  { id: "vanity", name: "Vanity routine", scene: "a bathroom vanity routine scene in morning light, the product among a few toiletries" },
  { id: "desk", name: "Desk setup", scene: "a tidy desk setup with a laptop, a coffee mug and a small plant, the product in front" },
  { id: "premium_casual", name: "Premium casual", scene: "a relaxed premium lifestyle moment in soft daylight, effortless and stylish" },
  { id: "social_ad", name: "Social ad", scene: "a bold social-media ad composition with the product large in frame and clean empty space at the top for a headline" },
];

// Casting: who appears in the people shots. All models are fictional.
export const CAST = [
  { id: "none", label: "No model", hint: "Product only" },
  { id: "hands", label: "Hands only", hint: "Just hands holding or using it" },
  { id: "woman", label: "Woman", hint: "Adult woman", ages: [["25-35", "25 to 35"], ["35-50", "35 to 50"], ["50+", "50+"]] },
  { id: "man", label: "Man", hint: "Adult man", ages: [["25-35", "25 to 35"], ["35-50", "35 to 50"], ["50+", "50+"]] },
  { id: "girl", label: "Girl", hint: "Young woman, 18 to 24", ages: [["18-24", "18 to 24"]] },
  { id: "boy", label: "Boy", hint: "Young man, 18 to 24", ages: [["18-24", "18 to 24"]] },
  { id: "kid", label: "Kid", hint: "Child, 6 to 10, family-friendly", ages: [["6-10", "6 to 10"]] },
  { id: "couple", label: "Couple", hint: "Two adults together", ages: [["25-35", "25 to 35"], ["35-50", "35 to 50"]] },
];
export const KID_BLOCKED = ["perfume", "makeup", "jewelry"];   // adult products: no child models
export const ETHNICITY = [["any", "Any"], ["south_asian", "South Asian"], ["east_asian", "East Asian"], ["black", "Black"], ["white", "White"], ["middle_eastern", "Middle Eastern"], ["latino", "Latino"]];
const ETH_TEXT = { south_asian: "South Asian", east_asian: "East Asian", black: "Black", white: "white", middle_eastern: "Middle Eastern", latino: "Latino" };

export const MODEL_OPTIONS = {
  gender: [["female", "Female"], ["male", "Male"], ["any", "Any"]],
  age: [["18-25", "18 to 25"], ["25-35", "25 to 35"], ["35-50", "35 to 50"], ["50+", "50+"]],
  look: [["minimal", "Minimal"], ["luxury", "Luxury"], ["street", "Streetwear"], ["casual", "Casual"], ["sporty", "Sporty"], ["desi", "South Asian traditional"], ["modest", "Modest fashion"]],
  light: [["daylight", "Soft daylight"], ["golden", "Golden hour"], ["studio", "Studio"], ["moody", "Moody evening"]],
};
const LOOK_TEXT = { minimal: "a minimal neutral outfit", luxury: "elegant luxury styling", street: "streetwear", casual: "a casual everyday outfit", sporty: "a sporty athleisure outfit", desi: "an elegant South Asian traditional outfit", modest: "a modest fashion outfit with a headscarf" };
const LIGHT_TEXT = { daylight: "soft natural daylight", golden: "warm golden-hour sunlight", studio: "clean studio lighting", moody: "moody warm evening light" };

// "One set" mode: the same location and model, only the camera moves.
export const CAMERA_ANGLES = [
  ["wide", "Wide shot", "wide establishing shot showing the whole scene with the product clearly visible"],
  ["medium", "Medium shot", "medium shot, framed from the waist up, the product at the centre of attention"],
  ["close", "Close-up", "close-up on the product in the scene, shallow depth of field, background softly blurred"],
  ["three_q", "Three-quarter", "three-quarter angle from the front-left"],
  ["low", "Low angle", "low-angle shot looking up, the product prominent in the foreground"],
  ["side", "Side profile", "side profile view from the right"],
  ["high", "High angle", "high-angle shot looking down at the scene"],
  ["ots", "Over the shoulder", "over-the-shoulder view toward the product"],
  ["detail", "Product detail", "macro detail of the product within the scene"],
  ["back", "From behind", "view from slightly behind, the product still clearly visible"],
];

// Casting photo used as the model reference for every people shot, so the face and body stay the same.
// worn products need the whole body in frame; everything else reads better (and keeps the product big) from the waist up
export const FULL_BODY = ["apparel", "footwear", "bag"];
export function castPrompt(o, category) {
  const line = modelLine(o);
  const full = FULL_BODY.includes(category);
  return `${full ? "Full-length" : "Waist-up"} casting photograph of ${line}. ${full ? "Standing naturally, arms by the sides" : "Facing the camera, shoulders relaxed, both hands visible at chest height"}, relaxed natural expression, plain light grey studio background, even soft light, sharp detail on the face, eyes, hair and skin. Photorealistic, no product, no props, no text. ${o.cast === "kid" ? KID : PERSON}`;
}
// framing that keeps the product large and readable when a person is in the shot
export function heroFraming(category) {
  if (category === "watch") return "Framing: medium close-up on the wrist and face, the watch worn on the wrist, dial facing the camera, large in frame (about a fifth of the image width), sharp, every detail of the dial, case and strap visible.";
  if (category === "jewelry") return "Framing: close-up, the jewelry worn, large in frame, sharp and clearly visible, nothing covering it.";
  if (category === "eyewear") return "Framing: head and shoulders, the eyewear worn and facing the camera, sharp, the whole frame visible.";
  return FULL_BODY.includes(category)
    ? "Framing: full-length or three-quarter so the worn product is completely visible, sharp and correctly fitted."
    : "Framing: medium close-up, the product held near the face or chest, large in frame (about a quarter to a third of the image), front of the product and its label facing the camera straight on, sharp and readable, held with a natural, relaxed grip: fingers wrap around the sides and back, never covering the label.";
}

// ---- product profile -------------------------------------------------------------------------
export const PROFILE_CATEGORIES = CATEGORIES.map((c) => c.id);

export function fallbackProfile(name, description) {
  const cat = getCategory(detectCategory(name, description));
  return { category: cat.id, product_type: name || cat.noun, visible_text: [], colors: [], materials: [], finish: "", shape: "", features: [],
    packaging: "", audience: "", price_tier: "mid", usage: cat.usage, visible_side: "front", environments: [], mood: "", lighting: "", source: "keywords" };
}

export function normalizeProfile(p, name, description) {
  const base = fallbackProfile(name, description);
  if (!p || typeof p !== "object") return base;
  const arr = (x, n = 8) => (Array.isArray(x) ? x.filter((v) => typeof v === "string" || (v && typeof v === "object")).slice(0, n) : []);
  const str = (x, n = 160) => (typeof x === "string" ? x.trim().slice(0, n) : "");
  const colors = arr(p.colors, 5).map((c) => (typeof c === "string" ? { name: c, hex: "" } : { name: str(c.name, 30), hex: /^#[0-9a-f]{6}$/i.test(c.hex || "") ? c.hex : "" }));
  return {
    category: PROFILE_CATEGORIES.includes(p.category) ? p.category : base.category,
    product_type: str(p.product_type, 80) || base.product_type,
    visible_text: arr(p.visible_text, 8).map((t) => str(String(t), 60)).filter(Boolean),
    colors, materials: arr(p.materials, 5).map((t) => str(String(t), 30)), finish: str(p.finish, 40), shape: str(p.shape, 120),
    features: arr(p.features, 6).map((t) => str(String(t), 80)), packaging: str(p.packaging, 120), audience: str(p.audience, 120),
    price_tier: ["budget", "mid", "premium", "luxury"].includes(p.price_tier) ? p.price_tier : "mid",
    usage: str(p.usage, 80) || base.usage, visible_side: str(p.visible_side, 30) || "front",
    environments: arr(p.environments, 5).map((t) => str(String(t), 140)).filter(Boolean),
    mood: str(p.mood, 80), lighting: str(p.lighting, 100), source: p.source || "ai",
    product_box: Array.isArray(p.product_box) && p.product_box.length === 4 && p.product_box.every((v) => typeof v === "number" && v >= 0 && v <= 1000) && p.product_box[2] > p.product_box[0] && p.product_box[3] > p.product_box[1]
      ? [p.product_box[1] / 1000, p.product_box[0] / 1000, p.product_box[3] / 1000, p.product_box[2] / 1000] : null,
    ad_copy: p.ad_copy && typeof p.ad_copy === "object" ? {
      masthead: str(p.ad_copy.masthead, 24), title: str(p.ad_copy.title, 40), subtitle: str(p.ad_copy.subtitle, 50), tagline: str(p.ad_copy.tagline, 40), badge: str(p.ad_copy.badge, 14),
      benefits: arr(p.ad_copy.benefits, 4).map((t) => str(String(t), 14)).filter(Boolean), kicker: arr(p.ad_copy.kicker, 2).map((t) => str(String(t), 24)).filter(Boolean),
    } : null,
  };
}

export function analysisPrompt(name, description, extraCount) {
  return [
    "You are a senior commercial product photographer and creative director. Study the product photo" + (extraCount ? ` (image 1) and ${extraCount} more photo(s) of the same product from other sides` : "") + ".",
    name ? `The seller calls it "${name}".` : "", description ? `Seller notes: ${description}` : "",
    "Describe ONLY what you can see. Copy every visible word of printed text exactly, including capitalisation. Never guess text you cannot read.",
    `Return JSON: {"category": one of ${JSON.stringify(PROFILE_CATEGORIES)}, "product_type": short specific type, "visible_text": [exact strings],`,
    '"colors": [{"name","hex"}], "materials": [], "finish": "matte|glossy|metallic|satin|textured…", "shape": short, "features": [visible features],',
    '"packaging": what packaging is visible or "none visible", "audience": likely buyers, "price_tier": "budget|mid|premium|luxury",',
    '"usage": how it is used (worn on feet, held, applied to skin, placed on a table…), "visible_side": which side the photo shows,',
    '"product_box": [ymin, xmin, ymax, xmax] tight box (0-1000) around ONLY the product itself in image 1, leaving out dishes, trays, stands, brushes, flowers, props, hands and the background,',
    '"environments": [3 to 5 specific photo-shoot settings that suit THIS product], "mood": short, "lighting": the lighting that would make it look premium,',
    '"ad_copy": {"masthead": the brand name as printed, "title": product name in 1 to 3 words, "subtitle": short descriptor like "Hydrating moisturizer", "benefits": [4 one-word benefits], "tagline": catchy 3 to 5 word line, "kicker": [two short lines like "Skincare that", "works harder"], "badge": 1 to 2 words like "SPF 30" or "New"}}',
  ].filter(Boolean).join(" ");
}

export function validateProfile(d) {
  if (!d || typeof d !== "object") throw new Error("not an object");
  if (!PROFILE_CATEGORIES.includes(d.category)) throw new Error("bad category");
  if (typeof d.product_type !== "string" || !d.product_type) throw new Error("no product_type");
}

// ---- creative director ---------------------------------------------------------------------
// Category playbooks: the studio looks that flatter it and which kind of shot leads the shoot.
const PLAYBOOK = {
  perfume: { studio: ["dark", "spotlight", "campaign", "soft"], lead: ["studio", "lifestyle", "model", "ugc", "angle"] },
  skincare: { studio: ["minimal", "soft", "white", "campaign"], lead: ["ugc", "lifestyle", "studio", "model", "angle"] },
  makeup: { studio: ["soft", "campaign", "white", "minimal"], lead: ["model", "ugc", "studio", "lifestyle", "angle"] },
  haircare: { studio: ["minimal", "soft", "campaign", "white"], lead: ["ugc", "lifestyle", "studio", "model", "angle"] },
  footwear: { studio: ["campaign", "white", "dark", "minimal"], lead: ["model", "studio", "lifestyle", "angle", "ugc"] },
  apparel: { studio: ["minimal", "campaign", "catalog", "soft"], lead: ["model", "lifestyle", "ugc", "studio", "angle"] },
  bag: { studio: ["campaign", "minimal", "dark", "white"], lead: ["model", "studio", "lifestyle", "ugc", "angle"] },
  watch: { studio: ["dark", "spotlight", "white", "minimal"], lead: ["studio", "model", "angle", "lifestyle", "ugc"] },
  jewelry: { studio: ["dark", "spotlight", "soft", "white"], lead: ["studio", "model", "lifestyle", "ugc", "angle"] },
  eyewear: { studio: ["campaign", "white", "dark", "minimal"], lead: ["model", "studio", "lifestyle", "ugc", "angle"] },
  electronics: { studio: ["dark", "white", "minimal", "campaign"], lead: ["studio", "angle", "lifestyle", "ugc", "model"] },
  food: { studio: ["soft", "campaign", "white", "minimal"], lead: ["lifestyle", "studio", "ugc", "model", "angle"] },
  beverage: { studio: ["campaign", "dark", "soft", "white"], lead: ["lifestyle", "studio", "ugc", "model", "angle"] },
  home_decor: { studio: ["minimal", "soft", "white", "dark"], lead: ["lifestyle", "studio", "angle", "ugc", "model"] },
  other: { studio: ["white", "minimal", "campaign", "dark"], lead: ["studio", "lifestyle", "angle", "ugc", "model"] },
};

// Picks styles per product: which studio looks flatter its colours, whether a model makes sense,
// which environments and UGC formats fit. Returns ids from the library so prompts stay controlled.
export function direct(profile, productHexes = []) {
  const cat = getCategory(profile.category);
  const hexes = [...profile.colors.map((c) => c.hex).filter(Boolean), ...productHexes];
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const light = hexes.length ? lum(hexes[0]) > 0.6 : false;
  const lux = ["premium", "luxury"].includes(profile.price_tier);
  const book = PLAYBOOK[cat.id] || PLAYBOOK.other;
  let studio = [...book.studio];
  if (lux && !studio.slice(0, 2).includes("dark")) studio = ["dark", ...studio.filter((x) => x !== "dark")];
  if (profile.price_tier === "budget") studio = ["catalog", ...studio.filter((x) => x !== "catalog")];
  if (light) studio = studio.filter((x) => x !== "white" && x !== "catalog").concat(["catalog"]);   // white-on-white loses the product
  studio = studio.filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
  const backdrops = rankBackdrops(hexes.length ? hexes.slice(0, 2) : ["#888888"]).slice(0, 4);
  const modelFit = !["home_decor", "other"].includes(cat.id);
  const angles = ["front", "three_quarter", "detail", "hero", "creative"];
  if (["footwear", "electronics", "watch", "bag"].includes(cat.id)) angles.splice(2, 0, "side");
  if (["food", "skincare", "perfume", "makeup", "haircare"].includes(cat.id)) angles.splice(2, 0, "packaging");
  const order = book.lead;
  const reasons = [
    `${cat.label}: ${cat.usage.replace("_", " ")} products ${modelFit ? "look best with a person interacting with them" : "work best styled on their own"}.`,
    `Leads with ${order[0] === "angle" ? "angle" : order[0]} shots, then ${order.slice(1, 3).join(" and ")}. Studio looks: ${studio.map((x) => STUDIO.find((y) => y.id === x).name).join(", ")}${light ? " (no white set: a light product would disappear)" : ""}${lux ? ", premium positioning" : ""}.`,
    `Campaign colours ${backdrops.map((b) => getBackdrop(b).name).slice(0, 2).join(" and ")} contrast with the product colours.`,
  ];
  return {
    order, studio, backdrops, angles,
    lifestyle: [...profile.environments.slice(0, 2).map((_, i) => `ai${i}`), ...cat.lifestyle.map((l) => l[0])].slice(0, 4),
    model: modelFit ? cat.poses.map((p) => p[0]).slice(0, 3) : [],
    ugc: cat.ugc.slice(0, 4),
    modelOpts: { cast: !modelFit ? "none" : ["makeup", "skincare", "perfume"].includes(cat.id) ? "woman" : ["electronics", "food", "beverage"].includes(cat.id) ? "hands" : "girl",
      age: "25-35", ethnicity: "any", look: lux ? "luxury" : cat.id === "footwear" ? "street" : "minimal", light: lux ? "studio" : "daylight" },
    reasons,
  };
}

// ---- prompt builder ------------------------------------------------------------------------
export function productLine(profile) {
  const type = profile.product_type.toLowerCase();
  const fresh = (w) => w && !type.includes(w.toLowerCase());
  const colors = profile.colors.map((c) => c.name).filter(fresh).join(" and ");
  const seen = new Set(type.split(/\W+/));
  const words = [profile.finish, colors, profile.materials.filter(fresh).join(", ")].filter(fresh).join(" ")
    .split(" ").filter((w) => { const k = w.toLowerCase().replace(/,$/, ""); if (!k || seen.has(k)) return false; seen.add(k); return true; }).join(" ").replace(/,$/, "");
  const desc = `${words ? `${words} ` : ""}${profile.product_type}`;
  const art = /^[aeiou]/i.test(desc) ? "an" : "a";
  const text = profile.visible_text.length ? ` Its printed text reads ${profile.visible_text.map((t) => `"${t}"`).join(", ")}; keep that wording and lettering exactly.` : "";
  return `The product is the exact item in image 1: ${art} ${desc}${profile.shape ? ` (${profile.shape})` : ""}.${text}`;
}

const KEEP = "Keep the product's shape, proportions, colours, materials, logo and every printed word exactly as in the reference. Do not add, remove or change any text or logo. The product is the sharp, clearly visible hero of the image. Exactly ONE of this product appears in the image: no duplicates, no second bottle, box or pack, no other branded products. The whole product sits inside the frame with some space around it, never cut off by the edge.";
const PHOTO = "Photorealistic commercial photograph, natural physically correct shadows and reflections, realistic material texture, professional colour grading, sharp focus on the product, no extra text, no watermark.";
const PERSON = "Any person is a fictional adult model, not a real person, dressed modestly and tastefully: fully covered shoulders and chest, no cleavage, no bare midriff, no swimwear, lingerie, robes or sheer fabric, a non-suggestive pose and expression, family-friendly like a mainstream brand campaign. It must look like a real photograph taken by a photographer on location, not AI: a natural candid moment in the middle of an action, not a stiff pose, not symmetrical, not centred like a passport photo; natural asymmetry, real fabric folds, a few hair flyaways, true-to-life skin with fine texture and a little natural shine, realistic light falloff and shadows, real lens depth of field, subtle film grain; relaxed realistic hands with five fingers, correct knuckles and clean nails.";
const KID = "The child is fictional, not a real person; fully clothed, age-appropriate, wholesome family-friendly scene; natural anatomy, realistic hands.";
const PHONE = "Smartphone-camera look (the phone itself is not in the frame unless it is a mirror selfie), natural light, slight grain, true-to-life colours, candid and unstaged, not overly polished. The product is used the way it is meant to be used.";

// o: { cast, age, ethnicity, look, light } (older saved projects used gender instead of cast)
export function modelLine(o = {}) {
  const cast = o.cast || (o.gender === "female" ? "woman" : o.gender === "male" ? "man" : "woman");
  const eth = ETH_TEXT[o.ethnicity] ? `${ETH_TEXT[o.ethnicity]} ` : "";
  const light = o.noLight ? "" : LIGHT_TEXT[o.light] || "soft light";
  const age = !o.age ? "" : o.age === "50+" ? "over 50" : o.age.replace("-", " to ");
  if (cast === "hands") return `only a pair of well-groomed hands, no face or body in frame, ${light}`;
  if (cast === "kid") return `a cheerful ${eth}fictional child aged 6 to 10, fully clothed in age-appropriate everyday clothes, wholesome family-friendly setting, natural and candid, ${light}`;
  const who = { woman: "woman", man: "man", girl: "young woman", boy: "young man", couple: "couple of two adults" }[cast] || "person";
  const outfit = o.wardrobe ? `styled in ${o.wardrobe}` : cast === "couple" ? `both wearing ${LOOK_TEXT[o.look] || "minimal outfits"}` : `wearing ${LOOK_TEXT[o.look] || "a minimal outfit"}`;
  const phrase = `${eth}fictional ${who}${age ? ` aged ${age}` : ""}`;
  return `${/^[AEIOU]/i.test(phrase) ? "an" : "a"} ${phrase}, ${outfit}${light ? `, ${light}` : ""}`;
}

// different camera positions and moments for people shots, so a shoot never repeats the same frame
export const PEOPLE_TAKES = [
  { camera: "three-quarter view from the left at chest height, 50mm", pose: "looking off to the side, mid-movement" },
  { camera: "side profile at eye level, 85mm", pose: "looking away toward the light, relaxed" },
  { camera: "over-the-shoulder from behind", pose: "turning the head back toward the camera" },
  { camera: "low angle from slightly below, 35mm", pose: "looking past the camera with quiet confidence" },
  { camera: "high angle from slightly above", pose: "looking down at the product, soft smile" },
  { camera: "full body from a distance, 35mm", pose: "walking mid-stride, not looking at the camera" },
];

// shot: { group, style, ... } -> full prompt text
// refRoles: what each reference image is, in order, e.g. ["product", "model", "set", "angle"]
export function refsText(roles) {
  const out = [];
  roles.forEach((r, i) => {
    const n = i + 1;
    if (r === "model") out.push(`Image ${n} is ONLY an identity reference: the person must be the same person (same face, hairstyle, skin tone, body type). Do NOT copy anything else from image ${n}: not its pose, camera angle, framing, crop, expression, clothing, lighting or plain background. This photo has its own place, camera angle and moment as described.`);
    if (r === "set") out.push(`Image ${n} is the location reference: keep exactly the same location, background, props, wardrobe and lighting; only the camera position and framing change.`);
  });
  const angles = roles.map((r, i) => (r === "angle" ? i + 1 : 0)).filter(Boolean);
  if (angles.length) out.push(`${angles.length > 1 ? `Images ${angles.join(", ")} show` : `Image ${angles[0]} shows`} the same product from other sides: use ${angles.length > 1 ? "them" : "it"} for details not visible in image 1.`);
  return out.length ? ` ${out.join(" ")}` : "";
}

export function buildPrompt(shot, profile, { refsCount = 1, refRoles, modelOpts, backdrop = shot.backdrop, variation = shot.variation || 0, style = null } = {}) {
  const cat = getCategory(profile.category);
  const roles = refRoles || ["product", ...Array.from({ length: Math.max(0, refsCount - 1) }, () => "angle")];
  const refs = refsText(roles);
  const vary = ["", " Slightly different camera height and framing from a standard shot.", " Off-centre composition following the rule of thirds.", " Tighter crop with more negative space on one side."][variation % 4];
  let scene = "", extra = "";
  if (shot.group === "studio") {
    const s = STUDIO.find((x) => x.id === shot.style);
    scene = `Studio product photograph ${s.scene.replace("bold seamless coloured", `seamless ${backdrop ? getBackdrop(backdrop).name : "bold coloured"}`)}.`;
  } else if (shot.group === "angle") {
    const a = ANGLES.find((x) => x.id === shot.style);
    scene = `Professional product photograph, ${a.camera}, on a clean light studio backdrop with soft shadows.`;
    if (!a.known) extra = " Where the reference does not show this side, keep it plain and consistent with the visible design; do not invent logos, labels, text, buttons, ports or features.";
  } else if (shot.group === "lifestyle") {
    const envText = shot.style.startsWith("ai") ? profile.environments[Number(shot.style.slice(2))] : cat.lifestyle.find((l) => l[0] === shot.style)?.[2];
    const env = envText || "in a natural setting";
    const placed = /^(on|in|at|beside|next|against|under|inside|with|near|surrounded|standing|resting|placed|floating|by|among|atop)\b/i.test(env) ? env : `in this setting: ${env}`;
    scene = style?.template && !style.has_person
      ? `Advertising product photograph: ${style.background}. Camera: ${style.camera}. Lighting: ${style.lighting}.`
      : `Lifestyle product photograph: the product ${placed}. ${profile.lighting ? `Lighting: ${profile.lighting}.` : ""}`;
  } else if (shot.group === "model") {
    const isCover = shot.style === "cover";
    // each model shot uses its own take: a different place, camera angle and moment (the cover keeps its pose)
    const takes = style?.shots?.length ? style.shots : null;
    const take = isCover ? null : takes ? takes[(shot.take || 0) % takes.length] : PEOPLE_TAKES[(shot.take || 0) % PEOPLE_TAKES.length];
    const catPose = cat.poses.find((p) => p[0] === shot.style)?.[2] || "holding the product";
    // cover: its own product-aware pose; template take: the take's pose; otherwise the category pose plus a generic moment
    const pose = isCover ? catPose : takes && take ? take.pose : `${catPose}, ${take?.pose || "natural expression"}`;
    const kid = modelOpts?.cast === "kid";
    let mo = style?.wardrobe && !kid && (!modelOpts?.look || modelOpts.look === "minimal") ? { ...modelOpts, wardrobe: style.wardrobe } : modelOpts;
    if (takes && !isCover) mo = { ...mo, noLight: true };
    const backdropText = style?.has_person && style.background ? style.background : `seamless studio backdrop in a rich colour taken from the product${profile.colors?.[0]?.name ? ` (${profile.colors[0].name})` : ""}, soft gradient`;
    const cover = isCover
      ? ` Background: ${backdropText}; soft key light with gentle fill. The top fifth of the frame is plain backdrop above the head, kept empty for a magazine title.`
      : takes ? ` Place: ${take.scene}. Camera: ${take.camera}. Lighting: ${style.lighting || "natural light"}.`
      : style?.has_person ? ` Background: ${style.background}. Lighting: ${style.lighting}. Camera: ${take?.camera || style.camera}.`
      : take ? ` Camera: ${take.camera}.` : "";
    // the cover keeps strict hero framing; other takes keep their own camera but the product must stay readable
    const worn = ["worn_wrist", "worn_face", "worn_feet", "worn_body", "carried"].includes(cat.usage);
    const held = worn ? "" : ` Only ONE hand holds the ${cat.noun}; the other hand is empty and relaxed (or rests naturally) and never holds a second product, bottle or box. The ${cat.noun} is held in one relaxed, natural hand, upright at chest or face height, front and label facing the camera and fully visible; never dangling low at the hip, never tilted away, never cut off by the frame; correct grip with the fingers around its sides.`;
    const framing = isCover ? heroFraming(profile.category) : `The ${cat.noun} stays clearly visible, sharp and recognisable (at least ${worn ? "a tenth" : "a sixth"} of the image width), never hidden by hands, hair or clothing${profile.category === "watch" ? ", dial facing the camera" : ""}.${held}`;
    // restate who it is at the end: angle and place change, the person never does
    const who = { woman: "a woman", man: "a man", girl: "a young woman", boy: "a young man", couple: "a couple of two adults", kid: "a child" }[modelOpts?.cast] || "the same person";
    scene = `${isCover ? "Magazine cover photograph" : "Lifestyle advertising photograph"} of ${modelLine(mo)}, ${pose}.${cover} ${framing} ${kid ? KID : PERSON} The person in this photo is ${who}, the same individual in every shot of this campaign.`;
  } else if (shot.group === "ugc") {
    const u = UGC.find((x) => x.id === shot.style);
    const kid = modelOpts?.cast === "kid", people = modelOpts?.cast && !["none", "hands"].includes(modelOpts.cast);
    let sc = u.scene;
    if (people && /fictional adult|fictional creator/.test(sc)) sc = sc.replace(/a fictional (adult|creator)/, modelLine(modelOpts));
    const human = /person|creator|adult|hand|child/i.test(sc);
    scene = `Authentic user-style social media photo: ${sc}. ${human ? `${heroFraming(profile.category)} ${kid ? KID : PERSON}` : ""} ${PHONE}`;
  } else if (shot.group === "set") {
    const people = modelOpts?.cast && modelOpts.cast !== "none";
    const cam = CAMERA_ANGLES.find((a) => a[0] === shot.style)?.[2] || "a new camera angle";
    scene = `Commercial photograph, one continuous photoshoot: ${shot.text}. ${people ? `Featuring ${modelLine(modelOpts)}. ${heroFraming(profile.category)} ${modelOpts.cast === "kid" ? KID : PERSON}` : ""} Camera: ${cam}.`;
  } else if (shot.group === "custom") {
    const people = modelOpts?.cast && modelOpts.cast !== "none";
    scene = `Commercial product photograph: ${shot.text}. ${people ? `Featuring ${modelLine(modelOpts)}. ${heroFraming(profile.category)} ${modelOpts.cast === "kid" ? KID : PERSON}` : ""}`;
  }
  return `${scene} ${styleLine(style, shot.group)} ${productLine(profile)}${refs} ${KEEP}${extra} ${shot.group === "ugc" ? "" : PHOTO}${vary}`.replace(/\s+/g, " ").trim();
}

// selection: { studio:[ids], angles:[ids], lifestyle:[ids], model:[ids], ugc:[ids] }
// Returns the ordered shot list for `count` images, never repeating a composition: when more
// images than styles are asked for, later ones get a new variation and seed.
// The base scene for "one set" mode when the user typed nothing: the category's first pose in its
// first suggested setting (with a model) or the setting alone (product only).
export function baseScene(profile, cast) {
  const cat = getCategory(profile.category);
  const env = profile.environments[0] || cat.lifestyle[0][2];
  const where = /^(on|in|at|beside|next|against|under|inside|near|by)\b/i.test(env) ? env : `in ${env}`;
  return cast && cast !== "none" ? `${(cat.poses[1] || cat.poses[0])[2]}, ${where}` : `the product placed ${where}`;
}

export function planShots(selection, count, { studioMode = "exact", backdrops = [], order, customText = "", cast = "none", oneSet = false, setScene = "" } = {}) {
  if (oneSet) {
    return Array.from({ length: count }, (_, i) => ({ group: "set", style: CAMERA_ANGLES[i % CAMERA_ANGLES.length][0], text: customText.trim() || setScene, variation: Math.floor(i / CAMERA_ANGLES.length), exact: false, backdrop: null, interpretation: false }));
  }
  if (customText.trim()) {
    // the user's own prompt: every image follows it, each with a different camera variation
    return Array.from({ length: count }, (_, i) => ({ group: "custom", style: "custom", text: customText.trim(), variation: i, exact: false, backdrop: null, interpretation: false }));
  }
  const groups = order && order.length === 5 ? order : ["studio", "angle", "lifestyle", "model", "ugc"];
  const noPeople = cast === "none";
  const lists = { studio: selection.studio || [], angle: selection.angles || [], lifestyle: selection.lifestyle || [],
    model: noPeople ? [] : (selection.model || []).filter((m) => !(m === "cover" && cast === "hands")),
    ugc: (selection.ugc || []).filter((u) => !(noPeople && ["mirror_selfie", "influencer"].includes(u)) && !(cast === "kid" && ["mirror_selfie", "influencer"].includes(u))) };
  let flat = [];
  // round-robin across groups so a 6-image shoot still covers every chosen group
  for (let i = 0; flat.length < 200 && groups.some((g) => i < lists[g].length); i++)
    for (const g of groups) if (i < lists[g].length) flat.push({ group: g, style: lists[g][i] });
  if (!flat.length) return [];
  // with a person cast, every other image is a model shot (cover once, then the other poses again and
  // again, each with its own take: place, camera angle and moment), like a real campaign set
  if (!noPeople && cast !== "hands" && lists.model.length) {
    const others = flat.filter((f) => f.group !== "model"), ms = lists.model, rest = ms.filter((m) => m !== "cover");
    const out = []; let mi = 0, oi = 0;
    for (let k = 0; out.length < 200 && k < 400; k++) {
      if (k % 2 === 0) { out.push({ group: "model", style: mi < ms.length ? ms[mi] : rest[(mi - ms.length) % Math.max(1, rest.length)] || ms[0] }); mi++; }
      else if (others.length) { out.push(others[oi % others.length]); oi++; }
    }
    flat = out;
  }
  const shots = [];
  for (let i = 0; i < count; i++) {
    const base = flat[i % flat.length], variation = Math.floor(i / flat.length);
    const exact = (base.group === "studio" && studioMode === "exact") || (base.group === "angle" && base.style === "front" && studioMode === "exact");
    const backdrop = base.group === "studio" && base.style === "campaign" ? backdrops[(i + variation) % Math.max(1, backdrops.length)] || "red" : null;
    shots.push({ ...base, variation, exact, backdrop, interpretation: base.group === "angle" && !ANGLES.find((a) => a.id === base.style).known });
  }
  let take = 0;
  for (const sh of shots) if (sh.group === "model" && sh.style !== "cover") sh.take = take++;
  return shots;
}

export const shotTitle = (s, profile) => {
  const cat = getCategory(profile?.category);
  if (s.group === "custom") return `Your prompt${s.variation ? ` · take ${s.variation + 1}` : ""}`;
  if (s.group === "set") return CAMERA_ANGLES.find((a) => a[0] === s.style)?.[1] || "Angle";
  if (s.group === "studio") return STUDIO.find((x) => x.id === s.style)?.name;
  if (s.group === "angle") return ANGLES.find((x) => x.id === s.style)?.name;
  if (s.group === "lifestyle") return s.style.startsWith("ai") ? `AI idea: ${(profile?.environments[Number(s.style.slice(2))] || "").slice(0, 28)}` : cat.lifestyle.find((l) => l[0] === s.style)?.[1];
  if (s.group === "model") return `Model: ${cat.poses.find((p) => p[0] === s.style)?.[1] || s.style}`;
  return `UGC: ${UGC.find((x) => x.id === s.style)?.name}`;
};

export function qaPrompt(profile) {
  return [
    "Image 1 is the real product photo. Image 2 is an AI-generated advertising photo that must show the SAME product.",
    `The product: ${profile.product_type}${profile.visible_text.length ? `, printed text ${profile.visible_text.map((t) => `"${t}"`).join(", ")}` : ""}.`,
    "Check strictly: does image 2 show the same product (shape, proportions, colours, materials, logo)? Is the printed text correct and legible, or misspelled/garbled? Any defects: extra or missing fingers, deformed hands or faces, floating objects, duplicated products, melted or warped packaging, cartoonish or plastic look? Does the scene make physical sense (the product used the normal way, not fused with or attached to an unrelated object)?",
    'Return JSON: {"product_visible": true|false (false when the product is not in image 2 at all, or only a tiny unrecognisable speck), "product_area": rough percent of image 2 the product covers, "product_match": 0-10 (0 when it is not visible), "text_ok": true|false|null (null when no text is visible), "realism": 0-10, "defects": [short strings], "verdict": "pass"|"warn"|"fail", "fix": one short instruction to fix the worst problem or ""}.',
    "Be strict on the product: compare its exact shape, cap or lid, label layout, logo, printed words and colours with image 1. An invented, missing or different label or logo, a different cap, or a different shape means product_match is 6 or lower.",
    "Fail when the person is dressed or posed in a revealing or suggestive way (cleavage, swimwear, lingerie, bare shoulders or midriff).",
    "Fail when the product appears more than once (for example one in each hand) or a second similar item is present.",
    "If a person holds the product, check the grip: fail when the hand or fingers are deformed, the product floats or melts into the hand, or it dangles low at the hip so it cannot be seen properly.",
    "Never score product_match from the person, the clothes or the scene: only the product itself counts. If the product is missing, product_visible is false, product_match is 0 and the verdict is fail.",
    "Also fail when the product is so small, blurred or hidden that its shape or label cannot be checked.",
    "Use fail when the product is clearly different or has wrong text, or there is an obvious anatomy defect.",
  ].join(" ");
}

export function validateQa(d) {
  if (typeof d.product_match !== "number" || !["pass", "warn", "fail"].includes(d.verdict)) throw new Error("bad qa");
}

export { BACKDROPS };

// ---- product lock: the AI paints only an empty scene, the browser places the real product into it ----
const NO_PEOPLE = /\b(person|people|woman|man|girl|boy|kid|child|model|hand|hands|wearing|wears|holding|holds|creator|selfie|face)\b/i;
export function lockable(shot, modelOpts) {
  if (shot.exact) return false;
  if (shot.group === "studio" || shot.group === "lifestyle") return true;
  if (shot.group === "set" || shot.group === "custom") return (!modelOpts?.cast || modelOpts.cast === "none") && !NO_PEOPLE.test(shot.text || "");
  return false;
}
export function scenePrompt(shot, profile, { backdrop = shot.backdrop, style = null } = {}) {
  const cat = getCategory(profile.category);
  let place = "";
  if (shot.group === "studio") {
    const s = STUDIO.find((x) => x.id === shot.style);
    place = `an empty photo studio set ${s.scene.replace("bold seamless coloured", `seamless ${backdrop ? getBackdrop(backdrop).name : "bold coloured"}`)}`;
  } else if (shot.group === "lifestyle") {
    const envText = shot.style.startsWith("ai") ? profile.environments[Number(shot.style.slice(2))] : cat.lifestyle.find((l) => l[0] === shot.style)?.[2];
    place = `an empty scene ${(envText || "on a natural surface").replace(/\bthe product\b/gi, "").replace(/^(in this setting:)/i, "")}`;
  } else {
    place = `an empty scene: ${(shot.text || "").replace(/\b(the |this |a )?product\b/gi, "").trim()}`;
  }
  if (style?.background && !style.has_person) place = `an empty set: ${emptySet(style.background)}`;
  const tone = style ? ` ${styleLine(style, "scene")}${style.lighting && emptySet(style.lighting) ? ` Lighting: ${emptySet(style.lighting)}.` : ""}` : profile.colors?.length ? ` Colour palette that complements ${profile.colors.map((c) => c.name).slice(0, 2).join(" and ")}.` : "";
  const pl = style?.place || {};
  const spot = pl.x != null && pl.x < 0.45 ? "left third" : pl.x != null && pl.x > 0.55 ? "right third" : "centre";
  const where = pl.float ? `The middle of the frame is open empty space where one product will float later, with a clear floor below it` : `The ${spot} of the lower half is a clear, flat, empty surface where one product will be placed later; nothing stands there`;
  return `Photorealistic advertising background photograph of ${place}. ${where}. Camera at table height, straight on, background gently out of focus, natural light direction from the upper left.${tone} No products, no bottles, no boxes, no packaging, no text, no letters, no logos, no people, no hands.`.replace(/\s+/g, " ");
}

// ---- hand lock: find where the AI drew the product so the real one can replace it ----
export function locatePrompt(profile) {
  return [
    "Image 1 is the real product photo. Image 2 is an AI advertising photo where a person holds or uses that product.",
    `The product: ${profile?.product_type || "the product"}.`,
    "Find the product in image 2. Return ONLY JSON:",
    '{"found": true|false, "box_2d": [ymin, xmin, ymax, xmax], "angle": degrees, "in_hand": true|false, "side": "front"|"back"|"side"|"top", "occluded": 0-100}',
    "box_2d is the tight box around the whole visible product (including the parts behind fingers), coordinates normalised 0-1000.",
    "angle is the clockwise tilt of the product's long axis from vertical, -90 to 90. occluded is the percent of the product hidden by hands or objects.",
    "found is false if the product is not visible or is a different object.",
  ].join("\n");
}
export function validateLocate(d) {
  if (typeof d.found !== "boolean") throw new Error("bad locate");
  if (d.found && (!Array.isArray(d.box_2d) || d.box_2d.length !== 4 || d.box_2d.some((v) => typeof v !== "number"))) throw new Error("bad box");
}

// ---- style reference: art direction read from an image the user likes (a pin, an ad, a screenshot) ----
// Only the style is used (palette, set, light, pose, props); the reference picture is never copied.
export function stylePrompt() {
  return [
    "This image is a style reference for a product advertising shoot. Describe its art direction so a photographer can create a NEW, original photo in the same style for a different product.",
    "Do not describe the brand, the product, any logo or any text in it. Return ONLY JSON:",
    '{"background": "the set or backdrop, e.g. seamless coral paper with soft gradient", "lighting": short, "palette": ["#hex", up to 4],',
    '"props": [up to 4 generic props, e.g. "pink roses"], "camera": "framing and angle, e.g. close-up beauty portrait at eye level", "pose": "what the person does with the product, or \'\' if no person",',
    '"has_person": true|false, "mood": 3 to 5 words, "layout": "masthead" if it has a big title across the top, "serif" if elegant serif type, "frame" if minimal or no text, "summary": one sentence}',
  ].join(" ");
}
export function validateStyle(d) {
  if (!d || typeof d !== "object" || typeof d.background !== "string") throw new Error("bad style");
}
export function normalizeStyle(d) {
  const str = (x, n) => (typeof x === "string" ? x.trim().slice(0, n) : "");
  const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
  return {
    background: str(d.background, 140), lighting: str(d.lighting, 100), camera: str(d.camera, 120), pose: str(d.pose, 140), mood: str(d.mood, 60), summary: str(d.summary, 200),
    palette: arr(d.palette, 4).map(String).filter((h) => /^#[0-9a-f]{6}$/i.test(h)), props: arr(d.props, 4).map((t) => str(String(t), 40)).filter(Boolean),
    has_person: !!d.has_person, layout: ["masthead", "serif", "frame"].includes(d.layout) ? d.layout : "masthead",
  };
}
// image models understand colour names, not hex codes
export function colorName(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return String(hex || "");
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  if (sat < 0.2) return l < 0.12 ? "black" : l < 0.35 ? "charcoal" : l < 0.7 ? "grey" : l < 0.92 ? "light grey" : "white";
  const hue = h < 15 ? "red" : h < 36 ? "orange" : h < 55 ? "gold" : h < 70 ? "yellow" : h < 160 ? "green" : h < 190 ? "teal" : h < 250 ? "blue" : h < 290 ? "purple" : h < 335 ? "pink" : "red";
  const tone = l < 0.22 ? "deep " : l < 0.4 ? "dark " : l > 0.85 ? "pale " : l > 0.7 ? "light " : "";
  if (hue === "orange" && l < 0.35) return "brown";
  if (["orange", "gold", "yellow"].includes(hue) && l > 0.82) return "cream";
  if (hue === "blue" && l < 0.25) return "navy";
  if (hue === "red" && l < 0.3) return "burgundy";
  if (hue === "green" && l < 0.3) return "deep emerald";
  return `${tone}${hue}`;
}
const colorWords = (list) => [...new Set((list || []).map(colorName))].join(", ");
// templates describe sets with the product in them; an empty product-lock scene must not mention it
export function emptySet(text) {
  return String(text || "")
    .replace(/\s*\b(behind|under|around|beneath|below|beside|near|in front of)(\s+and\s+(behind|under|around|beneath|below|beside))?\s+(the\s+)?(watch|bottle|pack|product|shoe|bag|device|garment|piece|jewelry|can)\b/gi, "")
    .replace(/,?\s*[^,.;]*\b(case|crystal|dial|label|stones|metal|liquid|bottle|watch|pack|device|garment)\b[^,.;]*/gi, "")
    .replace(/\s+,/g, ",").replace(/\s{2,}/g, " ").trim();
}

export function styleLine(style, group) {
  if (!style) return "";
  if (style.template) {
    // templates are written into the scene itself; only add colour and mood here
    if (!["model", "lifestyle", "scene"].includes(group)) return "";
    return `${style.mood ? `Mood: ${style.mood}.` : ""}${style.palette?.length ? ` Colour palette: ${colorWords(style.palette)}.` : ""}`;
  }
  const parts = [`Art direction (original composition in this style): ${style.background}`];
  if (style.lighting) parts.push(`lighting ${style.lighting}`);
  if (style.props?.length) parts.push(`props: ${style.props.join(", ")}`);
  if (style.mood) parts.push(`mood ${style.mood}`);
  if (style.palette?.length) parts.push(`colour palette ${colorWords(style.palette)}`);
  if (group !== "scene" && style.camera && ["model", "ugc", "custom", "set", "lifestyle"].includes(group)) parts.push(`camera ${style.camera}`);
  if (style.pose && ["model", "custom", "set"].includes(group)) parts.push(`the person ${style.pose}`);
  return parts.join("; ") + ".";
}
