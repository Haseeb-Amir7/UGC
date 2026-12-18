import { checkAccess } from "@/lib/server/env";
import { visionJson, fileToImage, visionChain } from "@/lib/server/vision";
import { locatePrompt, validateLocate, normalizeProfile } from "@/lib/shared/shoot";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST multipart { reference, generated, profile } -> { loc | null, source }
// loc = { box: [x0,y0,x1,y1] in 0..1, angle, inHand, side, occluded }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const ref = form?.get("reference"), gen = form?.get("generated");
  if (!ref || !gen || typeof ref === "string" || typeof gen === "string" || ref.size > 1_500_000 || gen.size > 1_500_000) return Response.json({ error: "reference and generated images required" }, { status: 400 });
  if (!visionChain().length) return Response.json({ loc: null, source: "none" });
  let profile; try { profile = normalizeProfile(JSON.parse(String(form.get("profile") || "{}"))); } catch { profile = normalizeProfile(null); }
  const { data, provider, attempts } = await visionJson([await fileToImage(ref), await fileToImage(gen)], locatePrompt(profile), validateLocate, "light");
  if (!data || !data.found) return Response.json({ loc: null, source: provider || "none", attempts });
  const c = (v) => Math.max(0, Math.min(1, v / 1000));
  const [y0, x0, y1, x1] = data.box_2d.map(c);
  if (x1 - x0 < 0.03 || y1 - y0 < 0.03) return Response.json({ loc: null, source: provider });
  const loc = { box: [x0, y0, x1, y1], angle: Math.max(-90, Math.min(90, Number(data.angle) || 0)), inHand: !!data.in_hand, side: String(data.side || "front"), occluded: Math.max(0, Math.min(100, Number(data.occluded) || 0)) };
  return Response.json({ loc, source: provider });
}
