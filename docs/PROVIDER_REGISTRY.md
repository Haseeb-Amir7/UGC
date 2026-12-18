# PROVIDER_REGISTRY.md

> **Update 3 Dec 2026:** Phase 1.5 implements a simplified chain in `lib/server/` (script: Groq → OpenRouter → templates; voice: Gemini TTS → upload → none; backgrounds: Cloudflare → procedural). The full registry below is the target design.


How every AI capability is registered, selected, health-checked and replaced. No application code calls a model SDK directly; it calls an **engine**, which asks the **router** for a provider.

---

## 1. Concepts

| Concept | Meaning |
|---|---|
| Engine | Capability boundary: `llm`, `image`, `image_edit`, `video`, `voice`, `lipsync`, `upscale`, `bg_removal` |
| Provider | Where inference runs: `groq`, `openrouter`, `cloudflare`, `hf_zerogpu`, `modal`, `local_cpu`, `ollama` |
| Model | A specific checkpoint on a provider: `modal:wan2.2-ti2v-5b`, `groq:qwen3.8-27b` |
| Adapter | Python class implementing the engine interface for one provider + model |
| Capability metadata | Static facts about a model (resolution, duration, license) used by the router |
| Health state | Live facts (latency, error rate, quota left, queue depth) |

---

## 2. Registry file (config, not code)

`registry/models.yaml` (excerpt):

```yaml
- id: modal:wan2.2-ti2v-5b
  engine: video
  provider: modal
  adapter: adapters.video.wan22_modal.Wan22TI2V
  capabilities:
    modes: [i2v, t2v]
    native_resolutions: ["1280x704", "704x1280"]
    fps: 24
    max_seconds: 5
    audio: false
  quality_tier: balanced      # fast | balanced | best
  est_latency_s: { p50: 90, p95: 240 }
  cost_class: free_credit     # free | free_quota | free_credit | paid
  license:
    id: apache-2.0
    commercial: true
    gate: null
  limits:
    concurrency: 1
    timeout_s: 420
  enabled: true

- id: hf_zerogpu:wan2.2-ti2v-5b-space
  engine: video
  provider: hf_zerogpu
  adapter: adapters.video.gradio_space.GradioSpaceVideo
  space: "<pinned-space-id>@<pinned-revision>"
  capabilities: { modes: [i2v, t2v], native_resolutions: ["1280x704","704x1280"], fps: 24, max_seconds: 5 }
  quality_tier: balanced
  cost_class: free_quota
  quota: { unit: gpu_seconds, daily: 300, resets: rolling_24h }
  license: { id: apache-2.0, commercial: true, gate: null }
  limits: { concurrency: 1, timeout_s: 600 }

- id: ltx:ltx-2.3-distilled
  engine: video
  license: { id: ltx-2-community, commercial: true, gate: revenue_under_10m_usd }
  enabled: false              # opt-in via env LICENSE_ACK_LTX=1

- id: hunyuan:video-1.5
  engine: video
  license: { id: tencent-hunyuan-community, commercial: true, gate: region_excludes_eu_uk_kr }
  enabled: false
  routing: manual_only
```

Rules:
- A model with a `license.gate` is never auto-selected unless the gate is acknowledged in config.
- `commercial: false` models cannot be enabled in production builds (CI check).

---

## 3. Engine interface (Python, worker side)

```python
class VideoEngine(Protocol):
    async def generate(self, req: VideoRequest, ctx: JobContext) -> VideoResult: ...

@dataclass
class VideoRequest:
    mode: Literal["i2v", "t2v"]
    prompt: str
    image_ref: AssetRef | None
    seconds: float
    aspect: Literal["9:16", "16:9", "1:1"]
    seed: int | None

@dataclass
class VideoResult:
    asset: AssetRef
    source_resolution: str
    fps: float
    seconds: float
    model_id: str
    provider_job_id: str | None
    usage: Usage           # gpu_seconds, tokens, credits
```

Every adapter must:
1. Report real status transitions through `ctx.report(stage, detail)` (e.g. provider queue position if the provider exposes it).
2. Respect `ctx.deadline` and cancel upstream when possible.
3. Raise typed errors: `QuotaExceeded`, `ProviderUnavailable`, `Timeout`, `InvalidOutput`, `ContentRejected`.

---

## 4. Router

### 4.1 Auto mode scoring

Candidates = enabled models for the engine whose capabilities satisfy the request (mode, aspect, duration) and whose license gate passes. Then:

```
score = w_quality * quality(tier, preference)
      + w_speed   * (1 / est_latency_p50)
      + w_health  * success_rate_1h
      + w_quota   * quota_remaining_ratio
      - penalty   * consecutive_failures
```

Weights come from the user preference:

| Preference | w_quality | w_speed | Notes |
|---|---|---|---|
| Fast | 0.2 | 0.6 | Prefers composited motion over AI video if AI p50 > 60s |
| Balanced | 0.45 | 0.35 | Default |
| Best Available Quality | 0.7 | 0.1 | Allows A14B / S2V models, longer waits |

The router returns an **ordered fallback chain**, not one model. The engine walks the chain on typed errors.

### 4.2 Manual mode

User picks engine + model. The router still validates capability and license, and shows the predicted wait. If the chosen model fails, the user is asked whether to fall back; manual choices are never silently swapped.

### 4.3 Never-promise rule

The UI shows only what the selected chain can actually deliver: native resolution, max clip length, and a latency range from measured p50/p95, not marketing numbers.

---

## 5. Health checks

| Check | Frequency | Method |
|---|---|---|
| LLM liveness | 5 min | 1-token completion |
| Image | 15 min | Tiny 256px generation (only on providers where it is cheap) |
| Video / lip-sync | Passive | Derived from real job outcomes; no synthetic GPU burns |
| Gradio Space contract | Daily | `view_api()` signature hash compared to pinned hash |
| Quota | Per call | Parse provider headers (`X-RateLimit-*`, Groq limits, OpenRouter `/api/v1/key`) |

Circuit breaker per model: open after 3 consecutive failures or error rate > 50% over 10 calls; half-open after 5 min.

---

## 6. Retry and timeout policy

| Error | Action |
|---|---|
| 429 / QuotaExceeded | Do not retry same model. Next in chain. Mark quota exhausted until reset time. |
| 5xx / network | Retry same model up to 2x with jittered backoff (2s, 6s), then next in chain |
| Timeout | Cancel upstream, next in chain |
| InvalidOutput (wrong res, empty file, NSFW filter) | Next in chain, log sample |
| ContentRejected | Surface to user; no fallback that bypasses safety filters |

---

## 7. Usage tracking

Table `provider_usage(job_id, step, model_id, provider, started_at, ended_at, status, gpu_seconds, tokens_in, tokens_out, credits, error_code)`.

Powers: admin dashboard, per-model p50/p95 latency for the router, quota forecasting, and the "why did this fall back" explanation in the job detail view.

---

## 8. Initial registry (Phase 1)

| Engine | Chain (auto, Balanced) |
|---|---|
| llm.creative | groq:qwen3.8-27b → groq:gpt-oss-120b → openrouter:free-router → ollama:local |
| llm.structured | groq:gpt-oss-120b → groq:qwen3.8-27b → openrouter:free-router |
| llm.fast | groq:gpt-oss-20b → cloudflare:small → ollama:local |
| image | modal:flux2-klein-4b → cloudflare:flux-1-schnell → hf_zerogpu:flux-space |
| image_edit | hf_zerogpu:qwen-image-edit-2511 → modal:flux2-klein-4b (multi-ref) → local:composite_2d |
| video | modal:wan2.2-ti2v-5b → hf_zerogpu:wan2.2-ti2v-5b → local:motion_templates |
| voice | local:kokoro → modal:qwen3-tts-1.7b → local:piper (process) |
| lipsync | modal:musetalk-1.5 → modal:latentsync-1.5 → local:still_presenter |
| bg_removal | local:birefnet → local:rembg |
| upscale | local:ffmpeg_lanczos → modal:realesrgan (Best only) |

Every chain ends in a **local, deterministic** step so a job can always complete.
