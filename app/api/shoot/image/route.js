import { checkAccess } from "@/lib/server/env";
import { generateImage, engineStatus } from "@/lib/server/images";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export async function GET() { return Response.json({ engines: engineStatus() }); }

// POST multipart { prompt, width, height, seed, engine: best|fast|qwen|cf9b|cf4b, ref_0..ref_3 (<=512px) } -> image
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const prompt = String(form?.get("prompt") || "").trim();
  const width = Math.round(Number(form?.get("width")) / 16) * 16, height = Math.round(Number(form?.get("height")) / 16) * 16;
  if (!prompt || prompt.length > 3000) return Response.json({ error: "prompt required (max 3000 chars)" }, { status: 400 });
  if (!(width >= 256 && width <= 1536 && height >= 256 && height <= 1536)) return Response.json({ error: "width/height 256..1536" }, { status: 400 });
  const refs = [];
  for (let i = 0; i < 4; i++) {
    const f = form.get(`ref_${i}`);
    if (!f || typeof f === "string") continue;
    if (!ALLOWED.includes(f.type) || f.size > 1_500_000) return Response.json({ error: `ref_${i}: png/jpeg/webp up to 1.5 MB` }, { status: 400 });
    refs.push(new Blob([await f.arrayBuffer()], { type: f.type }));
  }
  const kind = String(form.get("kind") || "shot");
  if (!refs.length && kind !== "cast") return Response.json({ error: "at least one product reference (ref_0) is required" }, { status: 400 });
  // a casting photo has no reference image, so it goes to the text-to-image engines (9B first for faces)
  const engine = kind === "cast" ? (String(form.get("engine")) === "fast" ? "cast_fast" : "cast") : String(form.get("engine") || "best");
  try {
    const out = await generateImage({ prompt, width, height, seed: Number(form.get("seed")) || 1, refs }, engine);
    return new Response(out.bytes, { headers: { "Content-Type": "image/png", "X-Engine": out.engine, "X-Model": out.model, "X-Tried": JSON.stringify(out.tried) } });
  } catch (e) {
    const status = e.code === "bad_request" ? 400 : e.code === "not_configured" ? 501 : e.code === "quota" ? 429 : 502;
    return Response.json({ error: e.message, code: e.code, tried: e.tried }, { status });
  }
}
