import { checkAccess } from "@/lib/server/env";
import { generateImage, engineStatus } from "@/lib/server/images";
import { userWindow, limitResponse, chargeCookie, limitHeaders, ENGINE_COST } from "@/lib/server/credits";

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
  if (!prompt || prompt.length > 6000) return Response.json({ error: "prompt required (max 6000 chars)" }, { status: 400 });
  if (!(width >= 256 && width <= 1536 && height >= 256 && height <= 1536)) return Response.json({ error: "width/height 256..1536" }, { status: 400 });
  const refs = [];
  for (let i = 0; i < 4; i++) {
    const f = form.get(`ref_${i}`);
    if (!f || typeof f === "string") continue;
    if (!ALLOWED.includes(f.type) || f.size > 1_500_000) return Response.json({ error: `ref_${i}: png/jpeg/webp up to 1.5 MB` }, { status: 400 });
    refs.push(new Blob([await f.arrayBuffer()], { type: f.type }));
  }
  const kind = String(form.get("kind") || "shot");
  const win = await userWindow(req);
  const over = limitResponse(win);
  if (over) return over;
  if (!refs.length && kind !== "cast" && kind !== "scene") return Response.json({ error: "at least one product reference (ref_0) is required" }, { status: 400 });
  // a casting photo has no reference image, so it goes to the text-to-image engines (9B first for faces)
  const asked = String(form.get("engine") || "auto");
  // empty scenes for "product lock" go to the cheapest text-to-image engine first, refs are never sent
  const engine = kind === "scene" ? "scene" : kind === "cast" ? ({ fast: "cast_fast", auto: "cast_auto" }[asked] || (asked === "best" ? "cast" : asked)) : asked;
  const oidc = req.headers.get("x-vercel-oidc-token") || undefined;
  try {
    const out = await generateImage({ prompt, width, height, seed: Number(form.get("seed")) || 1, refs: kind === "scene" ? [] : refs, oidc }, engine);
    const st = await chargeCookie(win, ENGINE_COST[out.engine] ?? 1);
    return new Response(out.bytes, { headers: { "Content-Type": "image/png", "X-Engine": out.engine, "X-Model": out.model, "X-Tried": JSON.stringify(out.tried),
      "X-Cost": String(ENGINE_COST[out.engine] ?? 1), "Set-Cookie": st.cookie, ...limitHeaders(st) } });
  } catch (e) {
    const status = e.code === "bad_request" ? 400 : e.code === "not_configured" ? 501 : e.code === "quota" ? 429 : 502;
    return Response.json({ error: e.message, code: e.code, tried: e.tried }, { status, headers: limitHeaders(win) });
  }
}
