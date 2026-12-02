"""Voice engine. Kokoro-82M (Apache 2.0, CPU) primary, espeak-ng as last-resort fallback.

Urdu: Kokoro has no Urdu voice, but spoken Urdu and Hindi share phonology. We phonemize the
Urdu script with espeak-ng's Urdu rules and voice it with Kokoro's Hindi voices.
"""
import re
import subprocess
import threading
import numpy as np
import soundfile as sf
from . import config

SR = 24000
_lock = threading.Lock()
_kokoro = None

VOICES = {
    "en": {"female": "af_heart", "male": "am_michael"},
    "hi": {"female": "hf_alpha", "male": "hm_omega"},
    "ur": {"female": "hf_alpha", "male": "hm_omega"},
}
ESPEAK_LANG = {"en": "en-us", "hi": "hi", "ur": "ur"}
FLAG_RE = re.compile(r"\([a-z]{2,3}(?:-[a-z0-9]+)?\)")


def all_voices():
    return sorted({v for d in VOICES.values() for v in d.values()})


def _get_kokoro():
    global _kokoro
    if _kokoro is None:
        from kokoro_onnx import Kokoro
        _kokoro = Kokoro(str(config.MODELS_DIR / "kokoro-v1.0.onnx"), str(config.MODELS_DIR / "voices-v1.0.bin"))
    return _kokoro


def kokoro_available():
    return (config.MODELS_DIR / "kokoro-v1.0.onnx").exists() and (config.MODELS_DIR / "voices-v1.0.bin").exists()


def pick_voice(lang, override=None):
    if override and override in all_voices():
        return override
    return VOICES[lang]["female"]


def synth(text, lang, voice, speed, out_path):
    """Synthesize one line. Returns dict(engine, model, seconds)."""
    if kokoro_available():
        try:
            k = _get_kokoro()
            with _lock:
                ph = k.tokenizer.phonemize(text, ESPEAK_LANG[lang])
            ph = FLAG_RE.sub("", ph).strip()        # drop espeak language-switch markers
            samples, sr = k.create(ph, voice=voice, speed=speed, is_phonemes=True)
            samples = _tidy(samples)
            sf.write(out_path, samples, sr, subtype="PCM_16")
            return {"engine": "kokoro", "model": f"kokoro-82m/{voice}", "seconds": len(samples) / sr}
        except Exception as e:                      # fall through to espeak
            err = str(e)
    else:
        err = "kokoro model files missing"
    rate = int(165 * speed)
    subprocess.run(["espeak-ng", "-v", ESPEAK_LANG[lang], "-s", str(rate), "-w", str(out_path), text],
                   check=True, capture_output=True)
    data, sr = sf.read(out_path, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    data = _resample(data, sr, SR)
    sf.write(out_path, _tidy(data), SR, subtype="PCM_16")
    return {"engine": "espeak-ng", "model": f"espeak-ng/{ESPEAK_LANG[lang]}", "seconds": len(data) / SR,
            "fallback_reason": err}


def _tidy(x, thresh=0.01):
    x = np.asarray(x, dtype=np.float32)
    idx = np.where(np.abs(x) > thresh)[0]
    if len(idx):
        x = x[max(0, idx[0] - 240): idx[-1] + 2400]   # trim silence, keep 100 ms tail
    peak = np.max(np.abs(x)) or 1.0
    return (x / peak * 0.9).astype(np.float32)


def _resample(x, sr_in, sr_out):
    if sr_in == sr_out:
        return x
    n = int(len(x) * sr_out / sr_in)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)
