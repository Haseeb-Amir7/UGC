"""Audio bed: voice lines + original procedural music + transition whooshes, ducked under speech.

All music and SFX are synthesized here, so there is no licensing question.
"""
import numpy as np
import soundfile as sf

SR = 48000


def _resample(x, sr_in):
    if sr_in == SR:
        return x
    n = int(len(x) * SR / sr_in)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def _music(duration, seed, bpm=104):
    rng = np.random.default_rng(seed)
    n = int(duration * SR)
    t = np.arange(n) / SR
    roots = [220.0, 174.61, 196.0, 246.94]                       # A, F, G, B: bright loop
    rng.shuffle(roots)
    bar = 60 / bpm * 4
    out = np.zeros(n, np.float32)
    for i in range(int(np.ceil(duration / bar))):
        f0 = roots[i % len(roots)]
        s, e = int(i * bar * SR), min(n, int((i + 1) * bar * SR))
        tt = t[s:e] - i * bar
        env = np.minimum(1, tt / 0.25) * np.exp(-tt * 0.35)
        chord = sum(np.sin(2 * np.pi * f0 * m * tt) * a for m, a in ((1, 0.5), (1.26, 0.35), (1.5, 0.35), (2, 0.15)))
        out[s:e] += (chord * env * 0.18).astype(np.float32)
    beat = 60 / bpm
    for k in range(int(duration / beat) + 1):                    # soft kick + hat
        s = int(k * beat * SR)
        if s >= n:
            break
        L = min(int(0.18 * SR), n - s)
        tt = np.arange(L) / SR
        out[s:s + L] += (np.sin(2 * np.pi * (55 + 90 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18) * 0.35).astype(np.float32)
        hs = s + int(beat / 2 * SR)
        if hs < n:
            L = min(int(0.05 * SR), n - hs)
            out[hs:hs + L] += (rng.normal(0, 1, L) * np.exp(-np.arange(L) / SR * 90) * 0.05).astype(np.float32)
    return out


def _whoosh(seed):
    rng = np.random.default_rng(seed)
    L = int(0.32 * SR)
    noise = rng.normal(0, 1, L).astype(np.float32)
    k = np.linspace(0.02, 0.4, L)                                # crude rising low-pass
    y = np.zeros(L, np.float32)
    acc = 0.0
    for i in range(L):
        acc += k[i] * (noise[i] - acc)
        y[i] = acc
    env = np.sin(np.pi * np.linspace(0, 1, L)) ** 2
    return y * env * 0.5


def mix(duration, voice_clips, cut_times, out_path, seed=0, music=True):
    """voice_clips: list of (start_s, wav_path). Returns stats."""
    n = int(round(duration * SR))
    voice = np.zeros(n, np.float32)
    for start, path in voice_clips:
        x, sr = sf.read(path, dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        x = _resample(x, sr)
        s = int(start * SR)
        e = min(n, s + len(x))
        if s < n:
            voice[s:e] += x[: e - s]
    bed = np.zeros(n, np.float32)
    if music:
        bed = _music(duration, seed)
        w = _whoosh(seed)
        for c in cut_times:
            s = int((c - 0.16) * SR)
            if 0 <= s < n:
                e = min(n, s + len(w))
                bed[s:e] += w[: e - s] * 0.6
        # ducking: music drops while the voice is speaking
        env = np.abs(voice)
        win = int(0.08 * SR)
        env = np.convolve(env, np.ones(win) / win, mode="same")
        active = np.clip(env / 0.02, 0, 1)
        gain = 0.30 - 0.20 * active
        gain = np.convolve(gain, np.ones(win) / win, mode="same")
        bed = bed * gain
        fade = int(0.35 * SR)
        bed[-fade:] *= np.linspace(1, 0, fade)
    out = voice + bed
    peak = float(np.max(np.abs(out)) or 1.0)
    out = out / peak * 0.89
    sf.write(out_path, out, SR, subtype="PCM_16")
    return {"seconds": n / SR, "voice_rms": float(np.sqrt(np.mean(voice ** 2))), "music": music}
