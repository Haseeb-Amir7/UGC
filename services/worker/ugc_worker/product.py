"""Product ingest: real product pixels are preserved, never regenerated.

cutout: user PNG alpha > rembg (U2Net family, CPU) > border-color matting fallback.
"""
import os
import colorsys
import cv2
import numpy as np
from PIL import Image, ImageOps
from . import config

os.environ.setdefault("U2NET_HOME", str(config.MODELS_DIR / "u2net"))
REMBG_MODEL = os.environ.get("REMBG_MODEL", "isnet-general-use")
_session = None


def load_rgba(path):
    img = Image.open(path)
    img = ImageOps.exif_transpose(img)
    return img.convert("RGBA")


def _has_real_alpha(img):
    a = np.asarray(img)[:, :, 3]
    return (a < 250).mean() > 0.05 and (a > 5).mean() > 0.05


def _rembg(img):
    global _session
    from rembg import new_session, remove
    if _session is None:
        _session = new_session(REMBG_MODEL)
    return remove(img, session=_session, post_process_mask=True)


def release_session():
    """The segmentation model holds ~1 GB; cutouts are cached, so free it after each use."""
    global _session
    _session = None


def _border_matte(img):
    """Fallback for studio shots on plain backgrounds."""
    rgb = np.asarray(img.convert("RGB")).astype(np.int16)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    mask = (dist > 28).astype(np.uint8) * 255
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k, iterations=2)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k, iterations=1)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    if n > 1:
        keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        mask = np.where(labels == keep, 255, 0).astype(np.uint8)
        # fill holes inside the object
        flood = mask.copy()
        cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
        mask = mask | cv2.bitwise_not(flood)
    mask = cv2.GaussianBlur(mask, (3, 3), 0)
    out = np.dstack([np.asarray(img.convert("RGB")), mask])
    return Image.fromarray(out, "RGBA")


def make_cutout(src_path, out_path):
    """Returns dict(method, width, height, coverage)."""
    img = load_rgba(src_path)
    # keep processing bounded; product photos rarely need more than 2048px
    img.thumbnail((2048, 2048), Image.LANCZOS)
    if _has_real_alpha(img):
        cut, method = img, "source_alpha"
    else:
        try:
            cut, method = _rembg(img), f"rembg/{REMBG_MODEL}"
        except Exception as e:
            cut, method = _border_matte(img), f"border_matte (rembg failed: {type(e).__name__})"
    release_session()
    a = np.asarray(cut)[:, :, 3]
    coverage = float((a > 128).mean())
    if coverage < 0.02 or coverage > 0.98:                 # segmentation failed; keep full photo
        cut = img.copy()
        cut.putalpha(255)
        method += " -> full_frame (mask rejected)"
    bbox = cut.getchannel("A").point(lambda v: 255 if v > 16 else 0).getbbox()
    if bbox:
        cut = cut.crop(bbox)
    pad = int(max(cut.size) * 0.04)
    canvas = Image.new("RGBA", (cut.width + 2 * pad, cut.height + 2 * pad), (0, 0, 0, 0))
    canvas.paste(cut, (pad, pad))
    canvas.save(out_path)
    return {"method": method, "width": canvas.width, "height": canvas.height, "coverage": round(coverage, 3)}


def palette(cutout_path):
    """Brand palette from opaque product pixels: primary, accent, dark, light (hex)."""
    arr = np.asarray(Image.open(cutout_path).convert("RGBA"))
    px = arr[arr[:, :, 3] > 200][:, :3].astype(np.float32)
    if len(px) > 40000:
        px = px[np.random.default_rng(0).choice(len(px), 40000, replace=False)]
    if len(px) < 10:
        px = np.array([[40, 40, 60]], np.float32)
    k = min(5, len(px))
    _, labels, centers = cv2.kmeans(px, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0),
                                    3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k)
    cols = [tuple(int(c) for c in centers[i]) for i in np.argsort(-counts)]

    def hsv(c):
        return colorsys.rgb_to_hsv(*(v / 255 for v in c))

    primary = cols[0]
    accent = max(cols, key=lambda c: hsv(c)[1] * (0.4 + hsv(c)[2]))
    if hsv(accent)[1] < 0.25:                               # greyscale product: pick a tasteful accent
        accent = (255, 122, 69)
    h, s, v = hsv(accent)
    dark = tuple(int(x * 255) for x in colorsys.hsv_to_rgb(h, min(0.55, s), 0.16))
    light = tuple(int(x * 255) for x in colorsys.hsv_to_rgb(h, min(0.12, s), 0.96))
    to_hex = lambda c: "#%02x%02x%02x" % c
    return {"primary": to_hex(primary), "accent": to_hex(accent), "dark": to_hex(dark), "light": to_hex(light),
            "all": [to_hex(c) for c in cols]}


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
