"""Exercises the AI hero-clip compositing path with a stand-in 704x1280 clip (Wan 2.2 TI2V-5B's
portrait size). Verifies scaling to 1080x1920, scene switching, single encode and QA.
It does not call a real video model."""
import subprocess, sys, tempfile
from pathlib import Path
import cv2
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ugc_worker import render, visuals, product, audio, captions, qa

tmp = Path(tempfile.mkdtemp())
fx = Path(__file__).resolve().parents[3] / "fixtures"
clip = tmp / "hero.mp4"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=704x1280:r=24:d=3",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", str(clip)], check=True)
cut = tmp / "cut.png"
product.make_cutout(fx / "sneaker.png", cut)
pal = product.palette(cut)
cut_rgba = cv2.imread(str(cut), cv2.IMREAD_UNCHANGED)
W, H, D = 1080, 1920, 6
scenes = [{"purpose": "hook", "start": 0, "end": 2.5}, {"purpose": "intro", "start": 2.5, "end": 4.5},
          {"purpose": "cta", "start": 4.5, "end": 6, "cta_y": 0.645 * H}]
bgs = [visuals.procedural(s["purpose"], pal, W, H, i) for i, s in enumerate(scenes)]
# silent-ish voice stand-in so audio checks have signal
tone = tmp / "tone.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=220:d=5", str(tone)], check=True)
wav = tmp / "mix.wav"
audio.mix(D, [(0.2, tone)], [2.5, 4.5], wav)
ass = tmp / "c.ass"
captions.build_ass(ass, W, H, "en", pal, [{"kind": "caption", "start": 0.2, "end": 2.4, "text": "AI hero clip", "x": 540, "y": 1470}])
out = tmp / "out.mp4"
stats = render.render(out, scenes=scenes, backgrounds=bgs, cutout_rgba=cut_rgba, aspect="9:16", duration=D, fps=30,
                      audio_path=wav, ass_path=ass, pal=pal, lang="en", cta_text="Shop now",
                      cta_font=captions.FONTS["en"]["file"], cta_px=58, hero_clips={0: str(clip)})
info = qa.probe(out)
v = next(s for s in info["streams"] if s["codec_type"] == "video")
assert (v["width"], v["height"]) == (1080, 1920), v
assert abs(float(info["format"]["duration"]) - D) < 0.1, info["format"]["duration"]
assert stats["coverage"][0] is None and stats["coverage"][1] > 0.02, stats
f0 = qa.frame_at(out, 1.0, W, H)
f1 = qa.frame_at(out, 3.5, W, H)
assert f0 is not None and f1 is not None and f0.std() > 20
print("PASS hero clip path:", out, stats["coverage"])
