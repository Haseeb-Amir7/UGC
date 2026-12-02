"""Runtime configuration. Every external provider is optional."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]          # repo root
WORKER_DIR = Path(__file__).resolve().parents[1]


def _env(name, default=None):
    v = os.environ.get(name)
    return v if v not in (None, "") else default


def load_dotenv():
    """Minimal .env loader (repo root), so the worker needs no extra dependency."""
    p = ROOT / ".env"
    if not p.exists():
        return
    for line in p.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_dotenv()

DATABASE_URL = _env("DATABASE_URL", "postgresql://ugc:ugc@localhost:5432/ugc")
STORAGE_DIR = Path(_env("STORAGE_DIR", str(ROOT / "storage"))).resolve()
MODELS_DIR = Path(_env("MODELS_DIR", str(WORKER_DIR / "models"))).resolve()

# LLM providers (OpenAI-compatible). Leave keys empty to skip a provider.
GROQ_API_KEY = _env("GROQ_API_KEY")
GROQ_MODEL = _env("GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_BASE_URL = _env("GROQ_BASE_URL", "https://api.groq.com/openai/v1")

OPENROUTER_API_KEY = _env("OPENROUTER_API_KEY")
OPENROUTER_MODELS = [m.strip() for m in _env("OPENROUTER_MODELS", "openrouter/free").split(",") if m.strip()]
OPENROUTER_BASE_URL = _env("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")

OLLAMA_BASE_URL = _env("OLLAMA_BASE_URL")              # e.g. http://localhost:11434/v1
OLLAMA_MODEL = _env("OLLAMA_MODEL", "qwen3:4b")

# Image generation (backgrounds only; product pixels are never generated)
CLOUDFLARE_ACCOUNT_ID = _env("CLOUDFLARE_ACCOUNT_ID")
CLOUDFLARE_API_TOKEN = _env("CLOUDFLARE_API_TOKEN")
CLOUDFLARE_BASE_URL = _env("CLOUDFLARE_BASE_URL", "https://api.cloudflare.com/client/v4")
CLOUDFLARE_IMAGE_MODEL = _env("CLOUDFLARE_IMAGE_MODEL", "@cf/black-forest-labs/flux-1-schnell")

# Optional AI video via a Hugging Face Gradio Space (free ZeroGPU quota). Off unless set.
HF_TOKEN = _env("HF_TOKEN")
HF_VIDEO_SPACE = _env("HF_VIDEO_SPACE")                # e.g. owner/space-name
HF_VIDEO_API_NAME = _env("HF_VIDEO_API_NAME", "/generate_video")

HTTP_TIMEOUT_S = float(_env("HTTP_TIMEOUT_S", "60"))
VIDEO_TIMEOUT_S = float(_env("VIDEO_TIMEOUT_S", "600"))
WORKER_ID = _env("WORKER_ID", f"worker-{os.getpid()}")
FPS = int(_env("RENDER_FPS", "30"))
