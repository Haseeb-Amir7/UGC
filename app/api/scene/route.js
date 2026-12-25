import { env, checkAccess } from "@/lib/server/env";
import { userWindow, limitResponse, chargeCookie, limitHeaders, ENGINE_COST } from "@/lib/server/credits";
import { getFrame, framePrompt, FRAME_SIZES } from "@/lib/shared/frames";
import { getPose, getCategory, getBackdrop, studioPrompt } from "@/lib/shared/studio";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.CLOUDFLARE_SCENE_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";

// POST multipart { frame, mode: exact|blend, format, product, seed, image (<=512px, blend only) } -> image/png
// POST multipart { pack: "studio", pose, category, backdrop, format, product, seed, image }   -> image/png
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const win = await userWindow(req);
  const over = limitResponse(win);
  if (over) return over;
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) return Response.json({ error: "not configured", code: "not_configured" }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const size = FRAME_SIZES[String(form?.get("format") || "4:5")];
  const product = String(form?.get("product") || "").slice(0, 80);
  let prompt, mode;
  if (form?.get("pack") === "studio") {
    const pose = getPose(String(form.get("pose") || ""));
    const bd = getBackdrop(String(form.get("backdrop") || ""));
    if (!pose?.ai || !bd || !size) return Response.json({ error: "unknown pose, backdrop or format" }, { status: 400 });
    prompt = studioPrompt(pose.id, getCategory(String(form.get("category") || "")).id, bd.id, product); mode = "blend";
  } else {
    const frame = getFrame(String(form?.get("frame") || ""));
    mode = form?.get("mode") === "blend" ? "blend" : "exact";
    if (!frame || !size) return Response.json({ error: "unknown frame or format" }, { status: 400 });
    prompt = framePrompt(frame, mode, product);
  }
  const fd = new FormData();
  fd.set("prompt", prompt);
  fd.set("width", String(size[0]));
  fd.set("height", String(size[1]));
  fd.set("seed", String(Number(form.get("seed")) || 1));
  if (mode === "blend") {
    const image = form.get("image");
    if (!image || typeof image === "string" || image.size > 2_000_000) return Response.json({ error: "product image (<=512px) required" }, { status: 400 });
    fd.set("input_image_0", new Blob([await image.arrayBuffer()], { type: image.type || "image/png" }), "product.png");
  }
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
    const st = await chargeCookie(win, ENGINE_COST.scene);
    return new Response(bytes, { headers: { "Set-Cookie": st.cookie, ...limitHeaders(st), "Content-Type": "image/png", "X-Scene-Model": `cloudflare:${MODEL}`, "X-Scene-Mode": mode } });
  } catch (e) {
    return Response.json({ error: String(e.message || e), code: "error" }, { status: 502 });
  }
}
