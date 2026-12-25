import { checkAccess } from "@/lib/server/env";
import { isFilmUrl } from "@/lib/shared/film";

export const runtime = "nodejs";
export const maxDuration = 120;

// GET ?u=<finished scene on an allowed studio> -> the MP4. Sends no key and no cookie onward.
export async function GET(req) {
  const denied = checkAccess(req); if (denied) return denied;
  const u = new URL(req.url).searchParams.get("u") || ""; if (!isFilmUrl(u)) return Response.json({ error: "not allowed" }, { status: 400 });
  const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(100000) }).catch(() => null); if (!r?.ok || Number(r.headers.get("content-length")) > 60_000_000) return Response.json({ error: "not available" }, { status: 502 });
  return new Response(r.body, { headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" } });
}
