import { env } from "../env";
import { EngineError } from "./errors";

// FLUX.2 klein on Workers AI: multipart, up to 4 reference images (each must be <= 512x512).
export async function cloudflareEngine({ prompt, width, height, seed, refs }, model) {
  const fd = new FormData();
  fd.set("prompt", prompt);
  refs.forEach((b, i) => fd.set(`input_image_${i}`, b, `ref${i}.png`));
  fd.set("width", String(width));
  fd.set("height", String(height));
  fd.set("seed", String(seed));
  let r;
  try {
    r = await fetch(`${env.CLOUDFLARE_BASE_URL}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`, {
      method: "POST", headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }, body: fd, signal: AbortSignal.timeout(110000) });
  } catch (e) { throw new EngineError("busy", String(e.message || e)); }
  const text = r.ok ? null : await r.text();
  if (r.status === 429 || /neuron|daily free|allocation|quota|4006/i.test(text || "")) throw new EngineError("quota", "Cloudflare free daily allowance used up (resets 00:00 UTC)");
  if (r.status === 400) throw new EngineError("bad_request", text.slice(0, 200));
  if (!r.ok) throw new EngineError("error", `HTTP ${r.status}: ${text.slice(0, 200)}`);
  const ct = r.headers.get("content-type") || "";
  if (ct.startsWith("image/")) return { bytes: Buffer.from(await r.arrayBuffer()), model };
  const j = await r.json();
  const img = j?.result?.image ?? j?.image;
  if (!img) throw new EngineError("error", "no image in response");
  const bytes = img.startsWith("http") ? Buffer.from(await (await fetch(img)).arrayBuffer()) : Buffer.from(img.replace(/^data:image\/\w+;base64,/, ""), "base64");
  return { bytes, model };
}

// FLUX.1 schnell: text-to-image only, JSON body, square 1024 output, about 58 neurons at 4 steps (~170 a day free).
// Used for empty scenes that the browser then puts the real product into ("product lock").
export async function cloudflareSchnell({ prompt, seed }) {
  const model = "@cf/black-forest-labs/flux-1-schnell";
  let r;
  try {
    r = await fetch(`${env.CLOUDFLARE_BASE_URL}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`, {
      method: "POST", headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 4 }), signal: AbortSignal.timeout(110000) });
  } catch (e) { throw new EngineError("busy", String(e.message || e)); }
  const text = r.ok ? null : await r.text();
  if (r.status === 429 || /neuron|daily free|allocation|quota|4006/i.test(text || "")) throw new EngineError("quota", "Cloudflare free daily allowance used up (resets 00:00 UTC)");
  // the scene prompt is ours, so a 400 here is a provider schema change: fall back to the next engine
  if (!r.ok) throw new EngineError("error", `HTTP ${r.status}: ${(text || "").slice(0, 200)}`);
  const j = await r.json();
  const img = j?.result?.image ?? j?.image;
  if (!img) throw new EngineError("error", "no image in response");
  return { bytes: Buffer.from(img.replace(/^data:image\/\w+;base64,/, ""), "base64"), model };
}
