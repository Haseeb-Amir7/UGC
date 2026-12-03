# One Dockerfile, two targets: `worker` (Python, FFmpeg, models) and `web` (Next.js).
# Everything runs on CPU. No GPU, no paid service.

# ---------------------------------------------------------------- worker
FROM ubuntu:26.04 AS worker
ENV DEBIAN_FRONTEND=noninteractive PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-venv ffmpeg espeak-ng fonts-noto-core fonts-noto-extra ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY services/worker/requirements.lock services/worker/requirements.lock
# Ubuntu 26.04 ships Python 3.14; the ONNX voice model supports up to 3.13, so uv installs a 3.13 runtime.
RUN python3 -m venv /opt/uv && /opt/uv/bin/pip install --no-cache-dir uv \
    && /opt/uv/bin/uv venv --python 3.13 /opt/venv \
    && /opt/uv/bin/uv pip install --python /opt/venv/bin/python --no-cache -r services/worker/requirements.lock
# Model weights baked into the image (open licenses: Kokoro Apache 2.0, ISNet via rembg)
RUN mkdir -p /opt/models/u2net \
    && curl -fsSL -o /opt/models/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx \
    && curl -fsSL -o /opt/models/voices-v1.0.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin \
    && curl -fsSL -o /opt/models/u2net/isnet-general-use.onnx https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx
ENV MODELS_DIR=/opt/models U2NET_HOME=/opt/models/u2net STORAGE_DIR=/data/storage
COPY db db
COPY services/worker services/worker
WORKDIR /app/services/worker
CMD ["/opt/venv/bin/python", "-m", "ugc_worker.main"]

# ---------------------------------------------------------------- web
FROM ubuntu:26.04 AS web
ENV DEBIAN_FRONTEND=noninteractive NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends nodejs npm ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/web ./
RUN npx next build
ENV STORAGE_DIR=/data/storage NODE_ENV=production
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000", "-H", "0.0.0.0"]
