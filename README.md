# UGC Ad Studio

Product-first AI UGC ad generator. Upload a product photo, get a real, playable 5, 8 or 10 second MP4 ad in English, Urdu or Hindi, in 9:16, 1:1 or 16:9. Zero paid services: every hosted AI provider is optional, and the app produces complete ads with none configured.

```
Product upload ─► AI script ─► Voiceover ─► Visuals ─► FFmpeg render ─► QA ─► MP4
 (Next.js API)   (LLM chain or    (Kokoro,     (real product   (one encode,    (ffprobe, decode,
                  template)        CPU)         cutout + motion) captions+audio)  product visible)
```

## Stack

| Part | Tech |
|---|---|
| Web app + API | Next.js 16 (App Router, **JavaScript**), `pg` |
| Database + job queue | PostgreSQL (`FOR UPDATE SKIP LOCKED`, `LISTEN/NOTIFY`), local or free Neon |
| Worker (AI + media only) | Python 3.11+: OpenCV, rembg, Kokoro-82M (ONNX), FFmpeg |
| Live status | Server-Sent Events streaming real `job_events` rows |

## Run it (Windows, Mac or Linux): Docker, CPU only

1. Install **Docker Desktop** (free): https://www.docker.com/products/docker-desktop/ and start it.
2. In the repo folder run:

```powershell
docker compose up -d --build
```

3. Open http://localhost:3000

The first build downloads about 3 GB and takes 10 to 20 minutes. After that it starts in seconds.
Stop with `docker compose down`. Your ads are kept in a Docker volume.
Optional free API keys: copy `.env.example` to `.env`, fill keys, then `docker compose up -d` again.
Needs about 3 GB free RAM. No graphics card is used.

## Manual setup (Linux / Mac, without Docker)

Requirements: Node 20+, Python 3.11+, FFmpeg built with libass, `espeak-ng`, Noto fonts (Noto Sans, Noto Nastaliq Urdu, Noto Sans Devanagari), PostgreSQL.

```bash
# Ubuntu/Debian system packages
sudo apt install ffmpeg espeak-ng fonts-noto-core fonts-noto-extra
docker compose up -d            # or put a free Neon URL in .env as DATABASE_URL
./scripts/setup.sh              # venv, model weights, npm install, schema

# two terminals
cd apps/web && npm run dev                                   # http://localhost:3000
cd services/worker && .venv/bin/python -m ugc_worker.main    # background worker
```

Optional free providers go in `.env` (see `.env.example`): Groq and OpenRouter for scripts, Cloudflare Workers AI for scene backgrounds, a Hugging Face ZeroGPU Space for an AI hero clip.

## Repo layout

```
apps/web/                Next.js UI + API routes (JS)
services/worker/         Python worker
  ugc_worker/pipeline.py   orchestrator (cached, resumable steps)
  ugc_worker/providers/    LLM chain, optional AI video adapter
  ugc_worker/render.py     compositor + single-pass FFmpeg encode
  ugc_worker/qa.py         export checks
  tests/                   mock providers, hero-clip path test
db/schema.sql            tables + queue
docs/                    research, architecture, registry, status
fixtures/                synthetic test products
```

## Hardware notes

One worker uses up to ~2.5 GB RAM while running. On a 2 vCPU machine a 10 s 9:16 ad renders in ~25 s. Run additional workers only if each has ~3 GB available.

See `docs/IMPLEMENTATION_STATUS.md` for what is tested and what is not.
