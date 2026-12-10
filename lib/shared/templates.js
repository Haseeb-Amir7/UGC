// Per-category ad templates, distilled from the best-performing ad posters on Pinterest (Dec 2026 research:
// watch, perfume, skincare, sneaker, jewelry, clothing, snack, earbud boards). Each template is art direction
// only (set, light, props, camera, pose, wardrobe, cover layout); no image from Pinterest is used.
//
// kind "product": the product alone on a set (used for lifestyle shots and product-lock scenes)
// kind "model":   a person with the product (used for model shots, including the magazine cover pose)
// palette null:   take colours from the product itself
// layout:         cover design to use first: ghost | bold | masthead | serif | frame

const T = (id, name, kind, o) => ({ id, name, kind, palette: null, props: [], ...o });

export const TEMPLATES = {
  watch: [
    T("watch-spotlight", "Spotlight luxe", "product", { background: "deep navy silk fabric draped in soft folds behind and under the watch, dark vignette", lighting: "single narrow spotlight from above, crisp specular highlights on the case and crystal", camera: "three-quarter hero angle, watch slightly tilted, dial facing the camera, low eye level", mood: "dark luxurious timeless", palette: ["#0e1a33", "#c9a45c", "#f4efe6"], layout: "serif", headline: "Elegance on your wrist" }),
    T("watch-stone", "Stone pedestal", "product", { background: "rough dark volcanic stone pedestal with a fine mist behind, charcoal gradient backdrop", lighting: "hard side light with a cool rim light", camera: "watch standing on the stone, slightly low angle, dial toward the camera", props: ["dark stone"], mood: "rugged precise bold", palette: ["#1d2328", "#8fa3ad", "#e9eef0"], layout: "ghost", headline: "More than a watch" }),
    T("watch-dune", "Golden dune", "product", { background: "warm sand dune with sand grains drifting in the air, warm brown gradient sky", lighting: "low golden side light, long soft shadow", camera: "watch lying on the sand at a slight angle, dial to the camera", props: ["fine sand"], mood: "warm cinematic timeless", palette: ["#2a1d12", "#c8945a", "#f3e6d2"], layout: "serif", headline: "Some moments never return" }),
    T("watch-reach", "Wrist reach", "model", { background: "warm beige seamless studio backdrop", lighting: "soft large key light, gentle shadow", camera: "medium shot, the model's forearm reaching toward the camera so the watch is large in the foreground, face slightly soft behind", pose: "extending the wrist toward the camera with the watch dial facing the lens, confident soft smile", wardrobe: "a tailored ivory blazer, minimal gold jewellery", mood: "elegant confident modern", layout: "ghost", headline: "Wear your time" }),
    T("watch-cuff", "Shirt cuff", "model", { background: "dark charcoal studio backdrop", lighting: "low-key directional light", camera: "close-up on the wrist and lower face, shallow depth of field", pose: "adjusting the shirt cuff with the other hand, watch dial facing the camera", wardrobe: "a crisp white shirt with the cuff showing, dark suit jacket", mood: "sharp refined masculine", layout: "masthead", headline: "Time, refined" }),
  ],
  perfume: [
    T("perfume-burst", "Ingredient burst", "product", { background: "soft cream backdrop with the scent's ingredients (citrus slices, wood pieces, petals) bursting around the bottle in mid-air", lighting: "bright clean studio light, crisp shadows", camera: "bottle centred and upright, front label to the camera", props: ["citrus slices", "dark wood chips", "petals in mid-air"], mood: "fresh vivid energetic", layout: "frame", headline: "Bold. Fresh. Yours." }),
    T("perfume-podium", "Flower podium", "product", { background: "the bottle on a round marble podium surrounded by fresh flowers, soft pastel gradient backdrop", lighting: "soft diffused light, gentle glow", camera: "straight on at bottle height", props: ["fresh orchids or peonies", "round marble podium"], mood: "romantic soft feminine", layout: "serif", headline: "Elegance in every drop" }),
    T("perfume-noir", "Red spotlight", "product", { background: "deep red velvet backdrop with a glossy black floor reflecting the bottle", lighting: "dramatic spotlight from above, red rim light", camera: "straight on, slightly low, reflection visible", mood: "seductive dark intense", palette: ["#3b0508", "#c1121f", "#f5e6d3"], layout: "masthead", headline: "The scent of desire" }),
    T("perfume-portrait", "Glamour portrait", "model", { background: "warm golden-brown gradient backdrop", lighting: "golden beauty light with warm rim light in the hair", camera: "head and shoulders, the bottle held near the face", pose: "holding the bottle beside the jaw, eyes to the camera, lips slightly parted", wardrobe: "a satin slip dress or open-collar silk shirt, glowing skin, elegant hair", mood: "glamorous warm sensual", layout: "masthead", headline: "Wear your story" }),
  ],
  skincare: [
    T("skin-splash", "Water splash", "product", { background: "bright clean backdrop in a colour from the product with a clear water splash and droplets around the product", lighting: "bright high-key light, glossy highlights on the water", camera: "product upright, label to the camera, eye level", props: ["water splash", "droplets"], mood: "fresh hydrating clean", layout: "bold", headline: "Hydration that lasts" }),
    T("skin-botanic", "Botanical shelf", "product", { background: "sunlit stone shelf with green leaves and soft palm shadows on a cream wall", lighting: "warm natural sunlight with leaf shadows", camera: "straight on at product height", props: ["green leaves", "small stone"], mood: "natural calm clean", layout: "serif", headline: "Clean skin, happier you" }),
    T("skin-cover", "Glow cover", "model", { background: "seamless backdrop in a bold colour taken from the product", lighting: "soft beauty dish, dewy highlights on the cheekbones", camera: "head and shoulders, the product held up beside the cheek", pose: "holding the product beside the cheek with the label to the camera, fresh soft smile", wardrobe: "a simple white tank top, hair tied back, fresh dewy minimal makeup", mood: "fresh glowing confident", layout: "masthead", headline: "Small steps, big glow" }),
    T("skin-beach", "Sunny beach", "model", { background: "bright sunny beach with blue sky and sea, slightly out of focus", lighting: "bright midday sun with soft fill", camera: "waist-up, the product held toward the camera", pose: "holding the product toward the camera with a big natural smile", wardrobe: "a white linen shirt over a swimsuit, sun hat", mood: "sunny playful summer", layout: "bold", headline: "See the glow" }),
  ],
  makeup: [
    T("makeup-swatch", "Texture swatch", "product", { background: "a soft pastel backdrop with creamy swatches and smudges of the product's colour on the surface", lighting: "soft diffused light", camera: "slightly top-down angle, product upright", props: ["product swatches"], mood: "soft playful beauty", layout: "frame", headline: "Your face, your rules" }),
    T("makeup-portrait", "Beauty close-up", "model", { background: "solid backdrop in the product's colour", lighting: "beauty dish with clean catchlights", camera: "tight head and shoulders", pose: "applying the product with the product visible, looking into the camera", wardrobe: "bare shoulders, glossy polished makeup, sleek hair", mood: "bold polished glam", layout: "masthead", headline: "Made to stand out" }),
  ],
  haircare: [
    T("hair-shine", "Silky flow", "product", { background: "flowing silky fabric in a colour from the product behind the bottle", lighting: "soft glossy light with strong highlights", camera: "bottle upright, label to the camera", props: ["silk fabric"], mood: "smooth glossy premium", layout: "serif", headline: "Hair, but better" }),
    T("hair-portrait", "Hair flip", "model", { background: "warm neutral studio backdrop", lighting: "soft key light with backlight making the hair glow", camera: "head and shoulders", pose: "holding the bottle near the shoulder while long shiny hair falls over the other shoulder", wardrobe: "a simple neutral top, long glossy healthy hair", mood: "glossy confident healthy", layout: "masthead", headline: "Shine that lasts" }),
  ],
  footwear: [
    T("shoe-float", "Mid-air float", "product", { background: "clean colour-blocked backdrop with a bold diagonal band in a colour from the shoe, a little dust in the air", lighting: "crisp studio light with a soft shadow on the floor below", camera: "single shoe floating at a dynamic tilted angle, side profile toward the camera", props: ["dust particles"], mood: "dynamic bold sporty", layout: "ghost", headline: "Elevate every step" }),
    T("shoe-podium", "Podium hero", "product", { background: "a round podium with a large bold circle behind it, dark gradient backdrop", lighting: "spotlight from above with a rim light", camera: "shoe on the podium, three-quarter side view, slightly low angle", props: ["round podium"], mood: "premium bold sporty", layout: "bold", headline: "Made to move" }),
    T("shoe-jump", "Street jump", "model", { background: "bright orange or sky-blue backdrop with a burst of dust at the feet", lighting: "bright hard light, frozen motion", camera: "full body, slightly low angle so the shoes are large", pose: "jumping in mid-air with one foot forward toward the camera", wardrobe: "streetwear, cropped joggers ending above the ankle so the shoes are fully visible", mood: "energetic street bold", layout: "ghost", headline: "Own every street" }),
  ],
  apparel: [
    T("apparel-studio", "Bold studio", "model", { background: "plain warm grey studio backdrop with a large ghost letter of the brand behind", lighting: "soft even fashion light", camera: "full body, straight on", pose: "standing with a relaxed confident stance, one hand in a pocket", wardrobe: "wearing the garment styled with simple neutral pieces and clean sneakers", mood: "clean modern editorial", layout: "ghost", headline: "The new era" }),
    T("apparel-sale", "Sale energy", "model", { background: "solid bold red backdrop", lighting: "bright even fashion light", camera: "full body, slight low angle", pose: "walking toward the camera holding shopping bags", wardrobe: "wearing the garment with minimal accessories and sunglasses", mood: "bold loud urgent", palette: ["#b80f1d", "#ffffff", "#111111"], layout: "bold", headline: "Wear it your way" }),
    T("apparel-hanger", "Hanger flat", "product", { background: "the garment on a wooden hanger against a warm off-white wall", lighting: "soft window light from the left", camera: "straight on, the whole garment visible", props: ["wooden hanger"], mood: "calm minimal crafted", layout: "serif", headline: "Made to last" }),
  ],
  bag: [
    T("bag-pedestal", "Sculpted pedestal", "product", { background: "the bag on a stepped plaster pedestal, soft beige backdrop with an arch shadow", lighting: "warm soft sunlight with a long shadow", camera: "three-quarter front view at bag height", props: ["plaster pedestal"], mood: "chic calm luxurious", layout: "serif", headline: "Carry the day" }),
    T("bag-street", "City stride", "model", { background: "a sunny city street, softly blurred", lighting: "natural late-afternoon sun", camera: "waist-up to three-quarter, the bag at hip in front of the body", pose: "walking and carrying the bag, glancing past the camera", wardrobe: "a chic neutral trench coat and simple knit", mood: "chic urban confident", layout: "masthead", headline: "Made for the city" }),
  ],
  jewelry: [
    T("jewel-satin", "Satin close-up", "product", { background: "rich jewel-tone satin fabric (emerald, burgundy or teal) in soft folds", lighting: "soft light with sparkling highlights on the stones and metal", camera: "macro close-up, the piece resting on the satin", props: ["satin fabric"], mood: "luxurious timeless elegant", palette: ["#0f3d33", "#c9a45c", "#f6efe3"], layout: "serif", headline: "Timeless elegance" }),
    T("jewel-portrait", "Neckline portrait", "model", { background: "deep jewel-tone backdrop (emerald or burgundy)", lighting: "soft warm beauty light with sparkle on the piece", camera: "close-up of the face, neck and collarbone", pose: "wearing the piece, one hand resting near the collarbone, gaze slightly away", wardrobe: "an off-shoulder satin top, hair pulled back to show the neck and ears", mood: "elegant regal luxurious", layout: "serif", headline: "Wear pure luxury" }),
  ],
  eyewear: [
    T("eye-shadow", "Sun shadows", "product", { background: "warm stucco wall with crisp palm-leaf shadows", lighting: "hard summer sun", camera: "glasses resting open at a three-quarter angle", props: ["palm shadows"], mood: "sunny cool summer", layout: "frame", headline: "See summer differently" }),
    T("eye-portrait", "Cool portrait", "model", { background: "bright sky-blue backdrop", lighting: "hard sunlight with a crisp shadow", camera: "head and shoulders", pose: "wearing the glasses and lightly touching the frame, looking into the camera", wardrobe: "a white open-collar shirt", mood: "cool confident summer", layout: "masthead", headline: "Look sharp" }),
  ],
  electronics: [
    T("tech-wave", "Flow waves", "product", { background: "dark gradient backdrop with soft glowing flowing light waves around the device", lighting: "cool rim lights and soft glow", camera: "device floating, three-quarter angle", props: ["glowing light waves"], mood: "futuristic sleek immersive", layout: "ghost", headline: "Hear every detail" }),
    T("tech-clean", "Clean pastel", "product", { background: "soft pastel gradient backdrop with a small round podium", lighting: "soft even studio light", camera: "device on the podium, front view", props: ["round podium"], mood: "clean modern friendly", layout: "bold", headline: "All-day power" }),
    T("tech-lifestyle", "In the moment", "model", { background: "modern city interior, softly blurred", lighting: "soft natural daylight", camera: "head and shoulders, the device in use and clearly visible", pose: "using the device naturally (earbuds in the ear with a finger touching one, or the device held at chest height), relaxed smile", wardrobe: "casual modern streetwear", mood: "vibrant modern everyday", layout: "ghost", headline: "All vibe. No distractions." }),
  ],
  food: [
    T("food-burst", "Ingredient burst", "product", { background: "saturated backdrop in the pack's main colour with the ingredients and crunchy pieces flying around the pack", lighting: "bright punchy studio light", camera: "pack upright and slightly tilted, front to the camera", props: ["flying ingredients", "crumbs"], mood: "fun crunchy bold", layout: "bold", headline: "A better kind of crunch" }),
    T("food-table", "Snack table", "product", { background: "a wooden table with a bowl of the snack and a few loose pieces", lighting: "warm natural daylight", camera: "pack standing beside the bowl, eye level", props: ["bowl of the snack"], mood: "warm homely tasty", layout: "frame", headline: "Snack happy" }),
    T("food-bite", "Big bite", "model", { background: "bright colour backdrop matching the pack", lighting: "bright even light", camera: "waist-up, the pack held toward the camera", pose: "taking a bite of the snack with a joyful expression while holding the pack", wardrobe: "a casual bright t-shirt", mood: "joyful fun bold", layout: "bold", headline: "Life tastes better" }),
  ],
  beverage: [
    T("drink-splash", "Ice splash", "product", { background: "colour backdrop with a splash of the drink, ice cubes and condensation", lighting: "bright backlight making the liquid glow", camera: "can or bottle upright with droplets, front to the camera", props: ["ice cubes", "splash", "droplets"], mood: "refreshing cold vivid", layout: "bold", headline: "Ice cold refresh" }),
    T("drink-sip", "Summer sip", "model", { background: "sunny outdoor terrace, softly blurred", lighting: "bright golden sun", camera: "waist-up, the drink held at chest height", pose: "about to take a sip with a big smile", wardrobe: "a light summer shirt", mood: "sunny social fresh", layout: "masthead", headline: "Sip the moment" }),
  ],
  home_decor: [
    T("home-arch", "Sunlit arch", "product", { background: "a warm plaster arch niche with soft window light", lighting: "warm late-afternoon light with soft shadows", camera: "piece centred in the niche, eye level", props: ["dried flowers"], mood: "calm warm crafted", layout: "serif", headline: "Make it home" }),
  ],
  other: [
    T("other-spotlight", "Clean spotlight", "product", { background: "smooth gradient backdrop in a colour from the product with a soft round podium", lighting: "soft spotlight with a gentle shadow", camera: "product centred, front to the camera", props: ["round podium"], mood: "clean modern premium", layout: "ghost", headline: "Made for you" }),
    T("other-hold", "Show it off", "model", { background: "seamless backdrop in a colour from the product", lighting: "soft beauty light", camera: "waist-up, the product held toward the camera", pose: "holding the product toward the camera with a confident smile", wardrobe: "a simple modern outfit", mood: "friendly confident modern", layout: "masthead", headline: "Meet your new favourite" }),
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
  return { template: t.id, background: t.background, lighting: t.lighting, camera: t.camera, pose: t.pose || "", wardrobe: t.wardrobe || "", mood: t.mood,
    props: t.props, palette: t.palette || productPalette || [], has_person: t.kind === "model", layout: t.layout, headline: t.headline, summary: t.name };
}
