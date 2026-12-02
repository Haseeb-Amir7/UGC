"""Ad generation orchestrator.

validate -> analyze product (cutout, palette) -> write directions -> voice + script fit ->
visuals (backgrounds, optional AI hero clip) -> audio mix + captions -> single-pass render -> QA.
Every step is cached by content hash, so retries only redo what changed or failed.
"""
import json
import shutil
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from . import audio, cache, captions, config, copywriter, product, qa, render, visuals, voice
from .db import Events
from .providers import llm, video

LEAD = 0.12            # silence before the hook line
GAP = 0.08             # breath between scene lines
CTA_TAIL = 0.55        # CTA stays on screen after the last word
MAX_SPEED = 1.12       # never speed the voice up more than this
PIPELINE_VERSION = "p1.4"


class JobError(Exception):
    pass


def positions(aspect, purpose, W, H):
    """Text anchor points (pixels) per scene purpose, matched to visuals.layout."""
    if aspect == "16:9":
        side = purpose in ("intro", "benefit")
        cap = (0.27 * W, 0.62 * H) if side else (0.5 * W, 0.885 * H)
        head = (0.27 * W, 0.42 * H) if side else (0.5 * W, 0.10 * H)
        return {"caption": cap, "headline": head, "tag": (0.27 * W, 0.30 * H) if side else (0.5 * W, 0.08 * H),
                "pill_y": 0.745 * H}
    if aspect == "1:1":
        return {"caption": (0.5 * W, 0.86 * H), "headline": (0.5 * W, 0.095 * H), "tag": (0.5 * W, 0.085 * H),
                "pill_y": 0.705 * H}
    return {"caption": (0.5 * W, 0.765 * H), "headline": (0.5 * W, 0.15 * H), "tag": (0.5 * W, 0.14 * H),
            "pill_y": 0.645 * H}


def run(conn, job):
    t_start = time.time()
    ad = conn.execute("SELECT * FROM ads WHERE id=%s", (job["ad_id"],)).fetchone()
    prod = conn.execute("SELECT * FROM products WHERE id=%s", (ad["product_id"],)).fetchone()
    ev = Events(conn, job["id"], ad["id"])
    ad_dir = config.STORAGE_DIR / "ads" / str(ad["id"])
    cache_dir = config.STORAGE_DIR / "cache"
    ad_dir.mkdir(parents=True, exist_ok=True)
    cache_dir.mkdir(parents=True, exist_ok=True)
    lang, D, aspect, pref = ad["language"], int(ad["duration_s"]), ad["aspect"], ad["preference"]
    W, H = render.ASPECTS[aspect]
    fps = config.FPS
    timings = {}

    def timed(name):
        class _T:
            def __enter__(s):
                s.t = time.time()

            def __exit__(s, *a):
                timings[name] = round(time.time() - s.t, 2)
        return _T()

    # ------------------------------------------------------------ 1. validate + analyze
    ev.status("analyzing_product", "Validating product input")
    images = prod["images"] or []
    if not images:
        raise JobError("No product image uploaded. At least one product photo is required.")
    src = config.STORAGE_DIR / images[0]
    if not src.exists():
        raise JobError(f"Product image missing from storage: {images[0]}")
    if not prod["name"].strip():
        raise JobError("Product name is empty.")

    with timed("cutout"):
        k = cache.key("cutout", img=cache.file_hash(src), v=product.REMBG_MODEL)
        hit = cache.get(conn, k)
        if hit:
            cut_rel, cut_meta = hit["path"], hit["meta"]
            ev.log("analyzing_product", f"Reused product cutout ({cut_meta.get('method')})")
        else:
            ev.log("analyzing_product", "Removing background from product photo (CPU)")
            out = cache_dir / f"{k}.png"
            cut_meta = product.make_cutout(src, out)
            cut_rel = cache.rel(out)
            cache.put(conn, k, "cutout", cut_rel, cut_meta)
            ev.log("analyzing_product", f"Product cutout ready via {cut_meta['method']}", cut_meta)
        pal = product.palette(cache.abs_path(cut_rel))
        conn.execute("UPDATE products SET cutout_path=%s, palette=%s WHERE id=%s",
                     (cut_rel, json.dumps(pal), prod["id"]))
    cutout_rgba = cv2.imread(str(cache.abs_path(cut_rel)), cv2.IMREAD_UNCHANGED)
    if cutout_rgba is None or cutout_rgba.shape[2] != 4:
        raise JobError("Product cutout could not be read back as RGBA.")

    # ------------------------------------------------------------ 2. script
    ev.status("writing_script", "Planning creative directions")
    providers = [f"{p['name']}/{p['model']}" for p in llm.chain("creative")]
    p_info = {"name": prod["name"], "description": prod["description"], "url": prod["url"]}

    def on_attempt(spec, status, code, ms):
        ev.usage("llm", spec["name"], spec["model"], status, ms, code)
        if status != "ok":
            ev.log("writing_script", f"LLM {spec['name']}/{spec['model']} failed ({code}); trying next provider")

    with timed("script"):
        k = cache.key("script", p=p_info, lang=lang, D=D, angle=ad["direction"], cta=ad["cta"], providers=providers,
                      v=PIPELINE_VERSION, templates=copywriter.TEMPLATES)
        hit = cache.get(conn, k)
        if hit:
            plan_all, source = hit["meta"]["plan"], hit["meta"]["source"]
            ev.log("writing_script", f"Reused script ({source})")
        else:
            if providers:
                ev.log("writing_script", f"Writing 3 directions with {providers[0]}")
            else:
                ev.log("writing_script", "No LLM provider configured: using built-in template writer")
            plan_all, source = copywriter.write_directions(p_info, lang, D, ad["direction"], ad["cta"],
                                                           on_attempt=on_attempt)
            if source == "template" and providers:
                ev.log("writing_script", "All LLM providers failed: using built-in template writer")
            cache.put(conn, k, "script", None, {"plan": plan_all, "source": source})
    direction = plan_all["directions"][0]
    scenes = [dict(s) for s in direction["scenes"]]
    ev.log("writing_script", f"Direction: {direction['title']} ({source})",
           {"angle": direction["angle"], "lines": [s["voice"] for s in scenes]})

    # ------------------------------------------------------------ 3. voice + script fit
    ev.status("generating_voice", "Generating voiceover")
    vname = voice.pick_voice(lang, ad["voice"])
    budget_s = D - LEAD - CTA_TAIL - GAP * (len(scenes) - 1)

    def synth_all(scs, speed):
        def one(s):
            kk = cache.key("tts", text=s["voice"], lang=lang, voice=vname, speed=round(speed, 3), v="kokoro1.0")
            h = cache.get(conn, kk)
            if h:
                return h["path"], h["meta"]
            out = cache_dir / f"{kk}.wav"
            meta = voice.synth(s["voice"], lang, vname, speed, out)
            cache.put(conn, kk, "tts", cache.rel(out), meta)
            return cache.rel(out), meta
        with ThreadPoolExecutor(2) as ex:
            return list(ex.map(one, scs))

    def fit_direction(scs):
        """Measure, then rewrite (LLM) and/or speed up within limits. Returns (scenes, res, total, speed, log)."""
        speed = 1.0
        res = synth_all(scs, speed)
        total = sum(m["seconds"] for _, m in res)
        log = [{"step": "measure", "speech_s": round(total, 2), "budget_s": round(budget_s, 2)}]
        if total > budget_s and source.startswith("llm"):
            words = sum(copywriter.word_count(s["voice"]) for s in scs)
            target_words = max(len(scs) * 2, int(words * budget_s / total * 0.95))
            ev.log("generating_voice", f"Script too long by {total - budget_s:.2f}s: rewriting to {target_words} words")
            new = copywriter.rewrite_shorter(scs, lang, target_words, on_attempt=on_attempt)
            if new:
                scs = new
                res = synth_all(scs, speed)
                total = sum(m["seconds"] for _, m in res)
                log.append({"step": "rewrite", "speech_s": round(total, 2)})
        if budget_s < total <= budget_s * MAX_SPEED:
            speed = min(MAX_SPEED, total / budget_s * 1.01)
            res = synth_all(scs, speed)
            total = sum(m["seconds"] for _, m in res)
            log.append({"step": "speed", "speed": round(speed, 3), "speech_s": round(total, 2)})
        return scs, res, total, speed, log

    with timed("voice"):
        fit_log, attempts = [], []
        chosen = None
        for d_idx, d in enumerate(plan_all["directions"]):
            scs, res, total, speed, log = fit_direction([dict(x) for x in d["scenes"]])
            engine = res[0][1]["engine"]
            ev.log("generating_voice", f"{d['title']}: {engine}:{vname} measured {total:.2f}s of speech "
                                       f"for a {budget_s:.2f}s budget" + (f" at {speed:.2f}x" if speed > 1 else ""))
            fit_log.append({"direction": d["angle"], "log": log})
            attempts.append((total, d_idx, scs, res, speed))
            if total <= budget_s:
                chosen = (d_idx, scs, res, total, speed)
                break
        if chosen is None:
            total, d_idx, scs, res, speed = min(attempts, key=lambda a: a[0])
            if any(x["purpose"] == "benefit" for x in scs):
                idx = [x["purpose"] for x in scs].index("benefit")
                scs.pop(idx)
                res.pop(idx)
                total = sum(m["seconds"] for _, m in res)
                budget_s = D - LEAD - CTA_TAIL - GAP * (len(scs) - 1)
                fit_log.append({"step": "drop_benefit", "speech_s": round(total, 2)})
                ev.log("generating_voice", "No direction fit with all scenes: dropped the benefit scene")
            if total > budget_s + 0.25:
                raise JobError(f"Script cannot fit {D}s: shortest option is {total:.2f}s of speech for a "
                               f"{budget_s:.2f}s budget. Choose a longer duration or a shorter CTA.")
            chosen = (d_idx, scs, res, total, speed)
        d_idx, scenes, res, total, speed = chosen
        direction = plan_all["directions"][d_idx]
        engine = res[0][1]["engine"]
        if d_idx > 0:
            ev.log("generating_voice", f"Switched to direction '{direction['title']}' because it fits {D}s")

    # scene timing from measured audio
    n = len(scenes)
    vd = [m["seconds"] for _, m in res]
    slack = max(0.0, D - sum(vd) - LEAD - GAP * (n - 1))
    shares = [0.4 if s["purpose"] == "cta" else 0.6 / max(1, n - 1) for s in scenes]
    norm = sum(shares)
    t = 0.0
    for i, s in enumerate(scenes):
        pre = LEAD if i == 0 else GAP
        d = pre + vd[i] + slack * shares[i] / norm
        s.update(start=round(t, 4), end=round(t + d, 4), voice_start=round(t + pre, 4), voice_dur=vd[i],
                 voice_path=res[i][0])
        t += d
    scenes[-1]["end"] = float(D)

    # ------------------------------------------------------------ 4. visuals
    ev.status("generating_visuals", "Building scene visuals")
    backgrounds, bg_sources = [], []
    with timed("visuals"):
        for i, s in enumerate(scenes):
            use_cf = visuals.cloudflare_enabled() and pref != "fast"
            kk = cache.key("bg", purpose=s["purpose"], pal=pal, aspect=aspect, seed=i, cf=use_cf,
                           model=config.CLOUDFLARE_IMAGE_MODEL if use_cf else "procedural-v1")
            h = cache.get(conn, kk)
            if h:
                backgrounds.append(cv2.imread(str(cache.abs_path(h["path"]))))
                bg_sources.append(h["meta"]["source"])
                continue
            img, src_name = None, "procedural"
            if use_cf:
                try:
                    raw, ms = visuals.cloudflare_background(visuals.background_prompt(s["purpose"], pal, None), seed=i)
                    img = visuals.fit_cover(raw, W, H)
                    src_name = f"cloudflare:{config.CLOUDFLARE_IMAGE_MODEL} ({raw.shape[1]}x{raw.shape[0]})"
                    ev.usage("image", "cloudflare", config.CLOUDFLARE_IMAGE_MODEL, "ok", ms)
                except Exception as e:
                    ev.usage("image", "cloudflare", config.CLOUDFLARE_IMAGE_MODEL, "error", None, type(e).__name__)
                    ev.log("generating_visuals", f"Cloudflare image failed ({e}); using procedural background")
            if img is None:
                img = visuals.procedural(s["purpose"], pal, W, H, seed=i, aspect=aspect)
            out = cache_dir / f"{kk}.png"
            cv2.imwrite(str(out), img)
            cache.put(conn, kk, "background", cache.rel(out), {"source": src_name})
            backgrounds.append(img)
            bg_sources.append(src_name)
        ev.log("generating_visuals", f"{len(backgrounds)} scene backgrounds ready", {"sources": bg_sources})

    # ------------------------------------------------------------ 5. optional AI hero clip
    hero = {}
    if video.enabled() and pref != "fast":
        ev.status("processing_video", f"Requesting AI hero clip from {config.HF_VIDEO_SPACE} (free queue, may wait)")
        kk = cache.key("hero", img=cache.file_hash(src), lang=lang, space=config.HF_VIDEO_SPACE, line=scenes[0]["voice"])
        h = cache.get(conn, kk)
        if h:
            hero[0] = str(cache.abs_path(h["path"]))
        else:
            out = cache_dir / f"{kk}.mp4"
            try:
                with timed("ai_video"):
                    meta = video.image_to_video(src, f"Smooth cinematic product shot of {prod['name']}, "
                                                     f"slow camera push-in, studio lighting", out)
                cache.put(conn, kk, "hero_clip", cache.rel(out), meta)
                ev.usage("video", "hf_zerogpu", meta["model"], "ok", meta["latency_ms"])
                hero[0] = str(out)
            except Exception as e:
                ev.usage("video", "hf_zerogpu", config.HF_VIDEO_SPACE, "error", None, type(e).__name__)
                ev.log("processing_video", f"AI video unavailable ({type(e).__name__}: {str(e)[:120]}); "
                                           f"using composited motion for the hook")
    else:
        why = "no AI video provider configured" if not video.enabled() else "Fast mode"
        ev.status("processing_video", f"AI video skipped ({why}); all scenes use composited product motion")

    # ------------------------------------------------------------ 6. audio + captions + render
    ev.status("rendering", f"Mixing audio and rendering {W}x{H} @ {fps}fps")
    with timed("render"):
        wav = ad_dir / "mix.wav"
        mix_stats = audio.mix(D, [(s["voice_start"], cache.abs_path(s["voice_path"])) for s in scenes],
                              [s["start"] for s in scenes[1:]], wav, seed=int(str(ad["id"])[:8], 16) % 1000)
        events = []
        font = captions.FONTS[lang]
        cta_text = ""
        for i, s in enumerate(scenes):
            pos = positions(aspect, s["purpose"], W, H)
            s["cta_y"] = pos["pill_y"]
            chunks = captions.timed_chunks(s["voice"], lang, s["voice_start"], s["voice_dur"], keep=[prod["name"]])
            norm = lambda x: "".join(ch for ch in x.lower() if ch.isalnum())
            if s["purpose"] == "cta" and norm(s.get("on_screen") or "") == norm(s["voice"]):
                chunks = []                      # the CTA pill already shows these exact words
            for j, (a, b, txt) in enumerate(chunks):
                end = chunks[j + 1][0] if j + 1 < len(chunks) else min(s["end"], b + 0.35)
                events.append({"kind": "caption", "start": a, "end": end, "text": txt,
                               "x": pos["caption"][0], "y": pos["caption"][1]})
            label = (s.get("on_screen") or "").strip()
            if s["purpose"] == "intro" and label:
                events.append({"kind": "headline", "start": s["start"], "end": s["end"], "text": label,
                               "x": pos["headline"][0], "y": pos["headline"][1]})
            elif s["purpose"] in ("hook", "benefit") and label and not hero.get(i):
                events.append({"kind": "tag", "start": s["start"] + 0.1, "end": s["end"], "text": label,
                               "x": pos["tag"][0], "y": pos["tag"][1]})
            elif s["purpose"] == "cta":
                cta_text = label or copywriter.DEFAULT_CTA[lang]
                events.append({"kind": "cta", "start": s["start"] + 0.12, "end": D, "text": cta_text,
                               "x": W / 2, "y": pos["pill_y"]})
        ass = ad_dir / "captions.ass"
        sizes = captions.build_ass(ass, W, H, lang, pal, events)
        out_mp4 = ad_dir / f"ad_{aspect.replace(':', 'x')}_{D}s_{lang}.mp4"

        def progress(f, total):
            ev.log("rendering", f"Rendered {f}/{total} frames")

        for i, s in enumerate(scenes):
            if i in hero:
                s["expected_h"] = None
            else:
                u = 0.5
                m = render.scene_motion(s["purpose"], u, (s["end"] - s["start"]) * u, aspect)
                s["expected_h"] = visuals.fit_height(aspect, s["purpose"], W, H, cutout_rgba.shape[1],
                                                     cutout_rgba.shape[0]) * m["scale"]
        stats = render.render(out_mp4, scenes=scenes, backgrounds=backgrounds, cutout_rgba=cutout_rgba,
                              aspect=aspect, duration=D, fps=fps, audio_path=wav, ass_path=ass, pal=pal, lang=lang,
                              preference=pref, cta_text=cta_text, cta_font=font["file"], cta_px=sizes["cta_px"], cta_box_px=sizes["cta_box_px"],
                              hero_clips=hero or None, log=progress)

    # ------------------------------------------------------------ 7. QA
    ev.log("rendering", "Running QA checks on exported file")
    voice_windows = [(s["voice_start"] + 0.05, s["voice_start"] + max(0.1, s["voice_dur"] - 0.05)) for s in scenes]
    report = qa.run(out_mp4, W=W, H=H, duration=D, scenes=scenes, cutout_rgba=cutout_rgba,
                    voice_windows=voice_windows, render_stats=stats)
    if not report["passed"]:
        failed = [c for c in report["checks"] if not c["ok"]]
        if any(c["retry_step"] == "render" for c in failed):
            ev.log("rendering", "QA failed on encode checks; re-rendering once from cached assets")
            stats = render.render(out_mp4, scenes=scenes, backgrounds=backgrounds, cutout_rgba=cutout_rgba,
                                  aspect=aspect, duration=D, fps=fps, audio_path=wav, ass_path=ass, pal=pal,
                                  lang=lang, preference=pref, cta_text=cta_text, cta_font=font["file"],
                                  cta_px=sizes["cta_px"], cta_box_px=sizes["cta_box_px"], hero_clips=hero or None)
            report = qa.run(out_mp4, W=W, H=H, duration=D, scenes=scenes, cutout_rgba=cutout_rgba,
                            voice_windows=voice_windows, render_stats=stats)

    # poster frame for the UI
    poster = ad_dir / "poster.jpg"
    fr = qa.frame_at(out_mp4, min(D - 0.5, scenes[-1]["start"] + 0.8), W, H)
    if fr is not None:
        cv2.imwrite(str(poster), fr, [cv2.IMWRITE_JPEG_QUALITY, 86])

    probe = qa.probe(out_mp4)
    vstream = next(s for s in probe["streams"] if s["codec_type"] == "video")
    meta = {
        "export_resolution": f"{vstream['width']}x{vstream['height']}",
        "source_resolution": {i: ("native (composited at export size)" if i not in hero else "AI clip (see provider)")
                              for i in range(len(scenes))},
        "upscaled": bool(hero), "fps": fps, "duration_s": float(probe["format"]["duration"]),
        "size_bytes": int(probe["format"]["size"]), "bitrate": int(probe["format"].get("bit_rate", 0)),
        "script_source": source, "voice": f"{engine}:{vname}", "voice_speed": round(speed, 3),
        "backgrounds": bg_sources, "ai_video": bool(hero), "timings_s": timings, "fit": fit_log,
        "total_s": round(time.time() - t_start, 2), "pipeline": PIPELINE_VERSION,
        "poster": cache.rel(poster) if poster.exists() else None,
    }
    conn.execute("DELETE FROM scenes WHERE ad_id=%s", (ad["id"],))
    for i, s in enumerate(scenes):
        conn.execute("INSERT INTO scenes (ad_id, idx, purpose, start_s, end_s, script_line, on_screen, visual, source_res) "
                     "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                     (ad["id"], i, s["purpose"], s["start"], s["end"], s["voice"], s.get("on_screen", ""),
                      json.dumps({"background": bg_sources[i], "template": s["purpose"], "ai_clip": i in hero}),
                      meta["source_resolution"][i]))
    plan = {"direction": direction | {"scenes": [{k: v for k, v in s.items() if k in
                                                   ("purpose", "voice", "on_screen", "start", "end")} for s in scenes]},
            "insight": plan_all.get("insight"), "source": source}
    conn.execute("UPDATE ads SET plan=%s, directions=%s, output_path=%s, output_meta=%s, qa_report=%s, "
                 "updated_at=now() WHERE id=%s",
                 (json.dumps(plan), json.dumps(plan_all["directions"]), cache.rel(out_mp4), json.dumps(meta),
                  json.dumps(report), ad["id"]))
    if not report["passed"]:
        failed = [c["check"] for c in report["checks"] if not c["ok"]]
        raise JobError(f"QA failed: {', '.join(failed)}. The file was kept for inspection; retry re-uses cached steps.")
    ev.status("completed", f"Ad ready: {meta['export_resolution']}, {meta['duration_s']:.2f}s, "
                           f"{meta['size_bytes'] // 1024} KB, rendered in {meta['total_s']}s",
              {"output": cache.rel(out_mp4)})
    return meta
