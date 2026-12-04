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
  page.on("pageerror", (e) => console.log(`[${c.id}] pageerror:`, e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log(`[${c.id}] console:`, m.text().slice(0, 200)); });
  const dl = path.join(OUT, `${c.id}_dl`); fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
  const cdp = await page.createCDPSession(); await cdp.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: dl });
  try {
    await page.goto(`${BASE}/photoshoot`, { waitUntil: "networkidle0" });
    await (await page.$('input[data-testid="shoot-photo"]')).uploadFile(path.join(FIX, c.photo));
    if (c.extras) await (await page.$('input[data-testid="shoot-extra"]')).uploadFile(...c.extras.map((f) => path.join(FIX, f)));
    if (c.name) await page.type("#pname", c.name);
    await page.waitForFunction(() => !document.querySelector('[data-testid="analyze"]').disabled);
    await page.click('[data-testid="analyze"]');
    await page.waitForSelector('[data-testid="profile"]', { timeout: 60000 });
    const prof = await page.evaluate(() => ({ cat: document.querySelector('[data-testid="category"]').value, text: document.querySelector('[data-testid="visible-text"]').value,
      src: document.querySelector('[data-testid="profile"] .chip').textContent }));
    console.log(`[${c.id}] analysis: ${prof.cat} | text "${prof.text}" | ${prof.src}`);
    if (c.expectCat && prof.cat !== c.expectCat) throw new Error(`category ${prof.cat} != ${c.expectCat}`);
    const click = (group, label) => page.evaluate((g, l) => { const b = [...document.querySelectorAll(`[aria-label="${g}"] button`)].find((x) => x.textContent.trim().startsWith(l)); if (!b) throw new Error(`no ${g}/${l}`); b.click(); }, group, label);
    if (c.aspect) await click("Aspect", c.aspect);
    if (c.count) await click("Count", String(c.count));
    if (c.engine) await click("Engine", c.engine);
    for (const g of c.off || []) await page.click(`[data-testid="group-${g}"] .switch input`);
    const plan = await page.$$eval('[data-testid="plan"] .chip', (els) => els.map((e) => e.textContent));
    console.log(`[${c.id}] plan: ${plan.join(" | ")}`);
    await page.click('[data-testid="generate-shoot"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="generate-shoot"]')?.textContent.startsWith("Generate"), { timeout: 900000, polling: 1000 });
    const shots = await page.$$eval('[data-testid="shot"]', (els) => els.map((e) => ({ title: e.querySelector("b").textContent, chips: [...e.querySelectorAll(".chip")].map((x) => x.textContent), ai: Boolean(e.querySelector(".badge.tl")) })));
    const err = await page.evaluate(() => document.querySelector('[data-testid="shoot-error"]')?.textContent);
    if (err) console.log(`[${c.id}] message: ${err}`);
    shots.forEach((s, i) => console.log(`  ${i + 1}. ${s.title} | ${s.chips.join(" | ")}${s.ai ? " | AI interpretation" : ""}`));
    const imgs = await page.$$eval('[data-testid="shot"] img', (els) => Promise.all(els.map(async (e) => { const b = await (await fetch(e.src)).blob(); const r = new FileReader(); return new Promise((res) => { r.onload = () => res(r.result); r.readAsDataURL(b); }); })));
    imgs.forEach((d, i) => fs.writeFileSync(path.join(OUT, `${c.id}_${String(i + 1).padStart(2, "0")}.png`), Buffer.from(d.split(",")[1], "base64")));
    if (shots.length < (c.minShots ?? plan.length)) throw new Error(`only ${shots.length} of ${plan.length} images`);
    if (c.zip) {
      await page.click('[data-testid="zip"]');
      await new Promise((r) => setTimeout(r, 3000));
      const z = fs.readdirSync(dl).find((f) => f.endsWith(".zip"));
      if (!z) throw new Error("no zip downloaded");
      const list = (await import("node:child_process")).execFileSync("unzip", ["-l", path.join(dl, z)]).toString();
      console.log(`[${c.id}] zip ${z}: ${list.trim().split("\n").slice(-1)[0].trim()}`);
    }
    if (c.regenerate) {
      const before = await page.$eval('[data-testid="shot"] img', (e) => e.src);
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="shot"]')][1].querySelectorAll(".shot-actions button")[1].click());
      await page.waitForFunction((b) => [...document.querySelectorAll('[data-testid="shot"] img')][1]?.src !== b && document.querySelector('[data-testid="generate-shoot"]').textContent.startsWith("Generate"), { timeout: 120000 }, before);
      console.log(`[${c.id}] regenerate: ok`);
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="shot"]')][1].querySelectorAll(".shot-actions button")[2].click());
      await page.waitForSelector('[data-testid="shot"] textarea');
      await page.evaluate(() => { const t = document.querySelector('[data-testid="shot"] textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(t, t.value + " Add a single red rose."); t.dispatchEvent(new Event("input", { bubbles: true })); });
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="shot"] .shot-actions button')].find((b) => b.textContent.startsWith("Generate with")).click());
      await page.waitForFunction(() => !document.querySelector('[data-testid="shot"] textarea') && document.querySelector('[data-testid="generate-shoot"]').textContent.startsWith("Generate"), { timeout: 120000 });
      console.log(`[${c.id}] edit prompt: ok`);
    }
    if (c.save) {
      await page.click('[data-testid="save-project"]');
      await page.waitForFunction(() => [...document.querySelectorAll(".proj")].length > 0, { timeout: 10000 });
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector(".proj .linkish", { timeout: 10000 });
      await page.click(".proj .linkish");
      await page.waitForFunction((n) => document.querySelectorAll('[data-testid="shot"]').length === n, { timeout: 10000 }, shots.length);
      console.log(`[${c.id}] save + reload + open project: ${shots.length} images restored`);
    }
    if (c.toVideo) {
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click('[data-testid="to-video"]')]);
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="frames"] .frame-result').length > 0, { timeout: 20000 });
      const n = await page.$$eval('[data-testid="frames"] .frame-result', (e) => e.length);
      console.log(`[${c.id}] handed ${n} photos to the video studio (url ${page.url()})`);
    }
    console.log(`PASS ${c.id} (${((Date.now() - t0) / 1000).toFixed(1)}s) ${shots.length} images`);
  } catch (e) {
    failed++; console.log(`FAIL ${c.id}: ${e.message}`);
    await page.screenshot({ path: path.join(OUT, `${c.id}_fail.png`), fullPage: true }).catch(() => {});
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
