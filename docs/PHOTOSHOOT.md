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
