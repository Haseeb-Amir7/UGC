import { engineStatus } from "@/lib/server/images";
import { userWindow, poolStatus, ENGINE_COST, USER_CREDITS, USER_WINDOW_MS } from "@/lib/server/credits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET -> { user: { left, limit, resetAt, windowHours }, pools: [...], engines: [...], cost: { engine: credits } }
export async function GET(req) {
  const engines = engineStatus();
  const configured = Object.fromEntries(engines.map((e) => [e.id, e.configured]));
  const pools = await poolStatus(configured, req.headers.get("x-vercel-oidc-token") || undefined);
  const w = await userWindow(req);
  return Response.json({ user: { left: w.left, used: w.used, limit: USER_CREDITS, resetAt: w.resetAt, windowHours: USER_WINDOW_MS / 3600_000 }, pools, engines, cost: ENGINE_COST, now: Date.now() },
    { headers: { "Cache-Control": "no-store" } });
}
