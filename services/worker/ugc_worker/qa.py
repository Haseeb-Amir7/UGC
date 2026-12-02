"""QA gate. Every check runs against the actual exported file."""
import json
import subprocess
import cv2
import numpy as np


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)],
                         capture_output=True, text=True)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip() or "ffprobe failed")
    return json.loads(out.stdout)


def frame_at(path, t, W, H):
    out = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1",
                          "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True)
    if len(out.stdout) != W * H * 3:
        return None
    return np.frombuffer(out.stdout, np.uint8).reshape(H, W, 3)


def audio_samples(path):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True)
    return np.frombuffer(out.stdout, np.int16).astype(np.float32) / 32768.0


def product_match(frame, cutout_rgba):
    """ORB feature matches between the real product cutout and a frame (0..1),
    plus masked color histogram correlation. Either one passing counts as visible."""
    orb = cv2.ORB_create(1500)
    cut = cutout_rgba
    mask = (cut[:, :, 3] > 128).astype(np.uint8) * 255
    g1 = cv2.cvtColor(cut[:, :, :3], cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    k1, d1 = orb.detectAndCompute(g1, mask)
    k2, d2 = orb.detectAndCompute(g2, None)
    orb_score = 0.0
    if d1 is not None and d2 is not None and len(k1) >= 8:
        bf = cv2.BFMatcher(cv2.NORM_HAMMING)
        good = 0
        for pair in bf.knnMatch(d1, d2, k=2):
            if len(pair) == 2 and pair[0].distance < 0.75 * pair[1].distance:
                good += 1
        orb_score = good / max(1, len(k1))
    hsv_c = cv2.cvtColor(cut[:, :, :3], cv2.COLOR_BGR2HSV)
    hsv_f = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    h1 = cv2.calcHist([hsv_c], [0, 1], mask, [30, 32], [0, 180, 0, 256])
    h2 = cv2.calcHist([hsv_f], [0, 1], None, [30, 32], [0, 180, 0, 256])
    cv2.normalize(h1, h1)
    cv2.normalize(h2, h2)
    # how much of the product's color mass appears in the frame
    inter = float(cv2.compareHist(h1, h2, cv2.HISTCMP_INTERSECT)) / max(1e-6, float(h1.sum()))
    return {"orb": round(orb_score, 3), "color": round(inter, 3)}


def template_score(frame, cutout_rgba, expected_h):
    """Multi-scale masked template match of the real cutout inside the frame (0..1).
    Confirms the unaltered product is visible and not covered, wherever it sits."""
    f = 0.5
    small = cv2.resize(frame, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    best = 0.0
    for k in (0.85, 0.92, 1.0, 1.08, 1.16):
        th = int(expected_h * f * k)
        s = th / cutout_rgba.shape[0]
        tw = int(cutout_rgba.shape[1] * s)
        if th < 16 or tw < 16 or th >= small.shape[0] or tw >= small.shape[1]:
            continue
        t = cv2.resize(cutout_rgba, (tw, th), interpolation=cv2.INTER_AREA)
        mask = (t[:, :, 3] > 200).astype(np.uint8)
        mask = cv2.erode(mask, np.ones((5, 5), np.uint8))       # ignore soft edges
        if mask.sum() < 100:
            continue
        mask3 = cv2.merge([mask, mask, mask]).astype(np.float32)
        res = cv2.matchTemplate(small.astype(np.float32), t[:, :, :3].astype(np.float32), cv2.TM_CCORR_NORMED, mask=mask3)
        res = np.nan_to_num(res, nan=0.0, posinf=0.0, neginf=0.0)
        best = max(best, float(res.max()))
    return round(best, 4)


def run(path, *, W, H, duration, scenes, cutout_rgba, voice_windows, render_stats):
    checks = []

    def add(name, ok, detail, step):
        checks.append({"check": name, "ok": bool(ok), "detail": detail, "retry_step": step})

    try:
        info = probe(path)
    except Exception as e:
        add("file_valid", False, str(e), "render")
        return {"passed": False, "checks": checks}
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    add("file_valid", v is not None, f"format={info['format'].get('format_name')}", "render")
    dur = float(info["format"].get("duration", 0))
    add("duration", abs(dur - duration) <= 0.1, f"{dur:.3f}s vs target {duration}s", "render")
    add("resolution", v and v["width"] == W and v["height"] == H, f"{v and v['width']}x{v and v['height']}", "render")
    add("codec", v and v["codec_name"] == "h264" and v.get("pix_fmt") == "yuv420p",
        f"{v and v['codec_name']} {v and v.get('pix_fmt')}", "render")
    add("audio_present", a is not None and a.get("codec_name") == "aac", f"{a and a.get('codec_name')}", "voice")

    dec = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "null", "-"], capture_output=True, text=True)
    add("playable_full_decode", dec.returncode == 0 and not dec.stderr.strip(), dec.stderr.strip()[:200] or "clean", "render")

    if a is not None and v is not None:
        a_dur = float(a.get("duration", dur))
        v_dur = float(v.get("duration", dur))
        add("av_duration_sync", abs(a_dur - v_dur) <= 0.06, f"audio {a_dur:.3f}s, video {v_dur:.3f}s", "render")
        x = audio_samples(path)
        sr = 16000
        rms_all = float(np.sqrt(np.mean(x ** 2))) if len(x) else 0.0
        voiced = []
        for (s, e) in voice_windows:
            seg = x[int(s * sr): int(e * sr)]
            voiced.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
        add("audio_level", rms_all > 0.02, f"rms {rms_all:.3f}", "voice")
        add("voice_in_windows", all(r > 0.03 for r in voiced), f"voice-window rms {[round(r, 3) for r in voiced]}", "voice")

    scene_report = []
    all_scene_ok = True
    for i, s in enumerate(scenes):
        mid = (s["start"] + s["end"]) / 2
        fr = frame_at(path, mid, W, H)
        if fr is None:
            all_scene_ok = False
            scene_report.append({"scene": i, "ok": False, "reason": "frame not decodable"})
            continue
        lum = float(fr.mean())
        cov = render_stats["coverage"].get(i)
        pm = product_match(fr, cutout_rgba)
        if s.get("expected_h"):
            pm["template"] = template_score(fr, cutout_rgba, s["expected_h"])
            visible = (cov is None or cov > 0.015) and (pm["template"] >= 0.95 or pm["orb"] >= 0.08)
        else:                                     # AI clip scene: product is inside generated footage
            visible = pm["orb"] >= 0.05 or pm["color"] >= 0.35
        ok = lum > 12 and visible
        all_scene_ok &= ok
        scene_report.append({"scene": i, "purpose": s["purpose"], "ok": ok, "luma": round(lum, 1),
                             "product_coverage": None if cov is None else round(cov, 3), "match": pm})
    add("scenes_present_and_product_visible", all_scene_ok, scene_report, "visuals")
    return {"passed": all(c["ok"] for c in checks), "checks": checks, "duration": dur}
