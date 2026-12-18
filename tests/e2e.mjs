// End-to-end test: drives the real Studio UI in headless Chromium and saves the MP4s it makes.
// Usage: BASE=http://localhost:3000 node tests/e2e.mjs   (needs puppeteer-core + @sparticuz/chromium)
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE || "http://localhost:3000";
const FIX = process.env.FIXTURES || path.resolve("fixtures");
const OUT = process.env.OUT || path.resolve("tests/out");
fs.mkdirSync(OUT, { recursive: true });

const cases = JSON.parse(process.env.CASES || JSON.stringify([
  { id: "en_10_916", photo: "serum.jpg", name: "LUMA Glow Serum", desc: "A lightweight vitamin C serum for dull skin. Absorbs fast, no sticky feel.", lang: "English", dur: "10s", fmt: "9:16", voice: "AI voice" },
]));

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, "--autoplay-policy=no-user-gesture-required"], headless: true });
const results = [];
for (const c of cases) {
  const page = await browser.newPage();
  page.on("console", (m) => { if (m.type() === "error") console.log(`[${c.id}] console:`, m.text().slice(0, 200)); });
  page.on("pageerror", (e) => console.log(`[${c.id}] pageerror:`, e.message));
  await page.goto(BASE, { waitUntil: "networkidle0" });
  const input = await page.$('input[data-testid="photo"]');
  await input.uploadFile(path.join(FIX, c.photo));
  await page.type("#name", c.name);
  if (c.desc) await page.type("#description", c.desc);
  if (c.code) await page.type("#code", c.code);
  const click = (group, label) => page.evaluate((g, l) => { const b = [...document.querySelectorAll(`[aria-label="${g}"] button`)].find((x) => x.textContent.trim().startsWith(l)); if (!b) throw new Error(`no ${g}/${l}`); b.click(); }, group, label);
  for (const a of c.aiViews || []) {
    await page.evaluate((id) => [...document.querySelectorAll(`[data-testid="angle-${id}"] button`)].find((b) => b.textContent === "AI").click(), a);
    await page.waitForFunction((id) => document.querySelector(`[data-testid="angle-${id}"] img`), { timeout: 60000 }, a);
  }
  for (const [a, f] of Object.entries(c.photoViews || {})) { const inp = await page.$(`[data-testid="angle-${a}"] input[type=file]`); await inp.uploadFile(path.join(FIX, f)); }
  if (c.set) {
    // bulk photo set -> select -> video
    if (c.set.pack === "classic") await click("Pack", "Classic");
    if (c.set.category) await page.select("#ptype", c.set.category);
    if (c.set.backdrop) await page.click(`.swatches [aria-label="${c.set.backdrop}"]`);
    if (c.set.noText) await click("Overlay", "No text");
    if (c.set.headline) await page.type('[data-testid="headline"]', c.set.headline);
    if (c.set.people) await click("People", c.set.people);
    await click("Frame size", c.set.size || "9:16");
    await click("Variations", String(c.set.count));
    await click("Language", c.lang); await click("Duration", c.dur); await click("Format", c.fmt); await click("Voice", c.voice);
    if (c.textStyle) await click("Text style", c.textStyle);
    if (c.set.suggest) {
      await page.click('[data-testid="suggest"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="headline"]').value, { timeout: 30000 });
      console.log(`[${c.id}] suggested headline: ${await page.$eval('[data-testid="headline"]', (e) => e.value)}`);
    }
    await page.evaluate(() => [...document.querySelectorAll('[data-testid="frames"] button.btn-primary')][0].click());
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="frame-result"]').length >= n || document.querySelector('[data-testid="frames"] .error-box'), { timeout: 300000 }, c.set.count);
    const n = await page.evaluate(() => document.querySelectorAll('[data-testid="frame-result"]').length);
    console.log(`[${c.id}] ${n} images in the set`);
    const msg = await page.evaluate(() => document.querySelector('[data-testid="frames"] .error-box')?.textContent);
    if (msg) console.log(`[${c.id}] message: ${msg}`);
    await new Promise((r) => setTimeout(r, 2500));   // headline overlay is applied after a short debounce
    const imgs = await page.evaluate(async () => Promise.all([...document.querySelectorAll('[data-testid="frame-result"] img')].map(async (im) => {
      const b = new Uint8Array(await (await fetch(im.src)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); })));
    imgs.forEach((b64, i) => fs.writeFileSync(path.join(OUT, `${c.id}_img${i + 1}.png`), Buffer.from(b64, "base64")));
    for (const i of c.set.unselect || []) await page.evaluate((k) => document.querySelectorAll('[data-testid="frame-result"]')[k].click(), i);
    const t0 = Date.now();
    await page.click('[data-testid="make-video"]');
    await page.waitForFunction(() => window.__lastAd || window.__lastError, { timeout: 300000 });
    const res = await page.evaluate(async () => {
      if (window.__lastError) return { error: window.__lastError };
      const v = document.querySelector('[data-testid="result"] video');
      const u = new Uint8Array(await (await fetch(v.src)).arrayBuffer()); let bin = ""; for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
      return { b64: btoa(bin), meta: window.__lastAd.meta, qa: window.__lastAd.qa, log: [...document.querySelectorAll('[data-testid="log"] span')].map((s) => s.textContent) };
    });
    if (res.error) { console.log(`FAIL ${c.id}: ${res.error}`); results.push({ id: c.id, ok: false }); }
    else {
      fs.writeFileSync(path.join(OUT, `${c.id}.mp4`), Buffer.from(res.b64, "base64"));
      if (c.screenshot) await page.screenshot({ path: path.join(OUT, `${c.id}_ui.png`), fullPage: true });
      console.log(`${res.qa.passed ? "PASS" : "QA-FAIL"} ${c.id} (${((Date.now() - t0) / 1000).toFixed(1)}s) gallery=${res.meta.gallery} depth=${res.meta.depth_layers} style=${res.meta.text_style}`);
      for (const ch of res.qa.checks) console.log(`  ${ch.ok ? "ok " : "BAD"} ${ch.check}: ${typeof ch.detail === "string" ? ch.detail : JSON.stringify(ch.detail)}`);
      console.log(res.log.filter((l) => !l.startsWith("Rendered")).join("\n"));
      results.push({ id: c.id, ok: res.qa.passed });
    }
    await page.close(); continue;
  }
  await click("Language", c.lang); await click("Duration", c.dur); await click("Format", c.fmt); await click("Voice", c.voice);
  if (c.voiceName) await page.select("#voice", c.voiceName);
  if (c.tone) await click("Tone", c.tone);
  if (c.music) await click("Music", c.music);
  if (c.voiceFile) { await new Promise((r) => setTimeout(r, 200)); const v = await page.$('input[data-testid="voice"]'); await v.uploadFile(c.voiceFile); }
  const t0 = Date.now();
  await page.click("button.btn-primary");
  await page.waitForFunction(() => window.__lastAd || window.__lastError, { timeout: 300000 });
  const res = await page.evaluate(async () => {
    if (window.__lastError) return { error: window.__lastError, log: [...document.querySelectorAll('[data-testid="log"] span')].map((s) => s.textContent) };
    const v = document.querySelector('[data-testid="result"] video');
    const buf = await (await fetch(v.src)).arrayBuffer();
    let bin = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
    return { b64: btoa(bin), meta: window.__lastAd.meta, qa: window.__lastAd.qa, log: [...document.querySelectorAll('[data-testid="log"] span')].map((s) => s.textContent) };
  });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (res.error) { console.log(`FAIL ${c.id} (${secs}s): ${res.error}`); console.log(res.log.join("\n")); results.push({ id: c.id, ok: false, error: res.error }); }
  else {
    const file = path.join(OUT, `${c.id}.mp4`);
    fs.writeFileSync(file, Buffer.from(res.b64, "base64"));
    if (c.screenshot) await page.screenshot({ path: path.join(OUT, `${c.id}_ui.png`), fullPage: true });
    console.log(`${res.qa.passed ? "PASS" : "QA-FAIL"} ${c.id} (${secs}s) -> ${file}`);
    console.log("  meta:", JSON.stringify({ script: res.meta.script_source, voice: res.meta.voice, speed: res.meta.voice_speed, split: res.meta.split, audio: res.meta.audio_codec, cutout: res.meta.cutout, bg: res.meta.backgrounds[0], timings: res.meta.timings_s }));
    for (const ch of res.qa.checks) console.log(`  ${ch.ok ? "ok " : "BAD"} ${ch.check}: ${typeof ch.detail === "string" ? ch.detail : JSON.stringify(ch.detail)}`);
    if (c.printLog) console.log(res.log.join("\n"));
    results.push({ id: c.id, ok: res.qa.passed, file });
  }
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
