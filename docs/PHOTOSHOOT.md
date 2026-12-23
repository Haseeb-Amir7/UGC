# Photoshoot (one product photo -> full professional shoot)

Page: `/photoshoot`. Flow: Upload -> AI analysis (editable) -> Creative direction -> Generate -> Gallery.

## Why the old images looked generic (audit, Dec 2026)
- No product understanding: category came from name keywords only; no colours, materials, printed text, audience.
- One small reference image; extra angle photos were never sent to the image model.
- Same 10 poses for every product, only the noun changed; lifestyle settings did not follow the category.
- No quality check, no per-image regenerate or prompt edit, no ZIP, no 16:9 / 3:2, no saved projects.

## What it does now
1. **Analysis** (`/api/shoot/analyze`): free vision model reads category, type, exact printed text, colours, materials, finish,
   features, audience, price tier, usage, best environments and lighting. Chain: Gemini 3.5 Flash -> Gemini 2.5 Flash ->
   OpenRouter free -> keyword fallback. All fields editable; printed text is copied into every prompt.
2. **Creative director** (`lib/shared/shoot.js` `direct`): per-category playbook (which studio looks, which shot type leads),
   adjusted by price tier and product lightness; campaign colours from the product palette; reasons shown to the user.
3. **Style library** (original, no copied images): Studio 7, Angles 10, Lifestyle per category (+ AI-suggested settings),
   AI model poses per category with gender / age / look / light, UGC 11 formats.
4. **Reference preservation**: product cutout + up to 3 real extra angles sent as references; studio and front shots are
   rendered in the browser with the real product (exact label, no quota); unseen angles are labelled "AI interpretation"
   and prompts forbid inventing text, logos, buttons or ports.
5. **QA** (`/api/shoot/qa`): vision model compares each AI image with the product photo (match, text, anatomy, floating
   objects). A failed image is regenerated once with the QA fix; the better one is kept. Scores shown on each image.
6. Gallery: select, download one, ZIP, regenerate, edit prompt, save project (IndexedDB), send selected photos to the video studio.

## Image engines (all free, `lib/server/images`)
| Engine | How | Free amount | Licence |
|---|---|---|---|
| Qwen Image Edit (HF Space, ZeroGPU) | `HF_TOKEN`, Gradio API | ~5 GPU min/day (~3-6 images) | Apache-2.0 |
| FLUX.2 klein 9B (Cloudflare) | same keys as backgrounds | ~6 images/day | non-commercial weights |
| FLUX.2 klein 4B (Cloudflare) | same keys | ~65-70 images/day | Apache-2.0 |
| Nano Banana 2.1 (Puter.js, browser) | user signs in to Puter | the user's own free monthly allowance | Google terms |
"Best free" tries Qwen -> 9B -> 4B, moving on only when one is not set up or out of quota. No paid engine is ever called.

Checked and not used: Gemini image models and Imagen (no free API tier), Hugging Face Inference Providers (~$0.10/month),
Pollinations (reference images need public URLs; anonymous output has a logo), AI Horde (SD img2img changes the product).

## Tested
Headless Chromium against mock providers, 8 categories (perfume, skincare, shoes, watch, clothing, electronics, food,
home decor) in 1:1, 4:5, 9:16, 16:9, 3:2: analysis, plan, generation, QA + auto-retry, ZIP, regenerate, edit prompt,
save/reload project, hand-off to video, and the no-keys path. Real engines (Cloudflare, Hugging Face, Puter, Gemini vision)
could not be reached from the build sandbox: output quality must be checked with real keys.

## v9: AI-Studio style app + casting (Dec 2026)
- New app shell: dark sidebar, Photoshoot is the home page (`/`), video ads moved to `/video`.
- Photoshoot works like a prompt playground: attach the product in the composer, type a shot ("girl at a cafe holding it")
  or leave it empty for an AI-directed shoot, Run (Ctrl+Enter). Analysis and each run appear in the feed; Run settings on the right.
- Casting: no model, hands only, woman, man, girl (18-24), boy (18-24), kid (6-10, family-friendly, blocked for perfume,
  makeup and jewelry), couple; plus age, ethnicity, look and light. All models are fictional.
- Script AI now also works with only GEMINI_API_KEY (Gemini OpenAI-compatible endpoint).

## Verified live (ugc-add-six.vercel.app, Dec 4 2026, real keys)
- Product analysis with gemini-3.5-flash: ~13 s, correct category, materials, features and settings for a smartwatch photo.
- FLUX.2 klein 4B: ~6 s per 1024x1280 image; klein 9B: ~7 s. Model-on-wrist shots were realistic; 9B kept the watch closest.
- QA with gemini-3.5-flash: ~13 s per image; it failed a 4B image for an altered case shape (correct call).
- Found and fixed: the "in hand" UGC prompt produced a watch strapped to a phone; prompts now keep phones out of frame
  and QA checks that the product is used the normal way.

## v10: same model and one set (Dec 2026)
- Same model in every shot: the first run with a person creates a casting photo (FLUX klein, text only) of the chosen
  cast, or the user uploads their own model photo. It is sent as a reference image to every people shot with the
  instruction to keep the identical face, hairstyle, skin tone, body shape and height. "New face" re-casts.
- Scene "One set, many angles": the first AI image becomes the location reference; the rest of the shoot keeps the same
  location, props, wardrobe and lighting while the camera moves (wide, medium, close-up, three-quarter, low, side, high,
  over-the-shoulder, detail, from behind).
- Reference order sent to the engines: product, model, location, then extra product angles (max 4).
- Default engine is now Standard (klein 4B, ~65-70/day). High quality (Qwen, then 9B) uses the allowance ~10x faster:
  on Dec 4 a few High-quality shoots used 17.9k of the 10k daily Cloudflare neurons.
- Per-browser daily usage counter in Run settings. Photos sent to Video ads now show a banner with one "Make video ad" button.
- Not yet verified live: consistency quality depends on how well FLUX klein follows reference images; to be checked
  once the Cloudflare allowance resets (00:00 UTC).

## v11: Auto (all free) engine, Grok Imagine, ad variants for 100+ images

- New engine `grok` (xAI Grok Imagine) and `gemini` (Gemini 3.1 Flash Image) through Vercel AI Gateway (`lib/server/images/gateway.js`).
  - Auth: `AI_GATEWAY_API_KEY` if set, otherwise the project's OIDC token that Vercel sends to every function (`x-vercel-oidc-token`). No key is needed on the Vercel deployment.
  - Paid only from the gateway's free credit ($5 every 30 days on a free account, roughly 250 Grok images). When it runs out the gateway answers 402/429 and the app moves on; nothing is charged.
- New default engine **Auto (all free)**: cf4b, then grok, qwen, cf9b, gemini. Each call skips any engine whose free allowance is used up.
- Engines return different sizes, so the browser cover-crops every AI image to the chosen aspect (`coverFit` in `lib/engine/variants.js`).
- **Ad variants** (composer select, default +4): each AI photo also becomes feed square, story 9:16, tight crop, warm, cool, film, punchy, mono and headline versions, made in the browser. They reframe and grade only, so the product is never redrawn, and they use no AI allowance.
- Tested with mocks: 24 photos + 8 variants each gave 168 images, ZIP and save/reload of all 168 pass. Gateway exhaustion (402) falls through to the next engine and ends with a clear message. Auto with Cloudflare out of quota went to Grok.
- Not yet verified live: the OIDC call to the real AI Gateway (needs the next deploy).

## v12: studio UI and one credit system

- New shell: slim icon rail, top bar with a credits pill (ring + number). Clicking it opens the credits panel: the visitor's credits, what each image costs, and every free engine with an approximate remaining count, refill time, and a grey "Used up" state.
- Photoshoot page redesigned as create panel (product, prompt, model, scene, aspect, output, engine, advanced) plus a canvas with All / AI photos / Ad variants / Studio tabs and a masonry grid. Fonts: Bricolage Grotesque (display) and Instrument Sans (UI), self-hosted.
- Credits: 1 per FLUX 4B or Grok image, 2 per Gemini, 3 per Qwen or FLUX 9B. Studio shots and ad variants cost 0.
- Per-visitor limit: `USER_CREDITS` (default 30) every `USER_WINDOW_HOURS` (default 5), kept in an HMAC-signed cookie (`CREDIT_SECRET`, falls back to another server secret). Enforced in `/api/shoot/image`, `/api/scene`, `/api/views`, `/api/background`. Limitation: clearing cookies or using another browser gives a new window; real per-person limits need sign-in plus a database.
- Pools: Vercel AI Gateway balance is live (`GET /v1/credits`). Cloudflare and Hugging Face are estimated from this browser's usage plus quota errors; an engine that returns a quota error is greyed until its reset (00:00 UTC, or 6 h re-check for the gateway). Engine cards for used-up pools are disabled and the choice falls back to Auto.
- `/api/credits` returns the visitor window, pools and engine costs.
- Tested with mocks: credit headers count down 6→0 then 429 `user_limit`; tampered cookie is rejected; UI greys Cloudflare after a quota error and greys every engine at 0 credits; full shoot + variants + ZIP + save/reload + regenerate + edit prompt + photoshoot to video handoff (MP4 rendered) all pass; mobile layout checked.

## v13: landing page photos and pricing

- Home hero and a "Looks you can shoot" gallery use free-licence Pexels photos (loaded from the Pexels CDN, credited on the page). "Use this look" fills the prompt.
- Pricing section on the home page and at `/pricing`: Free (live, matches the real limits), Pro and Max shown as "Coming soon" with no checkout. Monthly/yearly toggle.
- Photo URLs were checked to load in Chrome; layout was checked with stand-in images because the build sandbox cannot reach Pexels.

## v14: real landing page, light theme, prompt-first studio

- `/` is now a marketing landing page (components/Home.js): floating pill nav, hero with one composer (product photo + prompt + model + format, "Generate free"), photo marquee, feature bento, how it works, examples gallery, comparison table, pricing, FAQ, closing CTA, footer.
- The composer hands product, prompt, model and format to `/studio` through IndexedDB (`setHandoff(..., "start")`); the studio loads them and starts the shoot automatically.
- `/studio` (was `/`) is prompt-first: results canvas in the middle, a docked composer at the bottom (product, prompt, Generate) with chip popovers for Model, Scene, Format, Photos, Variants and Engine, and a "More" drawer for name, notes, shoot plan, colours, quality and access code. `/photoshoot` redirects to `/studio`.
- App shell is a light top bar with Photoshoot / Video ads / Pricing tabs and the credits pill. Whole app moved to a light theme (off-white, black pill buttons, lime highlights).
- Tested with mocks: home composer → studio auto-run, full shoot with variants/ZIP/save/reload, regenerate and edit prompt, 5-hour limit greying, photoshoot → video MP4 handoff, mobile layouts.

## v15: live quality fixes, animated landing, installable mobile web app

Live findings (Dec 8, ugc-add-six.vercel.app):
- Cloudflare FLUX klein answers in about 6 s when idle but 50 to 100 s under load, with or without reference images. Nothing in our code waits; it is their queue.
- Vercel AI Gateway balance reads $0, so Grok Imagine and Gemini image fail over immediately. The free credit has to be claimed in the Vercel dashboard (AI Gateway, "Use Free AI Gateway Credit").
- `/api/credits` sometimes took 50 to 170 s because the gateway balance call hung; it is now cached for 60 s and capped at 3 s.
- Model shots put the product tiny and distorted because the casting photo and prompts were full-length.

Fixes:
- Casting photo is waist-up (full-length only for apparel, footwear and bags). Model, UGC, one-set and custom people shots get explicit framing: medium close-up, product a quarter to a third of the frame, label facing camera.
- QA fails images where the product is too small or blurred to check, and the auto-fix also runs when product_match is below 7.
- Each image shows how long it has waited ("free engine is queueing"), and a request that takes over ~3 minutes ends with a clear message instead of hanging.

UI:
- Landing: WebGL liquid-gradient hero (three.js shader, paused off-screen), 3D phone stage with mouse parallax playing creator-style video ads, Lenis smooth scroll, GSAP ScrollTrigger reveals, a pinned 4-step scroll story, a horizontal ad wall, tilt-on-hover feature cards, animated closing CTA. Creator clips are Pexels free-licence footage, labelled as style references.
- Mobile: bottom tab bar (Home, Shoot, Video, Plans), compact top bar, two-column results, bottom-sheet drawer, touch-sized controls, safe-area insets.
- Installable PWA: `app/manifest.js`, icons, theme colour, Apple web-app metadata.

## v16: Product lock + premium engines
- Product lock (default on, toggle in More): for studio, lifestyle and person-free set/custom shots the AI paints only an empty scene (Cloudflare FLUX.1 schnell, ~58 neurons each, about 170 a day free; falls back to klein then Grok). The browser composites the real product cut-out with cast shadow, contact shadow, light wrap, floor reflection and grain (`lib/engine/composite.js`). Product pixels are 100% exact, so QA is skipped for these tiles. Tile chip: "Exact product · AI set".
- Premium (Puter) engine: Nano Banana Pro, Nano Banana 2, GPT Image 2, FLUX.2 Pro, Grok Imagine 2.0. Runs on the visitor's own free Puter account (user-pays), product photo passed as `input_images`.
- DeepSeek: optional `DEEPSEEK_API_KEY`, last in the text chain. It is paid (no free tier) and text-only, so it is off by default.
- Studio motion: developing-photo reveal on tiles, dark scanning skeletons, animated glow ring on the composer while generating. Mobile tabs scroll instead of wrapping.

## v17: Hand lock (real product in the model's hand)
- After the AI makes a model or UGC shot, `/api/shoot/locate` asks a free vision model (Gemini first, then OpenRouter free models incl. Kimi K2.6) for the product box, tilt, side and how much is hidden.
- `lib/engine/handlock.js` then, in the browser:
  1. MediaPipe Hand Landmarker (wasm from jsDelivr, model from Google storage) finds the 21 finger points. If it cannot load, a skin-colour mask with connected-component filtering is used instead.
  2. The AI's own copy of the product is erased with a Coons-patch fill from the surrounding background.
  3. The real product cut-out is placed in the box at the same tilt, relit to the scene (level, left/right falloff, ambient bounce).
  4. Fingers from the AI photo go back on top (morphological opening removes edge lines), with a soft finger shadow on the product, then shared grain.
- Skipped when: the product is worn (apparel, footwear, bags, jewellery), the vision model is unsure, the AI shows a side or back view, or fingers would cover more than 55% of the product. In those cases the AI photo is kept and QA runs as before.
- Tile chip "Real product in hand". Toggle in More.
- Text chain defaults now include DeepSeek V4 Flash (free) and Kimi K2.6 (free) on OpenRouter; one `OPENROUTER_API_KEY` enables both.
- Model prompts ask for editorial realism (85mm, pores, no plastic skin) and a grip that leaves the label visible.

## v18: Cover ads (Pinterest-style editorial designs)
- Reference: beauty "magazine cover" pins (huge brand masthead with the model's head in front of it, product name block, benefit stack, script tagline, big issue numeral, round badge, corner micro-copy, backdrop in the product colour).
- New model pose "Magazine cover" (first in every category): head-and-shoulders, product beside the cheek, seamless backdrop in the product's colour, empty top fifth for the title.
- `lib/engine/cover.js` builds 3 layouts in the browser: Masthead, Editorial serif, Minimal frame. Subject segmentation (the same in-browser model used for cut-outs) puts the person in front of the masthead unless it would hide more than half of it. Numerals go on the side the subject leaves free. Scales for 1:1, 4:5, 9:16 and 16:9.
- Copy: the analysis now asks for `ad_copy` (masthead, title, subtitle, 4 benefits, tagline, kicker, badge); category fallbacks fill any gaps. Colours come from the product palette.
- Cover-pose photos get all 3 layouts, other AI photos get 1 (cycled). New "Cover ads" tab; toggle in More.
- Fonts added (OFL, self-hosted): Anton (condensed masthead), Allura (script tagline).

## v19: live fixes + Style reference
Found by running a real shoot on the live site (Dec 9):
- Product lock scenes failed with HTTP 400: Cloudflare FLUX.1 schnell rejects a `seed` field. Removed; a schnell error now falls back to the next engine.
- QA and hand lock silently did nothing: Gemini 3.5 Flash's free quota (about 20 a day) was used up and the fallback `gemini-2.5-flash` is retired (404). Vision chain is now Flash-Lite first for QA/locate/style (about 500 a day free), then Flash, then Cloudflare vision (Llama 4 Scout, Mistral Small 3.1), then OpenRouter free (Kimi). Retired or exhausted models are parked so they are not retried every call.
- Too many images by default: now 4 photos, 0 variants (covers still added).
- Duplicated products (5 bottles in one shot) and products cut by the frame edge: prompts now demand exactly one product, fully in frame.
- Over-textured blotchy skin from the v17 realism line: now "healthy clear skin, fine natural texture, even tone".
- Hand lock pixel work limited to the product's neighbourhood (was freezing the tab on full frames). Popovers close when Generate starts.

Style reference (Pinterest and others):
- "Style" chip in the composer: paste a pin link (pin.it links too) or upload a screenshot. `/api/shoot/style` reads the page's preview image (og:image or i.pinimg.com), a free vision model returns art direction JSON (set, light, palette, props, camera, pose, mood, cover layout).
- Every prompt (and product-lock scene) gets an "Art direction" line; cover ads use the reference's layout first and its main colour as accent.
- The reference picture is only analysed, never reused or composited, so the ads stay original.

## v20: worn products (watch case from the live site)
- Live bug: for a watch, the cover pose said "hold the product beside the cheek", so the AI drew no watch; the vision model then boxed a shirt detail, hand lock pasted a tiny watch there, and QA (run after hand lock) scored 10/10.
- Cover pose and hero framing now follow how the product is used: watch on the raised wrist beside the face (dial to camera), eyewear worn, jewellery worn with a hand near it, shoes worn with a leg toward camera, bags carried at chest height, clothes worn three-quarter.
- QA now runs on the raw AI photo, before hand lock, and reports `product_visible` and `product_area`; a missing or tiny product is a fail and triggers one retry with "show it large and clearly visible". Hand lock only runs if QA passed.
- Hand lock is off for worn or carried products (watch, eyewear, jewellery, clothes, shoes, bags, hats) and rejects a located box smaller than 2% of the frame or with a shape unlike the product.
- Serif cover numeral moved low right and smaller, so it never sits on the face or body.
- Verified on the live engine (cf4b) with the new watch prompt: the watch is worn, large and correct next to the face.

## v21: Pinterest-researched templates per product
- Research (Dec 10, Pinterest search boards): luxury watch, perfume, skincare, sneaker, jewelry, clothing, snack and earbud ad posters. Patterns are written down as art direction only; no pin image is used.
- `lib/shared/templates.js`: 15 categories, 2 to 5 templates each, each with set, light, props, camera, pose and wardrobe (for model templates), palette (or the product's own colours), mood, first cover layout and a fallback headline.
  - Watch: Spotlight luxe (navy silk, spotlight), Stone pedestal, Golden dune, Wrist reach (arm toward camera, ivory blazer), Shirt cuff (white shirt, dark suit).
  - Others: perfume ingredient burst, flower podium, red spotlight, glamour portrait; skincare water splash, botanical shelf, glow cover, sunny beach; sneaker mid-air float, podium, street jump; jewelry satin close-up, neckline portrait; food ingredient burst, snack table, big bite; earbuds flow waves, clean pastel, in the moment; and more.
- Auto mode: model shots rotate the category's model templates, lifestyle shots alternate templates and the AI director's own ideas. UGC and studio shots keep their own look. A pin reference (Style chip) still wins over templates. Pick a fixed template or "No template" in the Style chip after the first Generate.
- Model look: template wardrobe replaces the default "minimal outfit" unless the user chose a Look.
- Prompts now name colours in words (navy, gold, cream) instead of hex codes; empty product-lock scenes strip any product words from the template.
- Two new cover layouts from the research: Ghost word (huge translucent brand word behind the subject, headline top-left, feature-icon strip) and Bold promo (big condensed headline, starburst badge, diagonal accent band).
- No cover element ever covers the product: covers get the product's box (from product lock, hand lock or one Flash-Lite locate call) and every text block, band, numeral and badge moves to a free spot or is dropped. Checked on the live watch photo: the watch stays clear in all 5 layouts.

## v22: first real-product live test (Pexels watch photo 277390, black dial, NATO strap)
- What worked live: both product-lock shots (Luxury dark, Spotlight luxe template) kept the exact watch; the model wore the template wardrobe (ivory blazer) and the right watch; no cover text touched the watch; vision QA ran.
- Fixed: the model photo passed QA with the watch at about 1% of the frame. Model and UGC shots now need the product to cover at least 2% of the image (QA `product_area`), otherwise one retry with a much tighter close-up; the retry is kept when its product is at least 1.5x bigger.
- Watch cover pose tightened (wrist resting beside the cheek, watch at least a fifth of the width).
- Serif and masthead covers start a little lower so tall brand names are not clipped at the top.

## v23: real-looking people, many angles, distinct templates
- Why every model photo looked the same: the casting photo (straight-on, waist-up, grey) went in as a reference with "only pose and expression may change", so the engine copied its pose and framing. It is now an identity-only reference: face, hair, skin tone, body type; never its pose, angle, crop, clothes, light or background.
- Model templates rewritten from the Pinterest boards as real locations with 3 takes each (place, camera angle, moment). Watch: City commute (leaning on a car at golden hour, inside the car on the steering wheel, over-the-shoulder on a crosswalk), Cafe morning (coffee by the window, top-down hands with notebook, side profile laughing), Wrist reach (foreshortened arm, side profile, high angle on the floor). Every category has its own.
- With a person cast, every other image is a model shot; each model shot gets the next take, and templates rotate, so one shoot shows the same person from many places and angles. Without a template, 6 generic takes (three-quarter, profile, over-the-shoulder, low, high, walking).
- Realism text replaces the "editorial 85mm portrait" line: candid moment mid-action, not centred or symmetrical, fabric folds, flyaways, real skin, real light falloff, film grain. The prompt ends with who the person is (woman, man...) so the identity never flips with the angle.
- Product templates now place the product differently: tilt, size, left or right third, floating above its shadow (shoe float, perfume burst, earbuds wave, food burst); the empty-scene prompt keeps that spot free.
- Live check (cf4b, real watch photo): the new prompts give a golden-hour street shot and a car-interior shot that read as real photos. One car take drifted to a man without a casting reference; fixed by the closing identity line.

## v24: live perfume test (Pexels 3059609, amber bottle) and the crash it found
- Live v23 results: Garden light take read as a real golden-hour photo with the right amber bottle and black cap; Ingredient burst template (oranges, wood, petals around the exact bottle) matched the Pinterest look; product lock exact.
- Bug: the Magazine cover shot crashed ("Cannot read properties of null (reading 'pose')") when a template with takes was active, because the cover has no take. Fixed: the cover always uses its own product-aware pose.
- New `npm run test:prompts` (tests/prompts-matrix.mjs) builds 22,613 prompts (every category x template x shot group x style x cast x take, plus empty scenes) and fails on any crash, empty text, "undefined"/"null" or hex codes. It reproduces the v23 crash on the old code and passes now.

## v25: natural grip, visible product, readable covers (user review of the live perfume test)
- Held products (everything not worn or carried) now get a grip rule in every take: one relaxed hand, product upright at chest or face height, front and label to the camera, never dangling at the hip, never tilted away or cut off. Product must be at least a sixth of the width (worn items: a tenth).
- Awkward takes rewritten (perfume "smelling the wrist", "bottle on the lap", hair "bottle in the other hand", snack "reaching into the pack", ...).
- QA also fails a deformed grip, a floating product or one dangling low; minimum product area for held products in people shots raised to 3.5%.
- Live check (cf4b, real amber perfume): garden and balcony takes now hold the bottle at the face and collarbone, front to camera, natural hands. The AI drew its own label on the bottle; hand lock replaces it with the real product in a full shoot.
- Covers: Playfair Display Black for serif titles and the frame headline, larger script tagline, a soft blurred scrim behind any text block that sits on a light area, and a soft text shadow on all cover text (never on the subject layer).

## v26: live v25 tests (amber perfume, olive soap on a wooden dish) and the bugs they showed
- Perfume (Pexels 3059609): all 4 shots good (Night out with the real bottle hand-locked, Garden light QA 9/10, Ingredient burst, Luxury dark).
- Soap (Pexels 4210373, soap on a wooden dish with a brush): (1) the cut-out took soap + dish + brush as "the product", so the product-lock scene floated all three; (2) on the cover shot, hand lock pasted that round dish cut-out beside the face. QA had passed the raw AI photo, and nothing checked the hand-locked result.
- Fixes:
  - The analysis now returns `product_box`, a tight box around only the product in the upload (no dishes, stands, brushes, flowers, hands). The cut-out, the AI references and every composite are made from that crop.
  - Hand lock only runs on people shots when the vision model says the product is in a hand, and its result is QA-checked again; it is kept only if it scores at least as well as the AI photo (and at least 7).
  - People shots that still fail QA after the retry are replaced by an exact product-lock shot on one of the category's templates ("Exact product (people shot failed QA)"), so a broken hand or a wrong product is never shown.
  - Prompts and QA: only one hand holds the product, the other is empty; QA fails a product shown twice or in both hands.

## v27: modest, tasteful models and stricter product checks (user review)
- Every person prompt (shots and casting) now requires modest, tasteful styling: covered shoulders and chest, no cleavage, midriff, swimwear, lingerie, robes or sheer fabric, non-suggestive pose; QA fails anything revealing.
- Template wardrobe rewritten (perfume night out: buttoned long-sleeve satin blouse and tailored trousers; garden: long-sleeve linen midi dress; skincare: crew-neck knit; jewellery: high-neck blouse; beach and poolside takes moved to a promenade and a garden terrace).
- Product checks: QA must be strict on cap, label, logo, words and shape (an invented or different label scores 6 or lower); people shots need 8/10, otherwise one retry and then a swap to an exact product-lock shot.
- Live check on the engine with three real products (amber perfume, olive soap, black-dial watch): modest outfits, one hand on the product, natural poses, products recognisable.

## v28: no model / custom prompt generated nothing (live v27)
- Cause (confirmed on the live route and in the Vercel request log): `/api/shoot/image` rejected prompts over 3000 characters with HTTP 400. v23 to v27 added realism, modesty, one-hand and identity rules; with a casting reference, the user's own prompt or a QA correction, model and custom-prompt shots went over 3000 and every one of them failed, while studio and product-lock shots (short prompts) still worked. Live check: a 3135-character prompt returns 400 "prompt required (max 3000 chars)".
- Fixes: the same rules rewritten shorter (longest prompt now 2365 characters across all 857 category/template/pose combinations, was 3044); the route accepts up to 6000 and `fitPrompt` trims at a sentence boundary to 2900 before any engine; the prompt matrix test now fails anything over 2900.
- Slow free engine: a Cloudflare call now gives up after 85 s (was 110 s) so the next engine gets a turn, and the browser waits up to 240 s (was 170 s) before reporting "busy".

## v29: light studio redesign, 3D stage, dashboard
- Keeps the light "studio paper" theme (warm paper, ink, lime). New layer in `app/studio-fx.css`.
- `components/home/Stage3D.js`: real-time three.js product on a turntable (lathe bottle, physical glass, soft shadows, light beam, dust). Pinned 420vh section `#stage`; scroll drives a 4-beat camera, cursor orbits. Mounted only near the viewport, paused off-screen and on hidden tabs, one static frame with reduced motion.
- `components/fx/Cursor.js`: custom cursor and magnetic buttons (fine pointers only, off with reduced motion).
- Landing motion: scroll progress bar, heading clip reveals, velocity skew on the marquee, 3D card swing, staggered FAQ/compare rows, bento spotlight.
- `/dashboard` (`components/Dashboard.js`): live data from IndexedDB (saved shoots, images, video ads) and `/api/credits` (credit dial, engine status). "Open" hands the project id to the studio through `setHandoff({ projectId }, "open")`.
- Page transitions on every app page and image entrance animation on generated shots.
- e2e: `dashboard: true` case option checks the listing and the Open hand-off.

## v30: landing in 3D with real ads
- Hero `components/home/FeedTunnel.js`: 22 real vertical ad clips (Pexels, free licence, `FEED` in `Phone.js`) on phones flying along a CSS 3D golden-angle spiral. Scroll speeds the flight, cursor steers the camera, only the near band plays video, paused off-screen, still layout with reduced motion.
- `components/home/ProductMorph.js`: pinned 560vh GSAP story. Product photo is analysed (scan + chips), fans into four shots in 3D, the shots become ads, then a video reel rises. Shot images are Pexels style examples; swap `SHOTS` for real tool outputs in `public/showcase/` when available.
- Ad wall: category tabs (All, Beauty, Fashion, Food, Lifestyle) over the 22 clips, autoplay in view, 3D entrance and hover.
- Removed the procedural bottle stage (Stage3D) and the old phone-fan hero and Story section.

## v31: premium landing (RapidFetch-level polish, light theme)
- Geist Sans + Geist Mono everywhere (`geist` package, next/font), including the dashboard; `.serif` now renders as a quiet Geist second tone.
- New landing (`.lx`, `app/landing.css`): pill nav (Dashboard removed from the landing, it stays in the app bar), badges, headline with glossy 3D gem icons, feature chips, the working composer, then `StudioDemo`: a live loop of the real studio flow inside a 3D-tilted app window (upload, analysis chips, model, engine, shots developing with QA scores, creative-director plan, timeline with clips, captions, voice and playhead). Pauses off-screen.
- `BeforeAfter`: tabs (Model, Studio, UGC, Cover, Video) with a draggable, keyboard-accessible compare divider. Right side is labelled as a style example.
- Removed FeedTunnel, ProductMorph, Marquee and the hero gradient canvas.

## v32: Lumio brand, editorial magazine landing, new dashboard
- New name **Lumio**. Mark: ink squircle, paper lens ring, lime light (`public/lumio-mark.svg`); app icons regenerated with sharp. Wordmark in Instrument Serif ("Lumio Serif", self-hosted from @fontsource).
- Landing is an editorial magazine on warm paper (`app/editorial.css`): masthead nav, hero "Every product deserves a cover." with a 3D cover that follows the cursor plus prints and stickers, serif ticker with velocity skew, `Issue` (pinned 3D magazine that opens page by page on scroll), `ContactSheet` (light box with film strips, grease-pencil QA circles that draw themselves), Behind the scenes (`StudioDemo`), Before/after, `Contents` (table of contents with floating photo preview), styles wall, compare, pricing, letters (FAQ), "next issue" cover CTA, giant wordmark footer.
- All photography comes from `components/home/media.js` (Pexels, free licence, labelled on the page). Swap ids there for Lumio's own generated shots.
- Dashboard rebuilt in Geist only: greeting, credit card with dial and refill time, three image action cards (new shoot, video, continue last shoot), totals, saved shoots shown as Lumio covers, video ads, engine status. All existing test ids kept.

## v33 (final): font and real-product photography
- Font is Plus Jakarta Sans everywhere (self-hosted, `public/fonts/PlusJakartaSans*.woff2`), including the logo wordmark, magazine covers and dashboard. No serif.
- Landing photography rebuilt around two unbranded product series so each story shows one real product: a cleansing-oil pump bottle on many studio sets (`OIL`) and a white tub held by one model (`TUB`). Before/after now pairs a product photo with a shot of the same product. Branded products (a luxury perfume, labelled bottles) were removed.

## v34: AI brain picker and attention motion
- AI brain (Studio > Engine menu, saved per browser as `lumio.brain`): Auto, DeepSeek V4 Flash (OpenRouter :free), GPT gpt-oss-120b (Groq free tier, then OpenRouter :free), Gemini (free tier), ChatGPT via Puter (visitor's own account, `gpt-6-luna`, runs in the browser). The chosen family goes first in `chain(task, brain)`, the other free models stay as fallbacks.
- New `/api/shoot/copy` (`lib/shared/copybrief.js`): after analysis the chosen brain rewrites the ad copy (masthead, title, tagline, kicker, benefits, badge) and 5 headlines; the brief shows "Ad copy by …" with click-to-copy headlines. Video scripts (`/api/script`) use the same brain.
- DeepSeek V4.1 Flash is paid on OpenRouter (no free tier), so it is not wired; V4 Flash :free is.
- Motion: live cover (dropping a photo in the hero puts the visitor's own product on the 3D cover), 3D gallery ring (scroll + drag with inertia + keyboard, floor reflection), drag-to-flip magazine pages, depth hover with glare on prints, covers, ad wall and dashboard cards (`components/fx/Tilt.js`).

## v35: two-line hero, card fan, numbers, phone in hand
- Hero cut to a pill, two lines ("One [photo chip] photo. / Every ad.") with a lime mark, one sentence and the composer. The photo chip cycles real product photos.
- `HeroFan`: seven cards fanned under the hero (real ad clips, a "100+ ads per shoot" card, a "5 free AI models" card, and the live cover in the middle that shows the visitor's own product). Fan spreads on scroll via `--spread`; entrance uses the independent `translate` property so it never fights the tilt transform.
- `Numbers`: big photo with stacked type, four honest product numbers that count up, and a moving chip rail.
- `PhoneInHand`: an illustrated hand holds a phone playing an ad, with six feature cards around it. These are product features, not testimonials (we do not invent reviews).

## v36: The method (3D product on stage) and split-text motion
- New section `#method` (components/home/Manifesto.js): four chapters scroll past a sticky three.js cleansing-oil bottle (components/home/Bottle3D.js) that changes pose with scroll: turn, full spin, QA scan ring, top view. Headlines start as outlines and fill with ink as you read, a lime rail tracks progress, a light beam sweeps between chapters, each chapter shows real photos of the same product series.
- Bottle3D: lazy three.js, paused off-screen, mobile uses no transmission, reduced motion renders one still pose, falls back to the product photo without WebGL.
- Section headings now split into letters (components/fx/split.js) that tumble in from blur and depth, scrubbed with scroll; intro paragraphs brighten word by word. Classes are tx-w / tx-c / tx-wd (sw is taken by colour swatches).
- Subtle paper grain over the landing.

## v37: real hand hero, real products across categories, calmer type, smoother scroll
- Hero: two columns. Copy and composer on the left, a real hand photo (Unsplash) reaching for a stack of real product shots on the right (earbuds, headphones, sneakers, fragrance, skincare, watch). The hand blends into the paper with multiply on its container (the section has a paper background because .hz isolates). Picking a photo puts "Your product" on the front card.
- media.js: px() takes Pexels ids (numbers) or Unsplash ids (strings); U holds the new product set. Gallery, contact sheet, contents, issue spreads, numbers, end cover and The method now use many categories.
- The method: the three.js bottle is gone. A sticky deck of real photos turns to the active chapter.
- Type scale reduced across the landing (hero 74px max, section heads 50px max).
- Smoothness: removed both fixed multiply grain overlays, the carousel box-reflect and filters, blur filters in scrubbed text and demo shots; Lenis lerp .12.

## v38: three cinematic scroll scenes
- Numbers (components/home/Numbers.js): pinned 3D cover-flow of full-bleed real product shots; each number counts up as its frame reaches the centre.
- Gallery (components/home/Tunnel.js): pinned fly-through, 16 real shots hung in depth; one CSS variable --p drives every transform and fade. Replaces the ring carousel.
- In the hand (components/home/PhoneInHand.js): a real hand holding a phone (Unsplash mockup). The screen rect was measured from the photo's pixels (left 33.2%, top 8.92%, 35.5% x 77%, 0.75deg). The scene starts tight on the screen and dollies out, the phone turns toward you, three reels switch with scroll and six feature cards fly in from depth. Mobile shows one card at a time.
- components/fx/pin.js: shared pinned-progress hook.

## v39: watermark remover (/cleanup) and its landing section
- lib/cleanup/core.js: pure JS, no WASM. detectImage ranks text/logo-like overlays (Sobel edges, box dilation, components, scored by border position, greyness, text shape). detectVideo samples 12 frames and keeps edges that persist while the picture moves (static overlays). maskFromBoxes keeps stroke pixels only. inpaint fills from the outside in (distance-weighted onion peel) plus light smoothing.
- lib/cleanup/media.js: frame-accurate video cleaning (seek per frame, ROI inpaint, WebCodecs H.264 via lib/engine/encode.js), original audio kept, first 60 s, max 1280 px. Images up to 2400 px, PNG out.
- components/Cleanup.js: upload or sample, suggested boxes (tap to toggle), brush add/erase, required rights checkbox, policy line, before/after slider, downloads. Nothing is uploaded.
- Landing #cleanup (components/home/CleanupPromo.js): live demos on a real Unsplash shot and a Pexels clip stamped with our own sample mark; falls back cleanly if media cannot be read.
- Tests: node tests/cleanup-core.mjs (detection rank 0, error 17.8 -> 1.4 on the watermark area), /tmp/chr/cu-e2e.mjs (image and video end to end, MP4 with audio).

## v40: AI watermark finding + AI rebuild + narrated guide video
- Detection: /api/cleanup/detect sends a 1024 px JPEG to the free vision chain with task "detect": Groq vision first (GROQ_VISION_MODEL, default qwen/qwen3.8-27b then llama-4-scout), then Gemini Flash-Lite, Cloudflare and OpenRouter free models. Returns boxes 0..1. Client merges them with the local detector (AI boxes first, tagged "AI"); in video the still-overlay box is also pre-picked.
- Rebuild: lib/cleanup/ai.js runs MI-GAN (Picsart AI Research, MIT, migan_pipeline_v2.onnx ~28 MB from Hugging Face, cached in Cache Storage) with ONNX Runtime Web 1.31.1 from jsDelivr, WebGPU when available, else WASM. Engine picker: "AI rebuild" or "Fast" (pure JS). Falls back to Fast if the model cannot load. Override the model URL with NEXT_PUBLIC_MIGAN_URL.
- Guide video: /cleanup/guide (noindex) renders a 1280x720 MP4 in the browser: real Pexels clips (Unsplash stills if a host blocks canvas access) stamped with our own sample mark, the real remover, Gemini TTS voice (one request, split by pauses), kinetic word-by-word captions, a soft pad music bed. Put the result at public/promo/remover-guide.mp4 (and a poster remover-guide.jpg) and the landing section shows it automatically.
- Tests: plumbing verified with a stand-in ONNX model with the same inputs/outputs (image, mask, result), mock Groq detection, mock (espeak) TTS and local footage. The real MI-GAN model, real Groq answers and real Pexels CORS need the live site.

## v41: agency refinement, shorter landing, WebGL hero
- Landing cut from 17 blocks to 8: nav, hero, In the feed, Capabilities, Selected work, Process, Start, footer. Removed: ticker, magazine issue, numbers reel, contact sheet, behind-the-scenes demo, watermark promo, before/after, contents, style wall, compare table, pricing (lives at /pricing), FAQ.
- Hero (components/home/HeroField.js): one instanced WebGL draw call of ~336 real product shots. Scroll drives a single uniform: galaxy -> photomosaic of one product photo (held) -> sphere of ads around the camera. Mouse parallax, depth fog to paper, pauses off-screen, fallback image without WebGL, reduced motion keeps it static.
- Nav: transparent at the top, condenses into a floating pill on scroll. Copy rewritten as a creative production studio; headlines pair heavy roman with light italic.
- Capabilities = The method rewritten: photography, UGC and models, video ads, retouch and cleanup (links to /cleanup).
- Final section: composer + the real-hand product deck (picked photo appears on the front card).
- gsap.ticker.lagSmoothing(0) so intros finish on time on slow devices.

## v42: WebGL scenes after the hero
- components/fx/gl.js: shared harness (renderer, resize, pause off-screen, dispose).
- Capabilities (components/home/LiquidDeck.js): one photo plane that melts into the next chapter's photo with an fbm liquid wipe and a lime seam, ripples under the cursor, tilts in 3D, bends and RGB-splits with scroll speed. Reads data-ch from the section.
- Selected work (components/home/Helix.js): 20 real shots on a double helix; scroll screws it up through the frame, photos bend with scroll speed, the photo facing you is named underneath.
- Process (components/home/ParticleMorph.js): 37k particles (14k on phones) sampled from three photos of the same product (still, on model, UGC; Unsplash fallback if a host blocks canvas access), matched by brightness rank so they swirl through depth into the next picture; cursor pushes them away. Steps on the left follow the scroll.
- Four WebGL canvases in total, each paused when off-screen.

## v43: hero + four tile scenes, nothing else
- v42's scenes were dropped (felt generic). Landing is now: nav, hero light field, How it works (Shatter), Capabilities (Billboard), Selected work (Ribbon), Every format (Carpet), clean Start with the composer, footer.
- Shatter: the product photo cracks into ~640 glass shards (one mesh, per-shard centroid/axis/random), drifts apart through depth, spins a full turn and lands as the ad photo. Three captions follow.
- Billboard: a 14x8 wall of tiles flips in a diagonal wave; front faces show the current capability photo, back faces the next (back uv mirrored per tile). Cursor raises a ripple.
- Ribbon: 34 shots on a Möbius loop (half twist) around the headline; the tile nearest the viewer is named.
- Carpet: 1440 tiles of ads to the horizon with rolling swells; the camera glides low and rises overhead with scroll; the cursor lifts a bump under it.
- All scenes share components/fx/gl.js (makeAtlas, ATLAS_GLSL, COVER_GLSL) and pause off-screen.

## v44: type system
- One family sitewide: Inter variable (OFL, opsz + wght, subset, public/fonts/Lumio-Inter.woff2), exposed as "Lumio Sans". Plus Jakarta Sans, Geist and Instrument Serif removed.
- app/type.css (loaded last) holds the scale: hero 72, section 48, page 36, h3 24, lead 18, body 16, small 14. Headings are weight 600, tracking -3/-2/-1% by size, line height about 1.1. No italics, no wide-tracked mono labels on the landing.
- Reference measured on capcut.com: Inter SemiBold, h1 72/79 -3%, h2 48/53, 40, 36, h3 26, body 16/14.
- Nav intro uses fromTo + clearProps (CSS transition on .magnetic froze the button 14 px up). Shatter photo sits right of the copy on desktop.

## v45: dark theme sitewide
- Tokens live in app/type.css (:root, loaded last): bg #0b0b0a, surfaces #161614 / #1d1d1a / #282824, text #f4f2ea, lime #d4ff3a. color-scheme: dark. Primary buttons are off-white with near-black text; lime is for accents.
- Hardcoded light colours in the four older stylesheets were converted declaration by declaration. The last light version is git tag light-v44.
- Scenes: components/fx/gl.js exports PAPER (raw sRGB fog colour); textures use NoColorSpace so photos show their true colours. Tiles get a hairline of light so dark photos keep an edge on black.

## v46: video templates
- `/templates`: twelve original templates (`lib/templates/list.js`), drawn in canvas 2D. The gallery, the editor preview and the MP4 export run the same `draw(S)` code. 9:16, 4:5 and 1:1.
- No CapCut or VEED templates: they offer no free template API and their material licences do not allow re-hosting.
- `lib/templates/kit.js` drawing helpers, `sound.js` synthesised tracks + beat detection for uploaded songs, `media.js` file opening, person cut-out and export, `captions.js` speech to timed words.
- Captions: `/api/transcribe` sends 16 kHz mono WAV (max 90 s) to Groq Whisper (`GROQ_API_KEY`, already used elsewhere). Without the key the visitor pastes a script.
- Behind You uses MediaPipe selfie segmentation from jsDelivr (Apache 2.0, about 6 MB, loaded on demand).
- Optional stock search: `/api/stock`, needs the free `PEXELS_API_KEY`. Without it the search is hidden.
- Landing: `components/home/TemplateWall.js`. A dropped photo re-edits the whole wall and travels to the editor through the IndexedDB handoff key `template`.
- Add a template: write a `draw` function, add an entry to `TEMPLATES`.

## v47: Auto Edit
- `/auto`: upload a talking video (max 3 minutes) and get captions, silence cuts, highlights, title, points and a look for one of 8 fields.
- Pipeline: `lib/auto/listen.js` (Groq Whisper; if the free quota is out, Whisper base runs in the browser through transformers.js, about 77 MB once) -> `/api/edit-plan` (free LLM chain: Groq gpt-oss, OpenRouter free models, Gemini) -> `lib/auto/edit.js` (pure timing: cuts, source/edit time mapping, re-timed words; `node tests/auto-edit.mjs`).
- `/api/edit-plan` modes: `plan` (field, title, name only if spoken, points, key words) and `caption` (same number of lines back in Roman Urdu, Urdu or English, so timing survives). Without any model `plainPlan` builds a plan from the words.
- Looks: `lib/templates/fields.js`, two per field, shared texts and points. The Islamic looks have no music.
- Landing: `components/home/AutoStory.js`.
- Open source studied: OpenCaptions (MIT), tscaps (editor AGPL, presets MIT). No code was copied.

## v48: renamed to Editside
- The product is now **Editside** everywhere a visitor sees a name: logo, titles, manifest, landing, dashboard covers, downloads, guide video. Mark file is `public/editside-mark.svg` (same artwork).
- Internal identifiers keep the old word on purpose: font family "Lumio Sans", `Lumio-Inter.woff2`, storage key `lumio.brain`, cache `lumio-models-v1`, event `lumio:product`. Changing the storage names would drop saved settings and force the models to download again.
- Only a quick web search was done for the name. Check the domain and trademark before launch.

## v49: animated captions for any video
- `/auto` opens in **Captions only** mode: the visitor's footage keeps its own shape, frame rate and sound; 24 styles in `lib/templates/capstyles.js` animate the words. The older field looks are one tap away under **Full design** (`/auto?mode=design`).
- Preview plays the visitor's own file, picture and sound together. With silence cuts on, it falls back to the audio clock in `components/usePlayer.js`.
- Export reads frames in order with mediabunny (MPL-2.0, `lib/templates/reader.js`) and only seeks a `<video>` when a file cannot be decoded that way. The voice is no longer sent through a compressor.
- If captions cannot be made, the video stays open and the words can be typed; they are spread over the speech.
- Recordings without a length in the header (browser WebM) get their real duration.
- Add a style: write a draw function with `lay()` and `put()`, then add one `C(...)` line to `STYLES`. Test Urdu too: joined scripts animate as whole words.
