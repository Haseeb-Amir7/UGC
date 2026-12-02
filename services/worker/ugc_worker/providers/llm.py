"""LLM engine: ordered chain of OpenAI-compatible providers.

Every provider is optional. If none is configured or all fail, callers fall back to the
deterministic template writer in copywriter.py, and the ad records that it did.
"""
import json
import random
import re
import time
import httpx
from .. import config


class ProviderError(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def chain(task="creative"):
    """Return provider specs in routing order for a task. Only configured providers appear."""
    out = []
    if config.GROQ_API_KEY:
        model = config.GROQ_MODEL
        if task == "fast":
            model = "openai/gpt-oss-20b"
        out.append(dict(name="groq", base=config.GROQ_BASE_URL, key=config.GROQ_API_KEY,
                        model=model, json_mode=True))
    if config.OPENROUTER_API_KEY:
        for m in config.OPENROUTER_MODELS:
            out.append(dict(name="openrouter", base=config.OPENROUTER_BASE_URL,
                            key=config.OPENROUTER_API_KEY, model=m, json_mode=False))
    if config.OLLAMA_BASE_URL:
        out.append(dict(name="ollama", base=config.OLLAMA_BASE_URL, key="ollama",
                        model=config.OLLAMA_MODEL, json_mode=True))
    return out


def _post(spec, messages, temperature, max_tokens):
    body = {"model": spec["model"], "messages": messages,
            "temperature": temperature, "max_tokens": max_tokens}
    if spec.get("json_mode"):
        body["response_format"] = {"type": "json_object"}
    headers = {"Authorization": f"Bearer {spec['key']}", "Content-Type": "application/json"}
    if spec["name"] == "openrouter":
        headers["X-Title"] = "UGC Ad Studio"
    try:
        r = httpx.post(f"{spec['base'].rstrip('/')}/chat/completions", json=body,
                       headers=headers, timeout=config.HTTP_TIMEOUT_S)
    except httpx.TimeoutException:
        raise ProviderError("timeout", "request timed out")
    except httpx.HTTPError as e:
        raise ProviderError("network", str(e))
    if r.status_code == 429:
        raise ProviderError("quota", "rate limited (429)")
    if r.status_code >= 500:
        raise ProviderError("server", f"HTTP {r.status_code}")
    if r.status_code >= 400:
        raise ProviderError("client", f"HTTP {r.status_code}: {r.text[:200]}")
    try:
        return r.json()["choices"][0]["message"]["content"] or ""
    except Exception:
        raise ProviderError("invalid_output", "unexpected response shape")


def extract_json(text):
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.S)
    if m:
        text = m.group(1)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ProviderError("invalid_output", "no JSON object in response")
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError as e:
        raise ProviderError("invalid_output", f"bad JSON: {e}")


def complete_json(messages, validate, task="creative", temperature=0.8, max_tokens=1800, on_attempt=None):
    """Walk the chain until one provider returns JSON that passes `validate`.

    Returns (data, provider_spec) or (None, None) when every provider failed or none is configured.
    on_attempt(spec, status, error_code, latency_ms) is called for usage tracking.
    """
    for spec in chain(task):
        for attempt in range(3):
            t0 = time.time()
            try:
                data = extract_json(_post(spec, messages, temperature, max_tokens))
                validate(data)
                if on_attempt:
                    on_attempt(spec, "ok", None, int((time.time() - t0) * 1000))
                return data, spec
            except ProviderError as e:
                if on_attempt:
                    on_attempt(spec, "error", e.code, int((time.time() - t0) * 1000))
                if e.code in ("server", "network") and attempt < 2:
                    time.sleep((2, 6)[attempt] + random.random())
                    continue
                break                       # quota / client / timeout / invalid: next provider
            except (ValueError, KeyError, TypeError) as e:
                if on_attempt:
                    on_attempt(spec, "error", "schema", int((time.time() - t0) * 1000))
                break
    return None, None
