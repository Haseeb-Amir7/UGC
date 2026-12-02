"""Scene backgrounds. The product is never generated here: backgrounds only.

Sources (in routing order):
  1. Cloudflare Workers AI text-to-image (optional, free daily neurons) when configured
  2. Local procedural studio backgrounds from the product palette (always available)
"""
import base64
import time
import cv2
import httpx
import numpy as np
from . import config
from .product import hex_rgb

OVERSCAN = 1.14          # backgrounds are rendered larger than output so the camera can move

STYLE_BY_PURPOSE = {"hook": "spot_dark", "intro": "studio_light", "benefit": "accent_circle", "cta": "accent_full"}


def layout(aspect, purpose):
    """Product placement as fractions of the frame: (cx, cy, height)."""
    if aspect == "16:9":
        return {"hook": (0.5, 0.47, 0.64), "intro": (0.71, 0.53, 0.70), "benefit": (0.71, 0.52, 0.68),
                "cta": (0.5, 0.40, 0.52)}[purpose]
    if aspect == "1:1":
        return {"hook": (0.5, 0.46, 0.62), "intro": (0.5, 0.45, 0.56), "benefit": (0.5, 0.45, 0.56),
                "cta": (0.5, 0.40, 0.46)}[purpose]
    return {"hook": (0.5, 0.45, 0.50), "intro": (0.5, 0.47, 0.46), "benefit": (0.5, 0.44, 0.44),
            "cta": (0.5, 0.40, 0.36)}[purpose]


MAX_W = {
    "9:16": {"hook": 0.84, "intro": 0.80, "benefit": 0.78, "cta": 0.70},
    "1:1": {"hook": 0.80, "intro": 0.76, "benefit": 0.76, "cta": 0.64},
    "16:9": {"hook": 0.70, "intro": 0.44, "benefit": 0.42, "cta": 0.50},
}


def fit_height(aspect, purpose, W, H, cut_w, cut_h):
    """Product height in px that fits both the height and width limits (wide products shrink)."""
    _, _, hfrac = layout(aspect, purpose)
    return min(hfrac * H, MAX_W[aspect][purpose] * W * cut_h / cut_w)


def _bgr(hex_color):
    r, g, b = hex_rgb(hex_color)
    return np.array([b, g, r], np.float32)


def _mix(a, b, t):
    return a * (1 - t) + b * t


def _grain(img, rng, amount=5.0):
    noise = rng.normal(0, amount, img.shape[:2]).astype(np.float32)[..., None]
    return img + noise


def procedural(purpose, pal, W, H, seed=0, aspect="9:16"):
    """Returns a uint8 BGR image of size (H*OVERSCAN, W*OVERSCAN)."""
    w, h = int(W * OVERSCAN), int(H * OVERSCAN)
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy, _ = layout(aspect, purpose)
    px, py = cx * w, cy * h
    dark, light, accent, primary = _bgr(pal["dark"]), _bgr(pal["light"]), _bgr(pal["accent"]), _bgr(pal["primary"])
    style = STYLE_BY_PURPOSE[purpose]
    diag = np.hypot(w, h)

    if style == "spot_dark":
        r = np.hypot(xx - px, yy - py) / (diag * 0.55)
        t = np.clip(r, 0, 1)[..., None] ** 0.9
        img = _mix(_mix(dark, accent, 0.45), dark * 0.55, t)
        ring = np.exp(-((np.hypot(xx - px, yy - py) - min(w, h) * 0.36) ** 2) / (2 * (min(w, h) * 0.035) ** 2))
        img = img + ring[..., None] * accent * 0.35
    elif style == "studio_light":
        horizon = 0.72 if aspect == "9:16" else 0.76
        t = np.clip(yy / h, 0, 1)[..., None]
        wall = _mix(light, _mix(light, primary, 0.18), t)
        floor_t = np.clip((yy / h - horizon) / (1 - horizon), 0, 1)[..., None]
        img = _mix(wall, _mix(light, dark, 0.22), floor_t ** 0.7 * (yy / h > horizon)[..., None])
        glow = np.exp(-(((xx - px) / (w * 0.45)) ** 2 + ((yy - py) / (h * 0.4)) ** 2))[..., None]
        img = img + glow * 18
    elif style == "accent_circle":
        img = np.ones((h, w, 3), np.float32) * _mix(light, accent, 0.12)
        r = np.hypot(xx - px, yy - py)
        radius = min(w, h) * (0.42 if aspect == "16:9" else 0.40)
        disc = np.clip((radius - r) / (radius * 0.04), 0, 1)[..., None]
        img = _mix(img, _mix(accent, light, 0.15), disc)
        band = np.exp(-(((xx - yy * 0.6) - w * 0.1) / (w * 0.18)) ** 2)[..., None]
        img = img + band * 10
    else:  # accent_full
        t = np.clip((xx / w * 0.4 + yy / h * 0.6), 0, 1)[..., None]
        img = _mix(_mix(accent, light, 0.08), _mix(accent, dark, 0.55), t)
        for _ in range(9):                                   # soft bokeh
            bx, by = rng.uniform(0, w), rng.uniform(0, h)
            br = rng.uniform(0.03, 0.09) * min(w, h)
            d = np.exp(-((xx - bx) ** 2 + (yy - by) ** 2) / (2 * br ** 2))[..., None]
            img = img + d * rng.uniform(10, 26)

    vign = 1 - 0.28 * (np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)) / 1.414) ** 2
    img = img * vign[..., None]
    img = _grain(img, rng, 3.5)
    return np.clip(img, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- optional hosted image model

def cloudflare_enabled():
    return bool(config.CLOUDFLARE_ACCOUNT_ID and config.CLOUDFLARE_API_TOKEN)


def cloudflare_background(prompt, seed=0):
    """Text-to-image via Cloudflare Workers AI. Returns (BGR image, latency_ms). Raises on failure."""
    url = (f"{config.CLOUDFLARE_BASE_URL}/accounts/{config.CLOUDFLARE_ACCOUNT_ID}"
           f"/ai/run/{config.CLOUDFLARE_IMAGE_MODEL}")
    t0 = time.time()
    r = httpx.post(url, headers={"Authorization": f"Bearer {config.CLOUDFLARE_API_TOKEN}"},
                   json={"prompt": prompt, "steps": 4, "seed": int(seed) % 2_000_000_000},
                   timeout=config.HTTP_TIMEOUT_S)
    if r.status_code == 429:
        raise RuntimeError("quota")
    r.raise_for_status()
    ctype = r.headers.get("content-type", "")
    raw = r.content if ctype.startswith("image/") else base64.b64decode(r.json()["result"]["image"])
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise RuntimeError("invalid image")
    return img, int((time.time() - t0) * 1000)


def fit_cover(img, W, H):
    """Scale and center-crop an image to cover (W*OVERSCAN, H*OVERSCAN)."""
    w, h = int(W * OVERSCAN), int(H * OVERSCAN)
    s = max(w / img.shape[1], h / img.shape[0])
    rs = cv2.resize(img, (int(np.ceil(img.shape[1] * s)), int(np.ceil(img.shape[0] * s))),
                    interpolation=cv2.INTER_LANCZOS4)
    y0, x0 = (rs.shape[0] - h) // 2, (rs.shape[1] - w) // 2
    return rs[y0:y0 + h, x0:x0 + w]


def background_prompt(purpose, pal, category):
    mood = {"hook": "dramatic low-key spotlight", "intro": "bright seamless studio sweep",
            "benefit": "clean lifestyle tabletop", "cta": "bold colorful backdrop"}[purpose]
    return (f"Empty product photography set, {mood}, no product, no people, no text, soft shadows, "
            f"color palette {pal['accent']} and {pal['light']}, shallow depth of field, "
            f"{category or 'consumer product'} advertising, photorealistic")
