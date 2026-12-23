import { checkAccess, env } from "@/lib/server/env";

export const runtime = "nodejs";

// GET ?q=coffee&kind=video|photo -> { enabled, items:[{ id, kind, thumb, src, by, page }] }  (Pexels, free key)
export async function GET(req) {
  const denied = checkAccess(req); if (denied) return denied;
  if (!env.PEXELS_API_KEY) return Response.json({ enabled: false, items: [] });
  const p = new URL(req.url).searchParams, q = (p.get("q") || "").trim().slice(0, 60), video = p.get("kind") !== "photo"; if (!q) return Response.json({ enabled: true, items: [] });
  const u = `${env.PEXELS_BASE_URL}/${video ? "videos/search" : "search"}?${new URLSearchParams({ query: q, per_page: "18", orientation: "portrait" })}`;
  const r = await fetch(u, { headers: { Authorization: env.PEXELS_API_KEY }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!r?.ok) return Response.json({ enabled: true, items: [], error: r?.status === 429 ? "The free stock quota is used up for this hour." : "Stock search did not answer. Try again." }, { status: r?.status === 429 ? 429 : 502 });
  const j = await r.json().catch(() => ({}));
  const items = video
    ? (j.videos || []).map((v) => { const fs = (v.video_files || []).filter((f) => f.file_type === "video/mp4" && f.width && f.height).sort((a, b) => Math.abs(Math.min(a.width, a.height) - 720) - Math.abs(Math.min(b.width, b.height) - 720)); return { id: v.id, kind: "video", thumb: v.image, src: fs[0]?.link, by: v.user?.name || "", page: v.url }; })
    : (j.photos || []).map((x) => ({ id: x.id, kind: "photo", thumb: x.src?.medium, src: x.src?.large2x || x.src?.large, by: x.photographer || "", page: x.url }));
  return Response.json({ enabled: true, items: items.filter((x) => x.src) });
}
