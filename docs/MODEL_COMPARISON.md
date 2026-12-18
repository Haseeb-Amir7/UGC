# MODEL_COMPARISON.md

Researched 2 Dec 2026. Column "Verified" means the license or spec was confirmed against a current source in this research pass. "Re-verify" means it comes from prior knowledge and must be checked against the repo LICENSE file before production.

Legend: ✅ selected  ◐ conditional / fallback  ✗ excluded

---

## 1. LLMs (marketing intelligence)

We do not self-host LLMs in this phase. Choice is about which **hosted free endpoints** serve which **open-weight families**.

| Family | Current open release (late 2026) | License | Free hosted access | Role | Status |
|---|---|---|---|---|---|
| Qwen | Qwen3.8-27B (Apache 2.0); larger Qwen3.8 MoE under custom license | Apache 2.0 for 27B (verified) | Groq free | Creative scripts, scene planning JSON, multilingual | ✅ primary |
| OpenAI gpt-oss | 20B, 120B | Apache 2.0 (re-verify) | Groq free | Structured JSON, critique pass | ✅ |
| DeepSeek | V4 / V4.1-Flash (MIT) | MIT (verified) | OpenRouter (varies), paid APIs | Fallback creative model | ◐ |
| Llama | Llama 3.3 70B, Llama 4 Scout | Llama community license (re-verify) | Groq free | Fallback | ◐ |
| Gemma | Gemma 4 | Gemma terms (re-verify) | OpenRouter `:free`, Cloudflare | Fast classification, fallback | ◐ |
| Mistral | Mistral Small family | Apache 2.0 (re-verify) | Limited free hosting | Fallback | ◐ |
| Phi | Phi-4 family | MIT (re-verify) | Local via Ollama | Offline dev fallback | ◐ |

### Task routing (smallest model that does the job)

| Task | Model class | Why |
|---|---|---|
| Input validation, category detection, language detection | ~8B to 20B (gpt-oss-20b, Gemma) | Cheap, fast, simple classification |
| Product understanding from page text and image captions | ~27B to 70B | Needs reasoning about benefits vs features |
| Creative directions + hooks (3 to 7 angles) | Strongest available free (Qwen 27B / gpt-oss-120b) | Quality matters most here |
| Scene plan (strict JSON schema) | gpt-oss / Qwen with JSON mode | Reliable schema adherence |
| Script fit check | **Not an LLM.** Deterministic word count + measured TTS duration | Accuracy, zero cost |
| Rewrite to fit duration | ~20B to 27B | Short constrained edit |

---

## 2. Image generation and editing

| Model | Params | License | Strengths | Weakness for us | Free hosted | Status |
|---|---|---|---|---|---|---|
| FLUX.2 klein 4B | 4B | Apache 2.0 (verified) | Sub-second, text-to-image + single and multi-reference editing in one checkpoint, ~8GB VRAM | Smaller model, less detail than 9B/dev | Modal (our worker), Vercel/BFL APIs paid | ✅ primary gen |
| FLUX.2 klein 9B / FLUX.2 dev | 9B / larger | FLUX Non-Commercial (verified) | Higher quality | Cannot ship commercially | Cloudflare hosts it (paid terms differ) | ✗ |
| FLUX.1 schnell | 12B | Apache 2.0 (re-verify) | Fast, widely hosted | Older, weaker realism | Cloudflare Workers AI free | ◐ fallback |
| Qwen-Image-Edit-2511 | 20B | Apache 2.0 (verified) | Multi-image input, identity and product consistency, strong text rendering for packaging | Heavy (20B), slow on free tier | ZeroGPU Spaces | ✅ product-in-scene |
| SDXL | 3.5B | CreativeML OpenRAIL++-M (re-verify) | Huge LoRA ecosystem, cheap | Dated realism | Cloudflare free | ◐ |
| SD 3.5 | 2.5B to 8B | Stability Community License, revenue gated (re-verify) | Good prompt adherence | License gate | Limited | ◐ manual only |

**Product fidelity rule:** generated images are used for **backgrounds and creators only**. The product layer is always the user's real photo (cutout), composited on top, or passed as a reference to an edit model and then **verified** by similarity score. If similarity drops below threshold, fall back to 2D compositing.

---

## 3. Video generation

| Model | License | Max native res | Length | VRAM (practical) | Modes | Speed | Free hosted | Status |
|---|---|---|---|---|---|---|---|---|
| Wan 2.2 TI2V-5B | Apache 2.0 (verified) | 720p (1280x704 / 704x1280) @ 24fps | ~5s | 24GB native; ~8GB with ComfyUI offload | T2V + I2V hybrid | Among fastest 720p open models | ZeroGPU Space, Modal | ✅ primary I2V |
| Wan 2.2 I2V-A14B / T2V-A14B | Apache 2.0 | 480p and 720p | ~5s | 80GB (or ~20GB with NVFP4 on RTX 5090) | I2V, T2V (MoE) | Slow | ZeroGPU Spaces | ◐ "Best quality" mode |
| Wan 2.2 S2V-14B | Apache 2.0 | 480p, 720p | Audio driven | 80GB class | Speech-to-video presenter | Slow | ZeroGPU Spaces | ◐ avatar option |
| LTX-2.x (2.3 / 2.5) | LTX-2 Community License: free under $10M revenue (verified) | Up to native 4K, 50fps (2.3, 22B) | ~10s clips | High for 22B; distilled 8-step variant | T2V, I2V, synchronized audio | Very fast | LTX API (paid), Spaces | ◐ license gated |
| HunyuanVideo 1.5 | Tencent Hunyuan Community: excludes EU, UK, South Korea (verified) | 480p / 720p native, 1080p via SR | 5 to 10s (121 frames) | 14GB with offload | T2V, I2V | Moderate | Spaces | ✗ default, manual + region gated |
| Mochi 1 | Apache 2.0 (verified) | 480p | ~5s | Lower than Hunyuan original | T2V | Slow | Few | ◐ fallback |
| CogVideoX (2B / 5B) | 2B Apache 2.0; 5B CogVideoX License (re-verify) | 720x480 | ~6s | 12 to 24GB | T2V, I2V | Moderate | Spaces | ◐ fallback |

### Honest resolution policy

No free model above produces native 1080p in practice for us. Exported files carry metadata:

```json
{ "source_resolution": "704x1280", "export_resolution": "1080x1920", "upscaled": true, "upscaler": "lanczos" }
```

Composited scenes (product cutout + motion templates) **are** native 1080p because they are rendered at output resolution. The UI labels each scene's true source.

Upscaling options: FFmpeg Lanczos (CPU, default), Real-ESRGAN video (BSD-3, GPU, "Best" mode only).

---

## 4. AI presenter and lip-sync

| Model | Code license | Weights | Approach | Res | Speed | VRAM | Status |
|---|---|---|---|---|---|---|---|
| MuseTalk 1.5 | MIT (verified) | Free for commercial use (verified). Dependencies (whisper, VAE, dwpose, S3FD) carry their own licenses | Mouth inpainting on existing video | 256x256 face region | 30fps+ on V100 | ~6 to 8GB | ✅ primary |
| LatentSync 1.5 / 1.6 | Apache 2.0 (code) | Weights reported as OpenRAIL++ (re-verify) | Audio-conditioned latent diffusion | 256 (1.5) / 512 (1.6) | ~12 / ~6 fps on 4090 | 8 to 10GB / ~18GB | ◐ quality fallback |
| Wan 2.2 S2V-14B | Apache 2.0 | Apache 2.0 | Generates full presenter video from image + audio | 720p | Slow | 80GB class | ◐ "Best" mode |
| LivePortrait | MIT (code) | Depends on InsightFace models, which are non-commercial (re-verify) | Portrait animation | Good | Fast | Moderate | ✗ until face detector swapped |
| SadTalker | Apache 2.0 (re-verify) | Mixed | 3DMM single-image talking head | Low | Moderate | Moderate | ◐ legacy fallback |
| Wav2Lip | No license file (verified) | Research only | Mouth replacement | Low | Fast | Low | ✗ |

**Presenter pipeline (recommended):**
1. Generate an original fictional creator portrait (FLUX.2 klein 4B), stored as a reusable "Creator" asset with fixed seed and reference image.
2. Animate 2 to 3s of idle motion with Wan 2.2 TI2V-5B (I2V from portrait).
3. Lip-sync the voiceover onto that clip with MuseTalk.
4. If any step fails or quota is out: presenter scene degrades to a still portrait with subtle push-in and captions. The ad still ships.

---

## 5. Voice

| Model | License | Langs | Cloning | Hardware | Quality | Status |
|---|---|---|---|---|---|---|
| Kokoro-82M | Apache 2.0 code and weights (verified) | ~8 | No (54 fixed voices) | CPU | High for size | ✅ default |
| Qwen3-TTS 0.6B / 1.7B | Apache 2.0 (verified) | 10 | Yes (3s) | GPU 4 to 8GB | High, streaming | ✅ multilingual / premium |
| Chatterbox (+ Multilingual, Turbo) | MIT per vendor (verified) | 23+ | Yes | GPU | Very high | ◐ blocked until maintenance status confirmed |
| Piper | GPL-3.0 codebase now (verified); voice licenses vary | Many | No | CPU (Raspberry Pi capable) | Medium | ◐ isolated process fallback |
| CosyVoice 2/3 | Custom (re-verify) | Many | Yes | GPU | High | ◐ research |
| XTTS v2 | CPML non-commercial (verified) | 17 | Yes | GPU | High | ✗ |

Cloning features are **off by default** and gated behind explicit consent capture.

---

## 6. Processing

| Tool | Use | Decision |
|---|---|---|
| FFmpeg | All decode, filter graphs, final encode, loudness, subtitles burn-in | ✅ core |
| ffprobe | QA probes | ✅ |
| OpenCV | Product visibility check, frame sampling, safe-area detection | ✅ |
| MoviePy | Not used in render path (re-encodes, slow). Allowed for prototyping only | ✗ production |
| PyAV | Optional, frame-accurate reads when needed | ◐ |

---

## 7. Competitor workflow notes (input to product design)

| Platform | Known strength | Gap we can target |
|---|---|---|
| Arcads | Large library of natural-looking actors; strongest for script-to-talking-head testimonials | Product rarely interacts with the actor; price is high for testing volume |
| Creatify | URL-to-video e-commerce automation, many formats | Generic template feel, limited scene-level control |
| MakeUGC | Low cost, simple script-to-video flow | Thin editing tools, extra costs for B-roll and music |
| HeyGen | Avatar quality, translation | Avatar-first, not product-first |
| Runway / Kling | Raw generation quality | Not an ad workflow; no script, product fidelity or QA layer |

Our wedge: **product-first fidelity, scene-level control, honest status, and duration-correct scripts**, built on swappable models.
