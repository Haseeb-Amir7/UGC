# FREE_AI_STACK.md

Status: Phase 1 implemented (see IMPLEMENTATION_STATUS.md). Researched 2 Dec 2026.

**Phase 1 decisions:** license-gated models (LTX-2, HunyuanVideo) are excluded until commercial terms are verified. Modal and every hosted GPU provider are optional and never require billing; Phase 1 ships no Modal code. Implemented free providers: Groq, OpenRouter, Ollama (LLM), Cloudflare Workers AI (backgrounds), HF ZeroGPU Space (optional hero clip), plus always-on local Kokoro, rembg, procedural visuals and FFmpeg.
Constraint for this phase: **no local GPU, zero mandatory paid services.**

---

## 1. The core finding

Free inference is plentiful for **text** and adequate for **images and voice**, but **AI video is severely rationed** on free tiers.

| Resource | Free capacity (Dec 2026) | What it means for us |
|---|---|---|
| LLM (Groq free) | ~1,000 requests/day per model, 30 RPM, token caps per minute and day | Effectively unlimited for scripting and planning |
| LLM (OpenRouter `:free`) | 20 RPM, 50 requests/day (1,000/day after a one-time $10 credit purchase, optional) | Good secondary fallback |
| Cloudflare Workers AI | 10,000 neurons/day, includes FLUX.1 schnell and FLUX.2 models | Small but reliable image fallback |
| HF ZeroGPU (free account) | ~5 GPU-minutes/day per account, plus a request cap | Roughly 2 to 4 short AI video clips per day |
| Modal (Starter credits) | ~$30/month recurring credit | Our own serverless GPU worker, best "free self-host" option |
| Kaggle notebooks | ~30 GPU-hours/week, 2x T4 | Batch experiments and model evaluation only, not production serving |
| CPU (local / any server) | Unlimited | FFmpeg, Kokoro TTS, background removal, compositing |

**Design consequence:** the pipeline must produce a complete, playable, native 1080p ad **without any AI video model**. AI video is an enhancement applied to the one or two scenes where it adds the most value (usually the hook), never a hard dependency.

---

## 2. Selected stack (development phase)

### 2.1 Always-available tier (CPU, $0, no quotas)

| Function | Tool | License | Notes |
|---|---|---|---|
| Video assembly, encoding, QA probes | FFmpeg + ffprobe | LGPL/GPL (build dependent) | Single-pass filter graph, one final encode |
| Frame analysis, product visibility check | OpenCV | Apache 2.0 | Feature matching against product cutout |
| Product background removal | BiRefNet or rembg (U2Net/ISNet) | MIT / Apache 2.0 (re-verify per checkpoint) | Preserves real product pixels |
| Voiceover | Kokoro-82M | Apache 2.0 (code and weights) | Runs on CPU, 54 voices, ~8 languages |
| Word timing for captions | faster-whisper (small) forced alignment | MIT | Used when TTS does not return timestamps |
| Motion design | Template engine (our code) on FFmpeg | Ours | Push-ins, parallax, product spins from cutouts, kinetic captions |

### 2.2 Free hosted tier (quota limited)

| Engine | Primary | Fallback 1 | Fallback 2 |
|---|---|---|---|
| LLM | Groq free (Qwen 27B class, gpt-oss-120b, Llama 3.3 70B) | OpenRouter `:free` with models array | Cloudflare Workers AI small model, then local Ollama in dev |
| Image gen (scenes, creators) | FLUX.2 klein 4B on Modal | Cloudflare Workers AI (FLUX.1 schnell) | HF ZeroGPU Space via gradio_client |
| Product-in-scene editing | Qwen-Image-Edit-2511 via ZeroGPU Space | FLUX.2 klein 4B multi-reference | Pure 2D compositing (always works) |
| Image to video | Wan 2.2 TI2V-5B on Modal | Wan 2.2 TI2V-5B ZeroGPU Space | LTX-2.x (license gated, see below), then composited motion |
| Lip-sync | MuseTalk 1.5 on Modal | LatentSync 1.5 | Voiceover over B-roll layout (no presenter face) |
| Voice (multilingual / premium) | Qwen3-TTS 1.7B on Modal | Kokoro on CPU | Piper as isolated process |

### 2.3 Excluded from default routing

| Model | Reason |
|---|---|
| HunyuanVideo / HunyuanVideo 1.5 | License territory excludes EU, UK and South Korea. A global SaaS cannot route those users to it. Manual-only, region-gated. |
| FLUX.1 dev, FLUX.2 dev, FLUX.2 klein 9B | Non-commercial license |
| Wav2Lip | Repository has no license file, so no commercial grant |
| XTTS v2 | Coqui Public Model License, non-commercial |
| F5-TTS, Fish Audio S2, Voxtral TTS weights | Non-commercial or research licenses |
| Any voice cloning of real people | Policy: original fictional creators and stock voices only, cloning only with documented consent |

---

## 3. Licence-gated but usable

| Model | Condition | Decision |
|---|---|---|
| LTX-2 / 2.3 / 2.5 | Free for companies under $10M annual revenue; above that a paid commercial license is required | Allowed while under threshold. Registry flag `license_gate: revenue_10m`. Best speed and native audio. |
| Stable Diffusion 3.5 | Stability Community License, revenue gated (re-verify threshold) | Optional, not default |
| Llama models | Llama community license (re-verify current version) | Allowed via hosted providers |
| Gemma | Gemma terms of use | Allowed via hosted providers |

---

## 4. Daily capacity estimate (single dev account, all free)

Assumptions: 10 second ad, 4 scenes, AI video used for 1 scene only.

| Step | Cost per ad | Free daily ceiling | Ads/day limited by |
|---|---|---|---|
| Scripts + scene plan (3 directions) | ~4 LLM calls | ~1,000 calls on Groq | Not a bottleneck |
| Scene images | 2 to 4 images | Workers AI + Modal credit | ~20 to 40 ads |
| AI hero clip (5s, 720p) | 1 clip | ZeroGPU ~2 to 4 clips, Modal adds more | **~2 to 4 ads (ZeroGPU only); more with Modal credit** |
| Voice | Kokoro on CPU | Unlimited | Not a bottleneck |
| Assembly + encode | CPU, a few seconds | Unlimited | Not a bottleneck |

Composited-only ads (no AI video): effectively unlimited.

These are estimates. Real numbers are measured in Phase 1 and written to `IMPLEMENTATION_STATUS.md`.

---

## 5. Setup requirements (free accounts)

| Service | Needed for | Card required? |
|---|---|---|
| Groq | Primary LLM | No |
| OpenRouter | LLM fallback | No (for 50/day tier) |
| Cloudflare | Workers AI image fallback, R2 storage | No for free tier |
| Hugging Face | ZeroGPU Spaces, model downloads | No |
| Modal | Our own GPU worker | Verify at signup |
| Neon | Postgres (jobs, projects) | No |

All keys live in `.env`; every provider is optional. The app boots and produces composited ads with **zero keys configured**, using CPU-only paths and a local Ollama LLM.

---

## 6. Known risks

- Free quotas change without notice. The registry reads limits from config, not code, and health checks detect 429 patterns.
- Free OpenRouter models rotate out frequently; never hardcode a single `:free` model ID.
- ZeroGPU Spaces are third-party apps that can change their API signature or go offline. Each Space adapter is pinned and contract-tested daily.
- Some sources report the Chatterbox TTS project was retired in Aug 2026, while the vendor page still lists it as MIT. Not selected until resolved.
- Piper's codebase moved to GPL-3.0. Run it only as a separate process, never linked into our code.
