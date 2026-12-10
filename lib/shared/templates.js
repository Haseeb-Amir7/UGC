// Per-category ad templates, distilled from the best-performing ad posters on Pinterest (Dec 2026 research:
// watch, perfume, skincare, sneaker, jewelry, clothing, snack, earbud boards). Each template is art direction
// only (set, light, props, camera, pose, wardrobe, cover layout); no image from Pinterest is used.
//
// kind "product": the product alone on a set (used for lifestyle shots and product-lock scenes)
// kind "model":   a person with the product (used for model shots, including the magazine cover pose)
// palette null:   take colours from the product itself
// layout:         cover design to use first: ghost | bold | masthead | serif | frame

const T = (id, name, kind, o) => ({ id, name, kind, palette: null, props: [], ...o });

// a model template carries several takes: each one is a different place, camera angle and moment,
// so a shoot shows the same person from many sides, the way real campaign sets on Pinterest do
const S = (scene, camera, pose) => ({ scene, camera, pose });

export const TEMPLATES = {
  watch: [
    T("watch-spotlight", "Spotlight luxe", "product", { place: { size: 1.05, tilt: -10 }, background: "deep navy silk fabric draped in soft folds, dark vignette", lighting: "single narrow spotlight from above, crisp specular highlights", camera: "three-quarter hero angle, slightly tilted, low eye level", mood: "dark luxurious timeless", palette: ["#0e1a33", "#c9a45c", "#f4efe6"], layout: "serif", headline: "Elegance on your wrist" }),
    T("watch-stone", "Stone pedestal", "product", { place: { size: 0.85 }, background: "rough dark volcanic stone pedestal with a fine mist behind, charcoal gradient backdrop", lighting: "hard side light with a cool rim light", camera: "standing on the stone, slightly low angle", props: ["dark stone"], mood: "rugged precise bold", palette: ["#1d2328", "#8fa3ad", "#e9eef0"], layout: "ghost", headline: "More than a watch" }),
    T("watch-dune", "Golden dune", "product", { place: { tilt: -18, base: 0.87 }, background: "warm sand dune with sand grains drifting in the air, warm brown gradient sky", lighting: "low golden side light, long soft shadow", camera: "lying on the sand at a slight angle", props: ["fine sand"], mood: "warm cinematic timeless", palette: ["#2a1d12", "#c8945a", "#f3e6d2"], layout: "serif", headline: "Some moments never return" }),
    T("watch-city", "City commute", "model", { mood: "urban confident golden-hour", lighting: "warm low golden-hour sun with natural lens flare", wardrobe: "a camel overcoat over a fine knit, relaxed tailored trousers", layout: "ghost", headline: "Time beyond the ordinary",
      shots: [S("a city street at golden hour, leaning against a parked car", "three-quarter view from the left at chest height, 50mm", "glancing down at the watch on the raised wrist, mid-step, not looking at the camera"),
        S("inside a car, hand resting on the steering wheel", "close shot from the passenger seat, wrist and watch sharp in the foreground, face soft in the background", "looking out of the windscreen, relaxed"),
        S("crossing a busy crosswalk with blurred traffic", "from behind and to the side, over-the-shoulder, 35mm", "walking away, turning the head back toward the camera, wrist swinging forward")] }),
    T("watch-cafe", "Cafe morning", "model", { mood: "warm calm everyday", lighting: "soft window daylight from the side", wardrobe: "a cream cable-knit sweater with sleeves pushed up", layout: "serif", headline: "Your day at a glance",
      shots: [S("a marble cafe table by a big window with a cup of coffee", "three-quarter view from slightly above", "holding the coffee cup so the watch shows on the wrist, looking out of the window, gentle smile"),
        S("the same cafe table with coffee, an open notebook and a pen", "top-down close-up of the hands on the table, face out of frame", "writing in the notebook, watch dial toward the camera"),
        S("the cafe window seat", "side profile at eye level, 85mm", "chin resting on the hand with the watch, laughing at something off-camera")] }),
    T("watch-reach", "Wrist reach", "model", { mood: "elegant bold editorial", lighting: "soft large key light from the side, gentle shadow", wardrobe: "a tailored ivory blazer, minimal gold jewellery", layout: "ghost", headline: "Wear your time", background: "warm beige seamless studio backdrop",
      shots: [S("warm beige seamless studio backdrop", "low wide angle, the forearm reaching toward the lens so the watch is huge in the foreground and the face is soft behind", "extending the wrist toward the camera, head tilted, soft confident look"),
        S("warm beige studio with a hard window-shaped shadow on the wall", "side profile at waist height", "adjusting the blazer lapel with the watch hand, eyes closed, calm"),
        S("warm beige studio", "high angle from above, 35mm", "sitting on the floor leaning back on the watch hand, looking up past the camera")] }),
  ],
  perfume: [
    T("perfume-burst", "Ingredient burst", "product", { place: { float: 0.08, tilt: 6, size: 0.95 }, background: "soft cream backdrop with the scent's ingredients (citrus slices, wood pieces, petals) bursting around in mid-air", lighting: "bright clean studio light, crisp shadows", camera: "centred and upright, front label to the camera", props: ["citrus slices", "dark wood chips", "petals in mid-air"], mood: "fresh vivid energetic", layout: "frame", headline: "Bold. Fresh. Yours." }),
    T("perfume-podium", "Flower podium", "product", { place: { base: 0.8 }, background: "a round marble podium surrounded by fresh flowers, soft pastel gradient backdrop", lighting: "soft diffused light, gentle glow", camera: "straight on at bottle height", props: ["fresh orchids or peonies", "round marble podium"], mood: "romantic soft feminine", layout: "serif", headline: "Elegance in every drop" }),
    T("perfume-noir", "Red spotlight", "product", { place: { base: 0.84 }, background: "deep red velvet backdrop with a glossy black floor reflection", lighting: "dramatic spotlight from above, red rim light", camera: "straight on, slightly low, reflection visible", mood: "seductive dark intense", palette: ["#3b0508", "#c1121f", "#f5e6d3"], layout: "masthead", headline: "The scent of desire" }),
    T("perfume-night", "Night out", "model", { mood: "glamorous warm cinematic", lighting: "warm city night light with neon bokeh", wardrobe: "an elegant long-sleeve black satin blouse buttoned up with tailored wide trousers, polished hair", layout: "masthead", headline: "Wear your story",
      shots: [S("the back seat of a car at night with city lights outside", "three-quarter view from the opposite seat, 50mm", "holding the bottle up beside the neck about to spray it, label toward the camera, eyes half closed"),
        S("a hotel balcony at night above the city", "side profile against the lights", "holding the bottle up at collarbone height with the label toward the camera, looking out over the city"),
        S("a dim bar with warm lamps", "close-up from slightly below", "holding the bottle beside the jaw, smiling at someone off-camera")] }),
    T("perfume-garden", "Garden light", "model", { mood: "soft dreamy romantic", lighting: "soft late-afternoon sun with warm backlight through leaves", wardrobe: "a flowing long-sleeve linen midi dress with a modest neckline", layout: "serif", headline: "Bloom all day",
      shots: [S("a sunlit garden among tall flowers", "waist-up three-quarter view, shallow depth of field", "holding the bottle up beside the face in one hand, label toward the camera, eyes closed as if breathing in the scent"),
        S("a garden bench with petals around", "high angle from above", "sitting, holding the bottle up toward the camera with both hands at chest height, soft smile"),
        S("an arched garden doorway with climbing roses", "full body from a distance, 35mm", "walking through the arch, holding the bottle up at chest height, mid-step")] }),
  ],
  skincare: [
    T("skin-splash", "Water splash", "product", { place: { float: 0.05, tilt: -6 }, background: "bright clean backdrop in a colour from the product with a clear water splash and droplets", lighting: "bright high-key light, glossy highlights on the water", camera: "upright, label to the camera, eye level", props: ["water splash", "droplets"], mood: "fresh hydrating clean", layout: "bold", headline: "Hydration that lasts" }),
    T("skin-botanic", "Botanical shelf", "product", { place: { x: 0.38, size: 0.9 }, background: "sunlit stone shelf with green leaves and soft palm shadows on a cream wall", lighting: "warm natural sunlight with leaf shadows", camera: "straight on at product height", props: ["green leaves", "small stone"], mood: "natural calm clean", layout: "serif", headline: "Clean skin, happier you" }),
    T("skin-routine", "Morning routine", "model", { mood: "fresh real everyday", lighting: "soft morning window light", wardrobe: "a soft long-sleeve cotton knit top with a crew neck, hair in a loose bun, fresh dewy skin", layout: "masthead", headline: "Small steps, big glow",
      shots: [S("a bright bathroom mirror with plants", "over-the-shoulder into the mirror, 35mm", "applying a drop of the product to the cheek, focused on the reflection"),
        S("the bathroom counter by the window", "close-up three-quarter view of the face and hand", "patting the product into the skin with fingertips, eyes closed, soft smile"),
        S("sitting on the edge of a bed with white linen in morning sun", "waist-up from slightly above", "holding the product, laughing, looking away from the camera")] }),
    T("skin-sun", "Sunny day", "model", { mood: "sunny playful summer", lighting: "bright natural sun with soft fill", wardrobe: "a buttoned white linen shirt with light linen trousers and a sun hat", layout: "bold", headline: "See the glow",
      shots: [S("a seaside promenade with blue sea behind", "waist-up three-quarter, 50mm", "holding the product up at chest height, squinting happily in the sun"),
        S("a sunny garden terrace with potted plants", "high angle from above", "sitting on a rattan chair, holding the product up at chest height, eyes closed in the sun"),
        S("a sunlit seaside wall", "side profile", "applying the product to the shoulder, hair blowing in the wind")] }),
  ],
  makeup: [
    T("makeup-swatch", "Texture swatch", "product", { place: { tilt: -14 }, background: "soft pastel backdrop with creamy swatches and smudges of the product's colour on the surface", lighting: "soft diffused light", camera: "slightly top-down angle, upright", props: ["product swatches"], mood: "soft playful beauty", layout: "frame", headline: "Your face, your rules" }),
    T("makeup-getready", "Getting ready", "model", { mood: "glam real candid", lighting: "warm vanity-mirror bulbs", wardrobe: "a buttoned satin shirt, hair half done", layout: "masthead", headline: "Made to stand out",
      shots: [S("a vanity mirror with round bulbs", "over-the-shoulder into the mirror", "applying the product, lips slightly parted, concentrating"),
        S("the vanity table full of makeup", "close-up from the side", "holding the product up next to the cheek, checking the shade in a hand mirror"),
        S("a bedroom with a full-length mirror", "waist-up three-quarter", "laughing while closing the product, ready to go out")] }),
  ],
  haircare: [
    T("hair-shine", "Silky flow", "product", { place: { x: 0.62 }, background: "flowing silky fabric in a colour from the product", lighting: "soft glossy light with strong highlights", camera: "upright, label to the camera", props: ["silk fabric"], mood: "smooth glossy premium", layout: "serif", headline: "Hair, but better" }),
    T("hair-motion", "Hair in motion", "model", { mood: "glossy confident free", lighting: "backlight making the hair glow", wardrobe: "a simple neutral long-sleeve top, long glossy healthy hair", layout: "masthead", headline: "Shine that lasts",
      shots: [S("a sunlit room with sheer curtains", "three-quarter view, frozen motion", "flipping the hair, holding the bottle near the shoulder"),
        S("a bright bathroom with plants", "three-quarter view", "holding the bottle up beside the face with freshly washed hair falling over one shoulder"),
        S("outdoors on a breezy rooftop", "side profile from below", "hair blowing in the wind, bottle held at chest height, eyes closed")] }),
  ],
  footwear: [
    T("shoe-float", "Mid-air float", "product", { place: { float: 0.14, tilt: -18, size: 1.1 }, background: "clean colour-blocked backdrop with a bold diagonal band in a colour from the shoe, a little dust in the air", lighting: "crisp studio light with a soft shadow on the floor", camera: "floating at a dynamic tilted angle, side profile", props: ["dust particles"], mood: "dynamic bold sporty", layout: "ghost", headline: "Elevate every step" }),
    T("shoe-podium", "Podium hero", "product", { place: { base: 0.8 }, background: "a round podium with a large bold circle behind it, dark gradient backdrop", lighting: "spotlight from above with a rim light", camera: "three-quarter side view, slightly low angle", props: ["round podium"], mood: "premium bold sporty", layout: "bold", headline: "Made to move" }),
    T("shoe-street", "Street style", "model", { mood: "energetic street real", lighting: "bright natural daylight with hard shadows", wardrobe: "streetwear, cropped joggers ending above the ankle", layout: "ghost", headline: "Own every street",
      shots: [S("a concrete skate park", "very low angle at ground level, shoes huge in the foreground", "jumping off a ledge mid-air, one foot toward the camera"),
        S("city stairs", "from the side at knee height", "sitting on the steps tying the laces, looking down"),
        S("a graffiti wall", "full body from a distance, 35mm", "walking past mid-stride, looking away from the camera")] }),
  ],
  apparel: [
    T("apparel-studio", "Clean editorial", "model", { mood: "clean modern editorial", lighting: "soft even fashion light", wardrobe: "wearing the garment styled with simple neutral pieces and clean sneakers", layout: "ghost", headline: "The new era", background: "plain warm grey studio backdrop",
      shots: [S("plain warm grey studio", "full body, slight low angle", "relaxed stance, one hand in a pocket, looking off to the side"),
        S("plain warm grey studio with a wooden stool", "three-quarter, seated", "leaning forward on the knees, glancing up"),
        S("plain warm grey studio", "from behind, over the shoulder", "walking away and turning the head back")] }),
    T("apparel-city", "City day", "model", { mood: "real candid urban", lighting: "natural daylight", wardrobe: "wearing the garment with everyday accessories", layout: "bold", headline: "Wear it your way",
      shots: [S("a busy city sidewalk with shop fronts", "full body, 50mm, from across the street", "walking with a coffee, mid-laugh"),
        S("a cafe terrace", "waist-up three-quarter", "sitting, adjusting the sleeve, looking at the street"),
        S("a subway platform", "side profile", "leaning on a pillar, scrolling a phone")] }),
    T("apparel-hanger", "Hanger flat", "product", { background: "on a wooden hanger against a warm off-white wall", lighting: "soft window light from the left", camera: "straight on, whole garment visible", props: ["wooden hanger"], mood: "calm minimal crafted", layout: "serif", headline: "Made to last" }),
  ],
  bag: [
    T("bag-pedestal", "Sculpted pedestal", "product", { place: { x: 0.45 }, background: "a stepped plaster pedestal, soft beige backdrop with an arch shadow", lighting: "warm soft sunlight with a long shadow", camera: "three-quarter front view at bag height", props: ["plaster pedestal"], mood: "chic calm luxurious", layout: "serif", headline: "Carry the day" }),
    T("bag-city", "City stride", "model", { mood: "chic urban confident", lighting: "natural late-afternoon sun", wardrobe: "a neutral trench coat and simple knit", layout: "masthead", headline: "Made for the city",
      shots: [S("a sunny city street", "three-quarter from the front, 50mm", "walking with the bag on the shoulder, glancing past the camera"),
        S("a boutique doorway", "close-up of the bag at hip height, face partly cropped", "hand on the bag strap, mid-turn"),
        S("a cafe table outdoors", "from slightly above", "sitting with the bag on the table, laughing with a friend off-camera")] }),
  ],
  jewelry: [
    T("jewel-satin", "Satin close-up", "product", { place: { size: 0.8, tilt: -10 }, background: "rich jewel-tone satin fabric (emerald, burgundy or teal) in soft folds", lighting: "soft light with sparkling highlights", camera: "macro close-up resting on the satin", props: ["satin fabric"], mood: "luxurious timeless elegant", palette: ["#0f3d33", "#c9a45c", "#f6efe3"], layout: "serif", headline: "Timeless elegance" }),
    T("jewel-evening", "Evening glow", "model", { mood: "elegant regal warm", lighting: "warm candle and lamp light with sparkle on the piece", wardrobe: "an elegant high-neck satin blouse or a tailored dress with a modest neckline, hair pulled back to show the ears", layout: "serif", headline: "Wear pure luxury",
      shots: [S("a candlelit dinner table", "close-up three-quarter of the face, neck and hand", "touching the piece lightly, looking down with a soft smile"),
        S("a warm lamp-lit sitting room", "close-up three-quarter of the face and hand", "resting the chin lightly on the hand, gentle smile"),
        S("a mirror in a warm dressing room", "over-the-shoulder into the mirror", "fastening the piece, focused")] }),
  ],
  eyewear: [
    T("eye-shadow", "Sun shadows", "product", { place: { tilt: -8, x: 0.55 }, background: "warm stucco wall with crisp palm-leaf shadows", lighting: "hard summer sun", camera: "resting open at a three-quarter angle", props: ["palm shadows"], mood: "sunny cool summer", layout: "frame", headline: "See summer differently" }),
    T("eye-summer", "Summer cool", "model", { mood: "cool confident summer", lighting: "hard sunlight with crisp shadows", wardrobe: "a white open-collar shirt", layout: "masthead", headline: "Look sharp",
      shots: [S("an open-top car on a coastal road", "from the passenger side", "wearing the glasses, wind in the hair, looking ahead"),
        S("a sunny street corner", "low angle three-quarter", "pushing the glasses up with one finger, slight smirk"),
        S("a beach boardwalk", "close-up, the lenses reflecting the sea", "looking over the top of the glasses toward the camera")] }),
  ],
  electronics: [
    T("tech-wave", "Flow waves", "product", { place: { float: 0.1, tilt: -12 }, background: "dark gradient backdrop with soft glowing flowing light waves", lighting: "cool rim lights and soft glow", camera: "floating, three-quarter angle", props: ["glowing light waves"], mood: "futuristic sleek immersive", layout: "ghost", headline: "Hear every detail" }),
    T("tech-clean", "Clean pastel", "product", { place: { base: 0.8 }, background: "soft pastel gradient backdrop with a small round podium", lighting: "soft even studio light", camera: "on the podium, front view", props: ["round podium"], mood: "clean modern friendly", layout: "bold", headline: "All-day power" }),
    T("tech-life", "In the moment", "model", { mood: "vibrant modern everyday", lighting: "soft natural daylight", wardrobe: "casual modern streetwear", layout: "ghost", headline: "All vibe. No distractions.",
      shots: [S("a moving train by the window", "three-quarter view, 50mm", "using the device naturally, eyes closed enjoying it"),
        S("a gym with soft light", "low angle, mid-workout", "using the device during a stretch, focused"),
        S("a desk at home with a laptop", "over the shoulder", "using the device while working, small smile")] }),
  ],
  food: [
    T("food-burst", "Ingredient burst", "product", { place: { float: 0.06, tilt: 8, size: 1.05 }, background: "saturated backdrop in the pack's main colour with ingredients and crunchy pieces flying around", lighting: "bright punchy studio light", camera: "upright and slightly tilted, front to the camera", props: ["flying ingredients", "crumbs"], mood: "fun crunchy bold", layout: "bold", headline: "A better kind of crunch" }),
    T("food-table", "Snack table", "product", { place: { x: 0.38 }, background: "a wooden table with a bowl of the snack and a few loose pieces", lighting: "warm natural daylight", camera: "beside the bowl, eye level", props: ["bowl of the snack"], mood: "warm homely tasty", layout: "frame", headline: "Snack happy" }),
    T("food-friends", "Snack time", "model", { mood: "joyful real social", lighting: "bright natural light", wardrobe: "a casual bright crew-neck t-shirt", layout: "bold", headline: "Life tastes better",
      shots: [S("a sofa during a movie night", "three-quarter from the side", "holding the open pack up at chest height, laughing at the screen"),
        S("a park picnic blanket", "from slightly above", "holding the pack open, offering it toward the camera"),
        S("a kitchen counter", "close-up", "taking a big bite with eyes closed, pack in the other hand")] }),
  ],
  beverage: [
    T("drink-splash", "Ice splash", "product", { place: { float: 0.04 }, background: "colour backdrop with a splash of the drink, ice cubes and condensation", lighting: "bright backlight making the liquid glow", camera: "upright with droplets, front to the camera", props: ["ice cubes", "splash", "droplets"], mood: "refreshing cold vivid", layout: "bold", headline: "Ice cold refresh" }),
    T("drink-summer", "Summer sip", "model", { mood: "sunny social fresh", lighting: "bright golden sun", wardrobe: "a light short-sleeve summer shirt and chinos", layout: "masthead", headline: "Sip the moment",
      shots: [S("a sunny terrace with friends blurred behind", "waist-up three-quarter", "about to take a sip, laughing"),
        S("a sunny park bench", "three-quarter from slightly above", "sitting and holding the cold drink beside the cheek, smiling"),
        S("a street food stall", "side profile", "drinking with the head tilted back")] }),
  ],
  home_decor: [
    T("home-arch", "Sunlit arch", "product", { background: "a warm plaster arch niche with soft window light", lighting: "warm late-afternoon light with soft shadows", camera: "centred in the niche, eye level", props: ["dried flowers"], mood: "calm warm crafted", layout: "serif", headline: "Make it home" }),
  ],
  other: [
    T("other-spotlight", "Clean spotlight", "product", { background: "smooth gradient backdrop in a colour from the product with a soft round podium", lighting: "soft spotlight with a gentle shadow", camera: "centred, front to the camera", props: ["round podium"], mood: "clean modern premium", layout: "ghost", headline: "Made for you" }),
    T("other-life", "Everyday life", "model", { mood: "friendly real everyday", lighting: "soft natural daylight", wardrobe: "a simple modern outfit", layout: "masthead", headline: "Meet your new favourite",
      shots: [S("a bright living room", "three-quarter view, 50mm", "using the product naturally, smiling at it"),
        S("a kitchen table by the window", "over the shoulder", "holding the product up at chest height, mid-conversation with someone off-camera"),
        S("a sunny street", "side profile", "walking and holding the product up at chest height")] }),
  ],
};

export function templatesFor(category, kind) {
  const list = TEMPLATES[category] || TEMPLATES.other;
  const k = kind ? list.filter((t) => t.kind === kind) : list;
  return k.length ? k : (TEMPLATES.other.filter((t) => !kind || t.kind === kind));
}
export function templateById(id) {
  for (const list of Object.values(TEMPLATES)) { const t = list.find((x) => x.id === id); if (t) return t; }
  return null;
}
// template -> the same shape a style reference produces, so prompts treat both the same way
export function templateStyle(t, productPalette) {
  if (!t) return null;
  return { template: t.id, background: t.background || t.shots?.[0]?.scene || "", lighting: t.lighting, camera: t.camera || t.shots?.[0]?.camera || "", pose: t.pose || t.shots?.[0]?.pose || "", shots: t.shots || null, place: t.place || null, wardrobe: t.wardrobe || "", mood: t.mood,
    props: t.props, palette: t.palette || productPalette || [], has_person: t.kind === "model", layout: t.layout, headline: t.headline, summary: t.name };
}
