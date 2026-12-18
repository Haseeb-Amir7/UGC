// End-to-end test of the Photoshoot page in headless Chromium against mock providers.
// Usage: BASE=http://localhost:3000 CASES='[...]' node tests/shoot-e2e.mjs
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE || "http://localhost:3000";
const FIX = process.env.FIXTURES || path.resolve("fixtures");
const OUT = process.env.OUT || path.resolve("tests/out");
fs.mkdirSync(OUT, { recursive: true });
const cases = JSON.parse(process.env.CASES);

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
let failed = 0;
for (const c of cases) {
  const t0 = Date.now();
  const page = await browser.newPage();
  if (c.puterStub) await page.evaluateOnNewDocument(() => {
    window.__puterCalls = [];
    window.puter = { ai: { txt2img: async (prompt, o) => {
      window.__puterCalls.push({ model: o.model, refs: (o.input_images || []).length, scene: /empty|no products/i.test(prompt) });
      const c = document.createElement("canvas"); c.width = 800; c.height = 1000; const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, "#d9c7b0"); g.addColorStop(1, "#6b5a48"); x.fillStyle = g; x.fillRect(0, 0, 800, 1000);
      const img = new Image(); img.src = c.toDataURL("image/png"); return img; } } };
  });
  page.on("pageerror", (e) => console.log(`[${c.id}] pageerror:`, e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log(`[${c.id}] console:`, m.text().slice(0, 200)); });
  const dl = path.join(OUT, `${c.id}_dl`); fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
  const cdp = await page.createCDPSession(); await cdp.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: dl });
  try {
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${BASE}/studio`, { waitUntil: "networkidle0" });
    if (c.shotEmpty) await page.screenshot({ path: path.join(OUT, `${c.id}_ui_empty.png`) });
    await (await page.$('input[data-testid="shoot-photo"]')).uploadFile(path.join(FIX, c.photo));
    if (c.extras) await (await page.$('input[data-testid="shoot-extra"]')).uploadFile(...c.extras.map((f) => path.join(FIX, f)));
    if (c.name) { await page.click('[data-testid="open-settings"]'); await new Promise((r) => setTimeout(r, 300)); await page.$eval('[aria-label="Product name"]', (e) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(e, ""); e.dispatchEvent(new Event("input", { bubbles: true })); }); await page.type('[aria-label="Product name"]', c.name); await page.click(".scrim"); await new Promise((r) => setTimeout(r, 300)); }
    if (c.prompt) await page.type('[data-testid="prompt"]', c.prompt);
    const POP = { aspect: "aspect", count: "count", engine: "engine", variants: "variants", scene: "scene", cast: "cast" };
    const pick = async (group, value) => {
      if (!(await page.$(`[data-testid="${group}-${value}"]`))) await page.click(`[data-testid="pop-${POP[group]}"]`);
      await page.waitForSelector(`[data-testid="${group}-${value}"]`); await page.click(`[data-testid="${group}-${value}"]`);
      await page.keyboard.press("Escape"); await new Promise((r) => setTimeout(r, 150));
    };
    if (c.aspect) await pick("aspect", c.aspect);
    if (c.count) await pick("count", c.count);
    if (c.engine) await pick("engine", c.engine);
    if (c.styleImg) {
      await (await page.$('input[data-testid="style-file"]')).uploadFile(path.join(FIX, c.styleImg));
      await page.waitForFunction(() => { const v = document.querySelector('[data-testid="pop-style"]'); return v && /Reference/.test(v.textContent); }, { timeout: 60000 });
      console.log(`[${c.id}] style reference loaded`);
    }
    if (c.brain) { if (!(await page.$(`[data-testid="brain-${c.brain}"]`))) await page.click('[data-testid="pop-engine"]'); await page.waitForSelector(`[data-testid="brain-${c.brain}"]`); await page.click(`[data-testid="brain-${c.brain}"]`); await page.keyboard.press("Escape"); }
    if (c.pmodel) { if (!(await page.$(`[data-testid="pmodel-${c.pmodel}"]`))) await page.click('[data-testid="pop-engine"]'); await page.waitForSelector(`[data-testid="pmodel-${c.pmodel}"]`); await page.click(`[data-testid="pmodel-${c.pmodel}"]`); await page.keyboard.press("Escape"); }
    if (c.variants !== undefined) await pick("variants", c.variants);
    if (c.cast) await pick("cast", c.cast);
    if (c.scene) await pick("scene", c.scene);
    await page.waitForFunction(() => !document.querySelector('[data-testid="run"]').disabled);
    await page.click('[data-testid="run"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="profile"] .facts'), { timeout: 60000 });
    if (c.shotBusy) { await new Promise((r) => setTimeout(r, 1500)); await page.screenshot({ path: path.join(OUT, `${c.id}_ui_busy.png`) }); }
    await page.evaluate(() => [...document.querySelectorAll('[data-testid="profile"] button')].find((b) => b.textContent === "Edit details")?.click());
    const prof = await page.evaluate(() => ({ cat: document.querySelector('[data-testid="category"]').value, text: document.querySelector('[data-testid="visible-text"]').value,
      src: document.querySelector('[data-testid="profile"] .msg-head .small')?.textContent }));
    console.log(`[${c.id}] analysis: ${prof.cat} | text "${prof.text}" | ${prof.src}`);
    if (c.expectCat && prof.cat !== c.expectCat) throw new Error(`category ${prof.cat} != ${c.expectCat}`);
    if (c.brain && c.brain !== "auto") {
      const by = await page.$eval('[data-testid="copy-by"]', (e) => e.textContent).catch(() => "");
      console.log(`[${c.id}] copy: ${by.slice(0, 160)}`);
      if (c.expectCopy && !by.includes(c.expectCopy)) throw new Error(`copy-by missing "${c.expectCopy}": ${by}`);
    }
    for (let t = 0; t < 900; t++) { await new Promise((r) => setTimeout(r, 1000)); if (await page.evaluate(() => document.querySelector('[data-testid="run"]')?.dataset.state === "idle")) break; }
    const plan = await page.$$eval('[data-testid="shot"] figcaption b', (els) => els.map((e) => e.textContent));
    console.log(`[${c.id}] shots: ${plan.join(" | ")}`);
    if (c.shotDone) await page.screenshot({ path: path.join(OUT, `${c.id}_ui_done.png`) });
    if (c.shotCredits) { await page.click('[data-testid="credits"]'); await page.waitForSelector('[data-testid="credits-panel"]'); await new Promise((r) => setTimeout(r, 400));
      console.log(`[${c.id}] credits: ${await page.$eval('[data-testid="credits-left"]', (e) => e.textContent)} left | pools: ${await page.$$eval('.pool', (els) => els.map((e) => e.className.replace("pool ", "") + ":" + e.querySelector(".pool-num").textContent).join(", "))}`);
      await page.click('[data-testid="credits"]'); await page.click('[data-testid="pop-engine"]'); await new Promise((r) => setTimeout(r, 300));
      console.log(`[${c.id}] engines: ${await page.$$eval('.eng', (els) => els.map((e) => `${e.dataset.testid.slice(7)}${e.disabled ? "(grey: " + e.querySelector(".eng-side small").textContent + ")" : ""}`).join(", "))}`);
      await page.screenshot({ path: path.join(OUT, `${c.id}_ui_engines.png`) }); await page.keyboard.press("Escape");
      await page.click('[data-testid="credits"]'); await page.waitForSelector('[data-testid="credits-panel"]'); await page.screenshot({ path: path.join(OUT, `${c.id}_ui_credits.png`) }); await page.click('[data-testid="credits"]'); }
    const shots = await page.$$eval('[data-testid="shot"]', (els) => els.map((e) => ({ title: e.querySelector("figcaption b").textContent, chips: [...e.querySelectorAll(".chip")].map((x) => x.textContent), ai: Boolean(e.querySelector(".tag.tl")) })));
    const err = await page.evaluate(() => document.querySelector('[data-testid="shoot-error"]')?.textContent);
    if (err) console.log(`[${c.id}] message: ${err}`);
    shots.forEach((s, i) => console.log(`  ${i + 1}. ${s.title} | ${s.chips.join(" | ")}${s.ai ? " | AI interpretation" : ""}`));
    const imgs = await page.$$eval('[data-testid="shot"] img', (els) => Promise.all(els.map(async (e) => { const b = await (await fetch(e.src)).blob(); const r = new FileReader(); return new Promise((res) => { r.onload = () => res(r.result); r.readAsDataURL(b); }); })));
    imgs.forEach((d, i) => fs.writeFileSync(path.join(OUT, `${c.id}_${String(i + 1).padStart(2, "0")}.png`), Buffer.from(d.split(",")[1], "base64")));
    if (shots.length < (c.minShots ?? c.count ?? 8)) throw new Error(`only ${shots.length} images`);
    if (c.zip) {
      await page.click('[data-testid="zip"]');
      await new Promise((r) => setTimeout(r, 3000));
      const z = fs.readdirSync(dl).find((f) => f.endsWith(".zip"));
      if (!z) throw new Error("no zip downloaded");
      const list = (await import("node:child_process")).execFileSync("unzip", ["-l", path.join(dl, z)]).toString();
      console.log(`[${c.id}] zip ${z}: ${list.trim().split("\n").slice(-1)[0].trim()}`);
    }
    if (c.expectCast) {
      const has = await page.$('[data-testid="castref"] img');
      console.log(`[${c.id}] model reference shown: ${Boolean(has)}`);
      if (!has) throw new Error("no model reference image");
    }
    if (c.regenerate) {
      // first AI tile (has a Regenerate button; covers and variants do not)
      const k = await page.evaluate(() => [...document.querySelectorAll('[data-testid="shot"]')].findIndex((t) => t.querySelector('.tile-bar button[title="Regenerate"]')));
      if (k < 0) throw new Error("no regeneratable tile");
      const before = await page.evaluate((k) => document.querySelectorAll('[data-testid="shot"]')[k].querySelector("img").src, k);
      await page.evaluate((k) => document.querySelectorAll('[data-testid="shot"]')[k].querySelector('.tile-bar button[title="Regenerate"]').click(), k);
      await page.waitForFunction((b, k) => document.querySelectorAll('[data-testid="shot"]')[k]?.querySelector("img")?.src !== b && document.querySelector('[data-testid="run"]').dataset.state === "idle", { timeout: 120000 }, before, k);
      console.log(`[${c.id}] regenerate: ok`);
      await page.evaluate((k) => { const b = [...document.querySelectorAll('[data-testid="shot"]')[k].querySelectorAll(".tile-bar button")]; b[b.findIndex((x) => x.title === "Regenerate") + 1].click(); }, k);
      await page.waitForSelector('[data-testid="shot"] textarea');
      await page.evaluate(() => { const t = document.querySelector('[data-testid="shot"] textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(t, t.value + " Add a single red rose."); t.dispatchEvent(new Event("input", { bubbles: true })); });
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="shot"] .edit-box button')].find((b) => b.textContent.startsWith("Generate with")).click());
      await page.waitForFunction(() => !document.querySelector('[data-testid="shot"] textarea') && document.querySelector('[data-testid="run"]').dataset.state === "idle", { timeout: 120000 });
      console.log(`[${c.id}] edit prompt: ok`);
    }
    if (c.save) {
      await page.click('[data-testid="save-project"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="save-project"]').textContent.startsWith("Saved"), { timeout: 10000 });
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector(".proj-open", { timeout: 10000 });
      await page.click(".proj-open");
      await page.waitForFunction((n) => document.querySelectorAll('[data-testid="shot"]').length === n, { timeout: 10000 }, shots.length);
      console.log(`[${c.id}] save + reload + open project: ${shots.length} images restored`);
      if (c.dashboard) {
        await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0" });
        await page.waitForSelector('[data-testid="dash-project"]', { timeout: 10000 });
        const stat = await page.$eval('[data-testid="dash-stat-projects"] b', (e) => e.textContent);
        await page.waitForFunction(() => document.querySelector('[data-testid="dash-credits"]')?.textContent.includes("credits left"), { timeout: 10000 });
        await page.screenshot({ path: path.join(OUT, `${c.id}_dashboard.png`) });
        await page.click('[data-testid="dash-project"] .dk-open');
        await page.waitForFunction((n) => location.pathname === "/studio" && document.querySelectorAll('[data-testid="shot"]').length === n, { timeout: 15000 }, shots.length);
        console.log(`[${c.id}] dashboard: ${stat} project listed, Open restored ${shots.length} images in the studio`);
      }
    }
    if (c.toVideo) {
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click('[data-testid="to-video"]')]);
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="frames"] .frame-result').length > 0, { timeout: 20000 });
      const n = await page.$$eval('[data-testid="frames"] .frame-result', (e) => e.length);
      console.log(`[${c.id}] handed ${n} photos to the video studio (url ${page.url()})`);
      await page.click('[data-testid="handoff-make"]');
      await page.waitForSelector('[data-testid="result"] video', { timeout: 400000 });
      const dl = await page.$eval('[data-testid="result"] a[download]', (a) => a.getAttribute("download"));
      console.log(`[${c.id}] video made from the photoshoot, download link: ${dl}`);
    }
    if (c.puterStub) { const calls = await page.evaluate(() => window.__puterCalls); console.log(`[${c.id}] puter calls:`, JSON.stringify(calls)); if (!calls.length || calls.some((k) => k.model !== c.puterModelExpect)) throw new Error("puter model not used"); }
    if (c.tplPick) {
      await page.click('[data-testid="pop-style"]');
      await page.waitForSelector(`[data-testid="tpl-${c.tplPick}"]`, { timeout: 10000 });
      const names = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="tpl-"]')].map((b) => b.textContent));
      await page.click(`[data-testid="tpl-${c.tplPick}"]`);
      const on = await page.evaluate((id) => document.querySelector(`[data-testid="tpl-${id}"]`).getAttribute("aria-checked"), c.tplPick);
      console.log(`[${c.id}] templates: ${names.join(" | ")} -> picked ${c.tplPick}: ${on}`);
      if (on !== "true") throw new Error("template not selected");
      await page.keyboard.press("Escape");
    }
    console.log(`PASS ${c.id} (${((Date.now() - t0) / 1000).toFixed(1)}s) ${shots.length} images`);
  } catch (e) {
    failed++; console.log(`FAIL ${c.id}: ${e.message}`, e.stack?.split("\n").slice(0,4).join(" | "));
    await page.screenshot({ path: path.join(OUT, `${c.id}_fail.png`), fullPage: true }).catch(() => {});
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
