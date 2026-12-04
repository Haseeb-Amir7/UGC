import { checkAccess } from "@/lib/server/env";
import { visionJson, fileToImage, visionChain } from "@/lib/server/vision";
import { analysisPrompt, validateProfile, normalizeProfile, fallbackProfile } from "@/lib/shared/shoot";

export const runtime = "nodejs";
export const maxDuration = 90;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

// POST multipart { image, extra_0..2, name, description } -> { profile, source, attempts }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const name = String(form?.get("name") || "").slice(0, 80), description = String(form?.get("description") || "").slice(0, 600);
  const files = [form?.get("image"), form?.get("extra_0"), form?.get("extra_1"), form?.get("extra_2")].filter((f) => f && typeof f !== "string");
  if (!files.length) return Response.json({ error: "image required" }, { status: 400 });
  for (const f of files) if (!ALLOWED.includes(f.type) || f.size > 2_500_000) return Response.json({ error: "images must be png/jpeg/webp up to 2.5 MB" }, { status: 400 });
  if (!visionChain().length) return Response.json({ profile: fallbackProfile(name, description), source: "keywords", attempts: [] });
  const images = await Promise.all(files.map(fileToImage));
  const { data, provider, attempts } = await visionJson(images, analysisPrompt(name, description, files.length - 1), validateProfile);
  if (!data) return Response.json({ profile: fallbackProfile(name, description), source: "keywords", attempts });
  return Response.json({ profile: normalizeProfile({ ...data, source: provider }, name, description), source: provider, attempts });
}
