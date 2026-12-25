import { env, checkAccess } from "@/lib/server/env";
import { userWindow, limitResponse, chargeCookie, limitHeaders, ENGINE_COST } from "@/lib/server/credits";
import { ANGLE_LIST, anglePrompt } from "@/lib/shared/angles";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.CLOUDFLARE_VIEW_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";

// POST multipart { image (<=512px), angle } -> image/png of the product seen from that angle.
// AI-generated: the browser shows it to the user for approval before it is used in an ad.
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const win = await userWindow(req);
  const over = limitResponse(win);
  if (over) return over;
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) return Response.json({ error: "not configured", code: "not_configured" }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const image = form?.get("image");
  const angle = String(form?.get("angle") || "");
  if (!image || typeof image === "string" || image.size > 2_000_000) return Response.json({ error: "image (<=512px) required" }, { status: 400 });
  if (!ANGLE_LIST.some((a) => a.id === angle)) return Response.json({ error: "unknown angle" }, { status: 400 });
  const fd = new FormData();
  fd.set("prompt", anglePrompt(angle));
  fd.set("input_image_0", new Blob([await image.arrayBuffer()], { type: image.type || "image/png" }), "product.png");
  fd.set("width", "1024");
  fd.set("height", "1024");
  fd.set("seed", String(Number(form.get("seed")) || 7));
  try {
    const r = await fetch(`${env.CLOUDFLARE_BASE_URL}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${MODEL}`, {
      method: "POST", headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }, body: fd, signal: AbortSignal.timeout(55000) });
    if (r.status === 429) return Response.json({ error: "The free daily allowance is used up", code: "quota" }, { status: 429 });
    if (!r.ok) return Response.json({ error: `HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`, code: "error" }, { status: 502 });
    const ct = r.headers.get("content-type") || "";
    let bytes;
    if (ct.startsWith("image/")) bytes = Buffer.from(await r.arrayBuffer());
    else {
      const j = await r.json();
      const img = j?.result?.image ?? j?.image;
      if (!img) return Response.json({ error: "no image in response", code: "error" }, { status: 502 });
      bytes = img.startsWith("http") ? Buffer.from(await (await fetch(img)).arrayBuffer()) : Buffer.from(img.replace(/^data:image\/\w+;base64,/, ""), "base64");
    }
    const st = await chargeCookie(win, ENGINE_COST.view);
    return new Response(bytes, { headers: { "Set-Cookie": st.cookie, ...limitHeaders(st), "Content-Type": "image/png", "X-View-Model": `cloudflare:${MODEL}` } });
  } catch (e) {
    return Response.json({ error: String(e.message || e), code: "error" }, { status: 502 });
  }
}
