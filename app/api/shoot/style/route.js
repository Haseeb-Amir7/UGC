import { checkAccess } from "@/lib/server/env";
import { visionJson, visionChain } from "@/lib/server/vision";
import { stylePrompt, validateStyle, normalizeStyle } from "@/lib/shared/shoot";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX = 6_000_000;
const UA = "Mozilla/5.0 (compatible; UGCStudioStyleBot/1.0; +https://ugc-add-six.vercel.app)";

// only public https hosts; never internal addresses
function safeUrl(raw) {
  let u; try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) return null;
  return u;
}
async function get(u, accept) {
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: accept }, redirect: "follow", signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const final = safeUrl(r.url); if (!final) throw new Error("redirected to a blocked address");
  return r;
}
// a page link (Pinterest pin, pin.it short link, product page) -> its preview image (og:image)
async function imageFromLink(raw) {
  const u = safeUrl(raw); if (!u) throw new Error("Use a full https:// link");
  let r = await get(u, "text/html,image/*");
  const type = r.headers.get("content-type") || "";
  if (!type.startsWith("image/")) {
    const html = (await r.text()).slice(0, 600_000);
    const m = html.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)
      || html.match(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x)\/[^"'\s\\]+\.(?:jpg|jpeg|png|webp)/i);
    const src = m && (m[1] || m[0]);
    const iu = src && safeUrl(src.replace(/&amp;/g, "&"));
    if (!iu) throw new Error("No preview image found on that page. Upload a screenshot instead.");
    r = await get(iu, "image/*");
  }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX) throw new Error("Image too large");
  return { mime: (r.headers.get("content-type") || "image/jpeg").split(";")[0], b64: buf.toString("base64") };
}

// POST multipart { image } or { url } -> { style, source }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "send an image or a url" }, { status: 400 });
  if (!visionChain("light").length) return Response.json({ error: "No vision model is configured on the server" }, { status: 503 });
  let img;
  try {
    const f = form.get("image");
    if (f && typeof f !== "string") { if (f.size > MAX) throw new Error("Image too large"); img = { mime: f.type || "image/jpeg", b64: Buffer.from(await f.arrayBuffer()).toString("base64") }; }
    else if (form.get("url")) img = await imageFromLink(form.get("url"));
    else throw new Error("send an image or a url");
  } catch (e) { return Response.json({ error: `Could not read the reference: ${e.message}` }, { status: 400 }); }
  const { data, provider, attempts } = await visionJson([img], stylePrompt(), validateStyle, "light");
  if (!data) return Response.json({ error: "The free vision models are busy. Try again in a minute.", attempts }, { status: 503 });
  return Response.json({ style: normalizeStyle(data), source: provider, preview: `data:${img.mime};base64,${img.b64.length < 900_000 ? img.b64 : ""}` });
}
