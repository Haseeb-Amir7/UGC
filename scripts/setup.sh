#!/usr/bin/env bash
# One-time setup: Python worker env, model weights, web dependencies, database schema.
# Requires: Python 3.11+, Node 20+, FFmpeg (with libass), espeak-ng, Postgres (docker compose up -d or Neon).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
[ -f .env ] || cp .env.example .env

echo "== Python worker"
cd services/worker
python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
mkdir -p models
if [ ! -f models/kokoro-v1.0.onnx ]; then
  echo "== Downloading Kokoro-82M (Apache 2.0) ~330 MB"
  curl -L -o models/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
  curl -L -o models/voices-v1.0.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
fi
echo "== Background-removal model downloads automatically on first job (~180 MB)"
cd "$ROOT/apps/web"
echo "== Web dependencies"
npm install
npm run db:migrate
echo "Done. Run:  (1) cd apps/web && npm run dev   (2) cd services/worker && .venv/bin/python -m ugc_worker.main"
