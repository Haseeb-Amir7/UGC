"""Compositor + single-pass FFmpeg encode.

Frames are composed in Python (OpenCV, sub-pixel affine motion) at the exact output resolution
and piped raw into ONE FFmpeg process that burns ASS text, muxes audio, normalizes loudness and
encodes H.264 once. No intermediate lossy re-encodes.
"""
import math
import subprocess
import cv2
import numpy as np
from PIL import ImageFont
from .visuals import OVERSCAN, layout
from .product import hex_rgb

ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080)}
ENCODE = {"fast": ("veryfast", 21), "balanced": ("veryfast", 19), "best": ("slow", 18)}


def ease_out_cubic(u):
    return 1 - (1 - u) ** 3


def ease_out_back(u, s=1.4):
    u = u - 1
    return u * u * ((s + 1) * u + s) + 1


def ease_in_out(u):
    return 0.5 - 0.5 * math.cos(math.pi * u)


class Clip:
    """Streams frames of an external video (e.g. an AI hero clip), covering WxH."""

    def __init__(self, path, W, H, fps):
        self.W, self.H = W, H
        self.proc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-i", str(path), "-vf",
             f"fps={fps},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}",
             "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
        self.last = None

    def next(self):
        buf = self.proc.stdout.read(self.W * self.H * 3)
        if len(buf) == self.W * self.H * 3:
            self.last = np.frombuffer(buf, np.uint8).reshape(self.H, self.W, 3)
        return self.last                       # hold last frame if the clip is short

    def close(self):
        try:
            self.proc.kill()
        except Exception:
            pass


def _prep_product(cutout_rgba, target_h, max_scale=1.3):
    """Pre-scale the cutout once to the largest size any frame needs (keeps it sharp)."""
    h = int(target_h * max_scale)
    s = h / cutout_rgba.shape[0]
    img = cv2.resize(cutout_rgba, (max(1, int(cutout_rgba.shape[1] * s)), h), interpolation=cv2.INTER_AREA)
    rgb = img[:, :, :3].astype(np.float32)
    a = img[:, :, 3:4].astype(np.float32) / 255.0
    return rgb * a, a, s / max_scale         # premultiplied, alpha, base scale


def _shadow(w, h):
    sh = np.zeros((h, w), np.float32)
    cv2.ellipse(sh, (w // 2, h // 2), (int(w * 0.42), int(h * 0.30)), 0, 0, 360, 1.0, -1)
    k = int(max(w, h) * 0.25) | 1
    return cv2.GaussianBlur(sh, (k, k), 0)


def _warp_over(canvas, premul, alpha, M, W, H):
    out_rgb = cv2.warpAffine(premul, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    out_a = cv2.warpAffine(alpha, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    if out_a.ndim == 2:
        out_a = out_a[..., None]
    canvas *= (1 - out_a)
    canvas += out_rgb
    return float(out_a.mean())


def _pill(canvas, cx, cy, w, h, color_bgr, alpha=1.0):
    W = canvas.shape[1]
    mask = np.zeros(canvas.shape[:2], np.float32)
    r = h // 2
    x0, x1, y0, y1 = int(cx - w / 2), int(cx + w / 2), int(cy - h / 2), int(cy + h / 2)
    cv2.rectangle(mask, (x0 + r, y0), (x1 - r, y1), 1.0, -1)
    cv2.circle(mask, (x0 + r, cy), r, 1.0, -1, lineType=cv2.LINE_AA)
    cv2.circle(mask, (x1 - r, cy), r, 1.0, -1, lineType=cv2.LINE_AA)
    mask = cv2.GaussianBlur(mask, (3, 3), 0)[..., None] * alpha
    canvas *= (1 - mask)
    canvas += mask * np.array(color_bgr, np.float32)


def text_width(text, font_file, px):
    try:
        f = ImageFont.truetype(font_file, px)
        return f.getlength(text)
    except Exception:
        return len(text) * px * 0.55


def scene_motion(purpose, u, t_local, aspect):
    """Returns dict: product (dx, dy, scale, rot), camera (zoom, pan_x, pan_y), alpha."""
    if purpose == "hook":
        e = ease_out_cubic(min(1, t_local / 0.55))
        return dict(scale=1.28 - 0.28 * e, rot=-5 * (1 - e), dx=0, dy=0.02 * (1 - e),
                    zoom=1.0 + 0.06 * u, pan_x=0, pan_y=0)
    if purpose == "intro":
        e = ease_out_back(min(1, t_local / 0.6))
        dy = 0.6 * (1 - e)
        return dict(scale=0.98 + 0.04 * u, rot=2.0 * (1 - min(1, t_local / 0.6)), dx=0, dy=dy,
                    zoom=1.03, pan_x=-0.03 + 0.06 * u, pan_y=0)
    if purpose == "benefit":
        sway = math.sin(u * math.pi * 1.2) * 0.02
        e = ease_out_cubic(min(1, t_local / 0.45))
        return dict(scale=0.92 + 0.08 * e + 0.03 * u, rot=math.sin(u * math.pi) * 3, dx=sway, dy=0,
                    zoom=1.08 - 0.06 * u, pan_x=0, pan_y=0.02 * u)
    # cta
    e = ease_out_cubic(min(1, t_local / 0.5))
    return dict(scale=0.9 + 0.1 * e, rot=0, dx=0, dy=math.sin(t_local * 2.4) * 0.006,
                zoom=1.0 + 0.03 * u, pan_x=0, pan_y=0)


def render(out_path, *, scenes, backgrounds, cutout_rgba, aspect, duration, fps, audio_path, ass_path,
           pal, lang, preference="balanced", cta_text="", cta_font=None, cta_px=58, cta_box_px=None, hero_clips=None, log=None):
    """scenes: list of dict(purpose, start, end). backgrounds: list of BGR images (overscanned).
    hero_clips: {scene_index: path} external clips used as full-frame visuals for those scenes.
    Returns per-frame stats used by QA (product coverage per scene)."""
    W, H = ASPECTS[aspect]
    preset, crf = ENCODE.get(preference, ENCODE["balanced"])
    n_frames = int(round(duration * fps))
    from .visuals import fit_height
    ch, cw = cutout_rgba.shape[:2]
    max_h = max(fit_height(aspect, s["purpose"], W, H, cw, ch) for s in scenes)
    premul, alpha, base_scale = _prep_product(cutout_rgba, max_h)
    ph, pw = premul.shape[:2]
    shadow = _shadow(int(pw * 1.1), int(ph * 0.16))
    accent = np.array(hex_rgb(pal["accent"])[::-1], np.float32)

    fontsdir = "/usr/share/fonts/truetype/noto"
    vf = f"ass='{ass_path}':fontsdir='{fontsdir}',format=yuv420p"
    cmd = ["ffmpeg", "-y", "-v", "error",
           "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
           "-i", str(audio_path),
           "-vf", vf,
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000",
           "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-profile:v", "high",
           "-pix_fmt", "yuv420p", "-r", str(fps), "-g", str(fps * 2),
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
           "-t", f"{duration:.3f}", "-movflags", "+faststart", str(out_path)]
    errlog = open(str(out_path) + ".ffmpeg.log", "wb")
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=errlog)
    clips = {}
    coverage = {i: [] for i in range(len(scenes))}
    try:
        for f in range(n_frames):
            t = f / fps
            si = next((i for i, s in enumerate(scenes) if s["start"] <= t < s["end"]), len(scenes) - 1)
            s = scenes[si]
            dur = s["end"] - s["start"]
            t_local = t - s["start"]
            u = min(1.0, max(0.0, t_local / dur))
            m = scene_motion(s["purpose"], u, t_local, aspect)

            if hero_clips and si in hero_clips:
                if si not in clips:
                    clips[si] = Clip(hero_clips[si], W, H, fps)
                frame = clips[si].next()
                if frame is not None:
                    canvas = frame.astype(np.float32)
                    coverage[si].append(-1.0)          # product lives inside the clip itself
                    proc.stdin.write(np.clip(canvas, 0, 255).astype(np.uint8).tobytes())
                    continue

            # camera move over the overscanned background
            bg = backgrounds[si]
            bh, bw = bg.shape[:2]
            z = m["zoom"]
            sx = z
            tx = (W - bw * sx) / 2 + m["pan_x"] * W
            ty = (H - bh * sx) / 2 + m["pan_y"] * H
            M = np.float32([[sx, 0, tx], [0, sx, ty]])
            canvas = cv2.warpAffine(bg, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)

            # product placement
            cx, cy, _ = layout(aspect, s["purpose"])
            scale = fit_height(aspect, s["purpose"], W, H, cw, ch) / ph * m["scale"]
            pcx = (cx + m["dx"]) * W
            pcy = (cy + m["dy"]) * H

            # contact shadow under the product
            sh_s = scale * (pw / shadow.shape[1]) * 1.1
            sh_w, sh_h = shadow.shape[1] * sh_s, shadow.shape[0] * sh_s
            M_sh = np.float32([[sh_s, 0, pcx - sh_w / 2], [0, sh_s, pcy + ph * scale / 2 - sh_h * 0.55]])
            sh = cv2.warpAffine(shadow, M_sh, (W, H))[..., None] * 0.45
            canvas *= (1 - sh)

            M_p = cv2.getRotationMatrix2D((pw / 2, ph / 2), m["rot"], scale)
            M_p[0, 2] += pcx - pw / 2
            M_p[1, 2] += pcy - ph / 2
            cov = _warp_over(canvas, premul, alpha, M_p, W, H)
            coverage[si].append(cov)

            if s["purpose"] == "cta" and cta_text:
                e = ease_out_back(min(1, t_local / 0.45)) if t_local < 0.45 else 1.0
                tw = text_width(cta_text, cta_font, cta_px)
                box = cta_box_px or cta_px
                pill_w = min(W * 0.86, tw * 1.08 + box * 1.6) * max(0.01, e)
                pill_y = s["cta_y"]
                _pill(canvas, int(W / 2), int(pill_y), int(pill_w), int(box * 1.9), accent, alpha=min(1, t_local / 0.15))

            proc.stdin.write(np.clip(canvas, 0, 255).astype(np.uint8).tobytes())
            if log and f % (fps * 2) == 0:
                log(f, n_frames)
        proc.stdin.close()
        rc = proc.wait(timeout=600)
    finally:
        errlog.close()
        for c in clips.values():
            c.close()
        if proc.poll() is None:
            proc.kill()
    if rc != 0:
        err = open(str(out_path) + ".ffmpeg.log", "rb").read().decode(errors="replace")[-800:]
        raise RuntimeError(f"ffmpeg exited {rc}: {err}")
    return {"frames": n_frames, "coverage": {i: (float(np.mean([c for c in v if c >= 0])) if any(c >= 0 for c in v) else None)
                                              for i, v in coverage.items()}}
