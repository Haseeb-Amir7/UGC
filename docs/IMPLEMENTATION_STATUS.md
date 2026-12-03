# IMPLEMENTATION_STATUS.md

Last updated: 2 Dec 2026. Phase 1 (core pipeline) complete.

## Decisions applied (from review)

| Decision | Applied |
|---|---|
| JavaScript for Next.js frontend and API | Yes, no TypeScript files |
| Python only for AI, FFmpeg, media | Yes: worker only |
| English, Urdu, Hindi | Yes: scripts, voice, captions (RTL Nastaliq and Devanagari shaping) |
| Exclude license-restricted models | Yes: LTX-2, HunyuanVideo, FLUX dev/9B, XTTS, Wav2Lip not integrated |
| Hosted GPU optional, never require payment | Yes: no Modal code in Phase 1; HF Space adapter is off by default |
| No paid APIs or infrastructure | Yes |

## Status legend

- **Tested** = exercised end to end in this environment and verified by output.
- **Tested with mock** = our adapter code verified against a local stand-in server; the real service was not reachable from the build environment.
- **Not tested** = code exists, not executed.

## Features

| Feature | Status | Evidence |
|---|---|---|
| Product upload API (multipart, JPG/PNG/WebP magic-byte check, 15 MB limit, up to 5 images) | Tested | Valid uploads 201; missing image, non-image file, bad language, bad duration all rejected with 400 |
| Postgres schema + job queue (SKIP LOCKED, NOTIFY) | Tested | 10-job batch processed |
| Background removal (rembg isnet-general-use, CPU) + alpha passthrough + matte fallback | Tested | 3 products; transparent PNG skips segmentation |
| Brand palette extraction | Tested | Used for backgrounds and CTA |
| Template script writer (EN/UR/HI, 3 angles, short variants for 5 to 8 s) | Tested | All matrix jobs |
| LLM chain: Groq, OpenRouter, Ollama (OpenAI-compatible) with fallback, retries, JSON validation, language-script validation | Tested with mock | 429 on first provider then success on second; usage rows written |
| Script fit from measured TTS audio: LLM rewrite, speed up to 1.12x, try next direction, drop benefit scene, clear error | Tested | Mock rewrite path; real direction switching on Hindi 5 s |
| Kokoro-82M voice EN / HI, Urdu via Urdu phonemes + Hindi voice | Tested | Voice present in every scene window (QA) |
| espeak-ng voice fallback | Not tested in a job | Code path only |
| Procedural studio backgrounds | Tested | All matrix jobs |
| Cloudflare Workers AI backgrounds | Tested with mock | Response parsing, cover-fit, fallback |
| AI hero clip via HF ZeroGPU Space | Not tested (service unreachable here) | Compositing of a stand-in 704x1280 clip into a 1080x1920 ad is tested (`tests/test_hero_clip.py`) |
| Compositor: sub-pixel motion, contact shadow, wide-product fitting, CTA pill | Tested | Visual review of frames in all 3 aspects |
| Captions: ASS with libass shaping, product name kept whole, Latin runs in Urdu switched to Latin font | Tested | Visual review EN / UR / HI |
| Original procedural music + whooshes, voice ducking, loudness normalize to -14 LUFS | Tested | Audio QA levels |
| Single-pass H.264 encode (yuv420p, +faststart, AAC 48 kHz) | Tested | ffprobe |
| QA gate: validity, duration ±0.1 s, resolution, codec, audio present, full decode, A/V sync, voice in each window, product visible per scene (masked template match vs real cutout) | Tested | Caught 2 real bugs during development (wide product cropped; dark product false negative) |
| Content-addressed step cache; retry reuses completed steps | Tested | Retry logs show reused cutout, script, voice |
| Crash recovery (heartbeat, re-queue after 120 s, max 3 attempts) | Tested | Worker killed mid-render by OOM; job re-queued and completed on another worker |
| SSE live status (real events only) | Tested | Stream captured with curl |
| File serving with HTTP Range (video seeking), path traversal guard | Tested | 206 partial content; traversal 403 |
| Docker: one `docker compose up` runs Postgres, worker and web (Ubuntu 26.04 base, Python 3.13 via uv, locked deps, models baked in) | Tested | 4 ads (EN/UR/HI, all aspects) rendered inside containers, QA passed. The official `postgres:16` image could not be pulled in the build sandbox, so a local stand-in was used for that one service |
| Web UI: studio form, recent ads, detail page (player, progress, activity log, scenes, QA, provider calls), variants, providers page | Partly tested | Pages build and return 200; APIs they call are tested. **Not clicked through in a browser** (no browser available in the build environment) |

## Measured results (2 vCPU, 8 GB RAM, CPU only, no hosted providers)

Regression batch: 10 ads, 3 products, all 3 languages, all 3 durations, all 3 aspects, all 3 modes. **10/10 completed, 10/10 QA passed.**

| Metric | Value |
|---|---|
| Total time per ad (cold caches) | 10 s to 45 s, average 23.7 s |
| 10 s 9:16 ad | ~25 s (render ~22 s of that) |
| 5 s 1:1 ad, Fast mode | ~10 s |
| Retry with warm cache | ~8 s |
| Output size, 10 s 1080x1920 | ~4.4 MB (Balanced), ~11.6 MB (Best) |
| Worker peak RAM | ~2.5 GB |

## Known limitations

1. **No live hosted provider was tested.** The build environment's network blocks Groq, OpenRouter, Cloudflare and Hugging Face. Adapters are tested against local mocks. First run on your machine should confirm each key.
2. **Without an LLM key, scripts are generic templates.** English can lift one short benefit clause from the description; Urdu and Hindi templates do not include product-specific claims.
3. **Urdu voice** uses Kokoro's Hindi voices with Urdu phonemes. Spoken Urdu and Hindi share phonology so it is intelligible, but native Urdu listeners should review it.
4. **No AI presenter or lip-sync yet** (Phase 3). No hand-to-product shots.
5. **Composited motion is template-based** (4 scene templates). It is clean and product-accurate but not as dynamic as real UGC footage.
6. **Test products are synthetic images** generated by `scripts/make_fixtures.py`. Real product photos need testing, especially reflective or transparent packaging.
7. Running 2 workers on 8 GB RAM triggered an out-of-memory kill. One worker per ~3 GB.

## Next (Phase 2 candidates)

- Verify Groq / OpenRouter / Cloudflare / one Wan 2.2 Space with real keys on your machine.
- Storyboard editor: edit a line or on-screen label, re-render only that scene.
- More motion templates per angle; brand logo upload for the CTA.
- Then AI presenters (MuseTalk, MIT) on optional free GPU.
