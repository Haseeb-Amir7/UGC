import { checkAccess } from "@/lib/server/env";
import { visionJson, fileToImage, visionChain } from "@/lib/server/vision";
import { qaPrompt, validateQa, normalizeProfile } from "@/lib/shared/shoot";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST multipart { reference, generated (both <=768px jpeg), profile (json) } -> { qa | null, source }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const ref = form?.get("reference"), gen = form?.get("generated");
  if (!ref || !gen || typeof ref === "string" || typeof gen === "string" || ref.size > 1_500_000 || gen.size > 1_500_000) return Response.json({ error: "reference and generated images required" }, { status: 400 });
  if (!visionChain().length) return Response.json({ qa: null, source: "none" });
  let profile; try { profile = normalizeProfile(JSON.parse(String(form.get("profile") || "{}"))); } catch { profile = normalizeProfile(null); }
  const { data, provider, attempts } = await visionJson([await fileToImage(ref), await fileToImage(gen)], qaPrompt(profile), validateQa, "light");
  if (!data) return Response.json({ qa: null, source: "none", attempts });
  const visible = data.product_visible !== false && !(typeof data.product_area === "number" && data.product_area < 0.8);
  const qa = { product_visible: visible, product_area: typeof data.product_area === "number" ? data.product_area : null,
    product_match: visible ? Math.max(0, Math.min(10, data.product_match)) : 0, realism: Math.max(0, Math.min(10, Number(data.realism) || 0)), text_ok: data.text_ok ?? null,
    defects: (Array.isArray(data.defects) ? data.defects : []).slice(0, 5).map((d) => String(d).slice(0, 80)), verdict: visible ? data.verdict : "fail", fix: String(data.fix || "").slice(0, 160) };
  return Response.json({ qa, source: provider });
}
