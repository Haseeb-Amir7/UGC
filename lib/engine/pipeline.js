const savedBrain = () => { try { return localStorage.getItem("lumio.brain") || "auto"; } catch { return "auto"; } };
// Ad generation in the browser. Hosted AI (script, voice, AI backgrounds) is called through our
// /api routes so API keys stay on the server; everything else runs locally in the tab.
import { STRUCTURES, DEFAULT_CTA, WORDS_PER_SEC, templateDirections, wordCount } from "../shared/copy";
import { ASPECTS } from "./layout";
import { makeCutout, palette, subjectLayer } from "./image";
import { procedural, backgroundPrompt, coverImage } from "./backgrounds";
import { loadFonts, timedChunks } from "./text";
import { decodeToMono, splitLines, resample, mix, SR } from "./audio";
import { pickCodecs, createEncoder } from "./encode";
import { renderVideo } from "./render";
import { runQa } from "./qa";

const LEAD = 0.12, GAP = 0.08, CTA_TAIL = 0.55, MAX_SPEED = 1.1;
const FPS = 30;

async function api(path, body, accessCode, asBlob = false) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", ...(accessCode ? { "x-access-code": accessCode } : {}) }, body: JSON.stringify(body) });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code || String(r.status); e.status = r.status; throw e;
  }
  return asBlob ? { blob: await r.blob(), headers: r.headers } : r.json();
}

export async function generateAd(input, emit) {
  const t0 = performance.now();
  const { file, name, description, lang, duration, aspect, angle, cta, voiceMode, voiceFile, voice, tone, music = true, views = [], sceneBackground = null, gallery = null, textStyle = "editorial", accessCode, aiBackgrounds, preference } = input;
  const [W, H] = ASPECTS[aspect];
  const log = (status, message, data) => emit({ status, message, data, at: Date.now() });
  const timings = {};
  const mark = (k, t) => (timings[k] = Math.round((performance.now() - t) / 100) / 10);

  // 1. product -------------------------------------------------------------------------------
  log("analyzing_product", "Checking your browser can encode MP4");
  const codecs = await pickCodecs(W, H, FPS);
  await loadFonts();
  let t = performance.now();
  const cutout = await makeCutout(file, (m) => log("analyzing_product", m));
  const pal = palette(cutout.canvas);
  log("analyzing_product", `Product cutout ready via ${cutout.method}`, { coverage: cutout.coverage });
  const viewCuts = [];
  for (const v of views) {
    const c = await makeCutout(v.file, () => {});
    viewCuts.push({ angle: v.angle, ai: Boolean(v.ai), cut: c.canvas });
  }
  if (viewCuts.length) log("analyzing_product", `${viewCuts.length} extra product angle(s) ready: ${viewCuts.map((v) => v.angle + (v.ai ? " (AI)" : "")).join(", ")}`);
  mark("cutout", t);

  // 2. script --------------------------------------------------------------------------------
  log("writing_script", "Writing 3 creative directions");
  t = performance.now();
  const product = { name: name.trim(), description: description || "" };
  let plan, source, attempts = [];
  try {
    ({ plan, source, attempts } = await api("/api/script", { mode: "write", product, lang, duration, angle, cta, brain: savedBrain() }, accessCode));
  } catch (e) {
    if (e.code === "access") throw new Error("Wrong or missing access code.");
    plan = templateDirections(product, lang, duration, cta, angle); source = "template (script API unreachable)";
  }
  for (const a of attempts.filter((x) => x.status !== "ok")) log("writing_script", `${a.provider} failed (${a.code}); tried next`);
  log("writing_script", source.startsWith("llm") ? `Script by ${source.slice(4)}` : "No script AI configured: used built-in templates");
  mark("script", t);

  // 3. voice + fit ---------------------------------------------------------------------------
  t = performance.now();
  let mode = voiceMode;
  let voiceSource = "none";
  let budget = (n) => duration - LEAD - CTA_TAIL - GAP * (n - 1);
  let chosen = null, speed = 1, splitMethod = null;

  const measureAi = async (scenes) => {
    const { blob, headers } = await api("/api/voice", { lines: scenes.map((s) => s.voice), lang, voice, tone }, accessCode, true);
    voiceSource = headers.get("X-Voice-Model") || "gemini";
    const mono = await decodeToMono(await blob.arrayBuffer());
    const { parts, method } = splitLines(mono, scenes.map((s) => s.voice));
    splitMethod = method;
    return parts;
  };
  const estimate = (scenes) => scenes.map((s) => new Float32Array(Math.round((wordCount(s.voice) / WORDS_PER_SEC[lang]) * SR)));

  if (mode === "upload") {
    log("generating_voice", "Reading your voiceover file");
    const mono = await decodeToMono(await voiceFile.arrayBuffer());
    const d = plan.directions[0];
    const { parts, method } = splitLines(mono, d.scenes.map((s) => s.voice));
    splitMethod = method; voiceSource = `upload:${voiceFile.name}`;
    chosen = { d, scenes: d.scenes.map((s) => ({ ...s })), parts };
  } else if (mode === "ai") {
    log("generating_voice", "Generating voiceover (Gemini TTS, 1 request)");
    const d = plan.directions[0];
    let scenes = d.scenes.map((s) => ({ ...s }));
    try {
      let parts = await measureAi(scenes);
      let total = parts.reduce((a, p) => a + p.length, 0) / SR;
      log("generating_voice", `Measured ${total.toFixed(2)}s of speech for a ${budget(scenes.length).toFixed(2)}s budget (${splitMethod} split)`);
      if (total > budget(scenes.length) * MAX_SPEED && source.startsWith("llm")) {
        const words = scenes.reduce((a, s) => a + wordCount(s.voice), 0);
        const maxWords = Math.max(scenes.length * 2, Math.floor((words * budget(scenes.length)) / total * 0.95));
        log("generating_voice", `Too long: asking the script AI for ${maxWords} words, then 1 more voice request`);
        const r = await api("/api/script", { mode: "shorten", scenes, lang, maxWords, brain: savedBrain() }, accessCode).catch(() => ({}));
        if (r.scenes) { scenes = r.scenes; parts = await measureAi(scenes); }
      }
      chosen = { d, scenes, parts };
    } catch (e) {
      if (e.code === "access") throw new Error("Wrong or missing access code.");
      const why = e.code === "quota" ? "daily free voice quota used up" : e.code === "not_configured" ? "no GEMINI_API_KEY on the server" : `voice API failed (${e.message})`;
      log("generating_voice", `AI voice unavailable: ${why}. Continuing without voiceover (captions + music).`);
      mode = "none";
    }
  }
  if (mode === "none") {
    const d = plan.directions.find((x) => estimate(x.scenes).reduce((a, p) => a + p.length, 0) / SR <= budget(x.scenes.length)) || plan.directions[0];
    chosen = { d, scenes: d.scenes.map((s) => ({ ...s })), parts: estimate(d.scenes), silent: true };
    voiceSource = "none";
  }

  let { scenes, parts } = chosen;
  let total = parts.reduce((a, p) => a + p.length, 0) / SR;
  if (chosen.silent && total > budget(scenes.length)) {
    // no voice: nothing is spoken, so the caption timing can simply be compressed to fit
    const f = budget(scenes.length) / total;
    parts = parts.map((p) => new Float32Array(Math.floor(p.length * f)));
    total = parts.reduce((a, p) => a + p.length, 0) / SR;
    log("writing_script", "No voiceover: caption timing tightened to fit the duration");
  }
  if (total > budget(scenes.length) && total <= budget(scenes.length) * MAX_SPEED && !chosen.silent) {
    speed = Math.min(MAX_SPEED, (total / budget(scenes.length)) * 1.01);
    parts = parts.map((p) => resample(p, speed));
    total = parts.reduce((a, p) => a + p.length, 0) / SR;
    log("generating_voice", `Adjusted delivery speed to ${speed.toFixed(2)}x`);
  }
  if (total > budget(scenes.length) && scenes.some((s) => s.purpose === "benefit")) {
    const i = scenes.findIndex((s) => s.purpose === "benefit");
    scenes.splice(i, 1); parts.splice(i, 1);
    total = parts.reduce((a, p) => a + p.length, 0) / SR;
    log("generating_voice", "Dropped the benefit scene to fit the duration");
  }
  if (total > budget(scenes.length) + 0.25) {
    throw new Error(`The voiceover is ${total.toFixed(1)}s but a ${duration}s ad only has room for ${budget(scenes.length).toFixed(1)}s. Choose a longer duration${mode === "upload" ? " or record a shorter voiceover" : ""}.`);
  }
  mark("voice", t);

  // scene timing from measured (or estimated) audio
  const vd = parts.map((p) => p.length / SR);
  const n = scenes.length;
  const slack = Math.max(0, duration - vd.reduce((a, b) => a + b, 0) - LEAD - GAP * (n - 1));
  const shares = scenes.map((s) => (s.purpose === "cta" ? 0.4 : 0.6 / Math.max(1, n - 1)));
  const norm = shares.reduce((a, b) => a + b, 0);
  let tt = 0;
  scenes.forEach((s, i) => {
    const pre = i === 0 ? LEAD : GAP;
    const d = pre + vd[i] + (slack * shares[i]) / norm;
    Object.assign(s, { start: tt, end: tt + d, voiceStart: tt + pre, voiceDur: vd[i] });
    s.captions = timedChunks(s.voice, s.voiceStart, s.voiceDur, [product.name]);
    tt += d;
  });
  scenes[n - 1].end = duration;

  // product turns: side/back views orbit in the benefit scene, top/bottom views tilt in the intro
  const byAngle = Object.fromEntries(viewCuts.map((v) => [v.angle, v.cut]));
  const front = { cut: cutout.canvas };
  const orbit = ["right", "back", "left"].filter((a) => byAngle[a]).map((a) => ({ cut: byAngle[a], axis: "h" }));
  const tilt = [];
  if (byAngle.bottom) tilt.push({ cut: byAngle.bottom, axis: "v" });
  tilt.push({ ...front, axis: "v", dir: 1 });
  if (byAngle.top) tilt.push({ cut: byAngle.top, axis: "v", dir: 1 });
  const intro = scenes.find((s) => s.purpose === "intro");
  const benefit = scenes.find((s) => s.purpose === "benefit");
  if (orbit.length) (benefit || intro).seq = [front, ...orbit, { ...front, axis: "h" }];
  if (tilt.length > 1 && intro) intro.seq = intro.seq ? [...tilt, ...intro.seq.slice(1)] : tilt;

  // photo-led ad: the user's selected images become the scenes
  if (gallery?.length) {
    const bmps = await Promise.all(gallery.map((b) => createImageBitmap(b)));
    const maxImgs = Math.max(n, Math.floor(duration / 0.75));
    const fit = bmps.slice(0, maxImgs);
    if (bmps.length > fit.length) log("generating_visuals", `${bmps.length} images selected; a ${duration}s ad fits ${fit.length}, so the first ${fit.length} are used`);
    log("generating_visuals", "Separating subject from background in each image for depth motion");
    const use = [];
    const td = performance.now();
    const topLight = (img) => {   // light top area -> dark text, no dark gradient
      const c = new OffscreenCanvas(24, 24), x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, img.width, img.height * 0.25, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data; let l = 0;
      for (let i = 0; i < d.length; i += 4) l += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      return l / (d.length / 4) / 255 > 0.62;
    };
    for (const img of fit) use.push({ img, layer: await subjectLayer(img, 768).catch(() => null), light: topLight(img) });
    mark("depth", td);
    log("generating_visuals", `Depth motion on ${use.filter((u) => u.layer).length} of ${use.length} images (the rest get a plain camera move)`);
    // share images across scenes in proportion to scene length (every scene gets at least one)
    let cursor = 0;
    scenes.forEach((s, i) => {
      const left = n - i - 1;
      const want = i === n - 1 ? use.length - cursor : Math.max(1, Math.round(((s.end - s.start) / duration) * use.length));
      const count = Math.max(1, Math.min(want, use.length - cursor - left));
      s.images = count > 0 && cursor < use.length ? use.slice(cursor, cursor + count) : [use[i % use.length]];
      s.imageOffset = cursor;
      cursor += Math.max(0, count);
    });
    log("generating_visuals", `Photo ad: ${use.length} images across ${n} scenes`);
  }

  // 4. visuals --------------------------------------------------------------------------------
  if (!gallery?.length) log("generating_visuals", "Building scene backgrounds");
  t = performance.now();
  const backgrounds = [], bgSources = [];
  const frameBg = sceneBackground ? coverImage(await createImageBitmap(sceneBackground.blob), W, H) : null;
  if (frameBg) log("generating_visuals", `Using your "${sceneBackground.name}" frame as the background for every scene`);
  for (let i = 0; i < n; i++) {
    if (gallery?.length) { backgrounds.push(null); bgSources.push("photo set"); continue; }
    if (frameBg) { backgrounds.push(frameBg); bgSources.push(`frame:${sceneBackground.name}`); continue; }
    let bg = null, src = "procedural";
    if (aiBackgrounds && preference !== "fast") {
      try {
        const { blob, headers } = await api("/api/background", { prompt: backgroundPrompt(scenes[i].purpose, pal), seed: i }, accessCode, true);
        bg = coverImage(await createImageBitmap(blob), W, H); src = headers.get("X-Image-Model") || "cloudflare";
      } catch (e) {
        if (i === 0) log("generating_visuals", `AI background unavailable (${e.code || e.message}); using studio backgrounds`);
      }
    }
    backgrounds.push(bg || procedural(scenes[i].purpose, pal, W, H, aspect, i)); bgSources.push(src);
  }
  mark("visuals", t);
  log("processing_video", gallery?.length ? "Animating your selected images: depth motion and hard cuts" :
    "AI video clips are not used: no free video API available. All scenes use your real product with motion.");

  // 5. audio + render -------------------------------------------------------------------------
  log("rendering", `Rendering ${W}x${H} @ ${FPS}fps in your browser (${codecs.audioName ? codecs.audioName.toUpperCase() : "no"} audio)`);
  t = performance.now();
  const audio = mix(duration, chosen.silent ? [] : scenes.map((s, i) => ({ start: s.voiceStart, samples: parts[i] })), scenes.slice(1).map((s) => s.start), (name.length * 31) % 1000, music);
  const encoder = createEncoder({ W, H, fps: FPS, codecs });
  const sampleTimes = scenes.map((s) => (s.start + s.end) / 2);
  const events = (await import("./render")).buildEvents(scenes, { aspect, W, H, lang, productName: product.name, defaultCta: DEFAULT_CTA[lang], gallery: Boolean(gallery?.length), style: textStyle });
  const out = await renderVideo({ scenes, backgrounds, cut: cutout.canvas, aspect, duration, fps: FPS, lang, pal, events, encoder,
    sampleTimes, onProgress: (f, total) => log("rendering", `Rendered ${f}/${total} frames`) });
  encoder.addAudio(audio.left, audio.right);
  const blob = await encoder.finish();
  mark("render", t);

  // 6. QA --------------------------------------------------------------------------------------
  log("rendering", "Running quality checks on the exported file");
  const qa = await runQa(blob, { W, H, duration, fps: FPS, scenes, samples: out.samples, sampleTimes, hasVoice: !chosen.silent, expectAudio: !chosen.silent || music, audioCodec: codecs.audioName });
  const poster = await (out.poster.convertToBlob ? out.poster.convertToBlob({ type: "image/jpeg", quality: 0.85 }) : new Promise((r) => out.poster.toBlob(r, "image/jpeg", 0.85)));
  const meta = {
    export_resolution: `${W}x${H}`, fps: FPS, duration_s: qa.duration, size_bytes: blob.size, audio_codec: codecs.audioName,
    script_source: source, direction: chosen.d.title, voice: voiceSource, voice_speed: Math.round(speed * 100) / 100, split: splitMethod,
    cutout: cutout.method, gallery: gallery?.length || 0, depth_layers: scenes.reduce((a, s) => a + (s.images || []).filter((u) => u.layer).length, 0), text_style: textStyle, views: viewCuts.map((v) => v.angle + (v.ai ? " (AI)" : "")), music, backgrounds: bgSources, ai_video: false, timings_s: timings,
    total_s: Math.round((performance.now() - t0) / 100) / 10, palette: pal,
  };
  if (!qa.passed) log("failed", `QA failed: ${qa.checks.filter((c) => !c.ok).map((c) => c.check).join(", ")}`);
  else log("completed", `Ad ready: ${W}x${H}, ${qa.duration.toFixed(2)}s, ${(blob.size / 1048576).toFixed(1)} MB, made in ${meta.total_s}s`);
  return { blob, poster, meta, qa, scenes: scenes.map(({ purpose, voice, on_screen, start, end }) => ({ purpose, voice, on_screen, start, end })) };
}

export { STRUCTURES };
