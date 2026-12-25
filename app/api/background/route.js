import { env, checkAccess } from "@/lib/server/env";
import { userWindow, limitResponse, chargeCookie, limitHeaders, ENGINE_COST } from "@/lib/server/credits";

export const runtime = "nodejs";
export const maxDuration = 60;

// Optional AI scene background via Cloudflare Workers AI (free daily allowance). Backgrounds only, never the product.
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const win = await userWindow(req);
  const over = limitResponse(win);
  if (over) return over;
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) return Response.json({ error: "not configured", code: "not_configured" }, { status: 501 });
  const b = await req.json().catch(() => ({}));
  const prompt = String(b.prompt || "").slice(0, 800);
  try {
    const r = await fetch(`${env.CLOUDFLARE_BASE_URL}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${env.CLOUDFLARE_IMAGE_MODEL}`, {
      method: "POST", headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, steps: 4, seed: Number(b.seed) || 0 }), signal: AbortSignal.timeout(50000) });
    if (r.status === 429) return Response.json({ error: "quota", code: "quota" }, { status: 429 });
    if (!r.ok) return Response.json({ error: `HTTP ${r.status}`, code: "error" }, { status: 502 });
    const ct = r.headers.get("content-type") || "";
    const bytes = ct.startsWith("image/") ? Buffer.from(await r.arrayBuffer()) : Buffer.from((await r.json()).result.image, "base64");
    const st = await chargeCookie(win, ENGINE_COST.background);
    return new Response(bytes, { headers: { "Set-Cookie": st.cookie, ...limitHeaders(st), "Content-Type": "image/png", "X-Image-Model": `cloudflare:${env.CLOUDFLARE_IMAGE_MODEL}` } });
  } catch (e) {
    return Response.json({ error: String(e.message || e), code: "error" }, { status: 502 });
  }
}
