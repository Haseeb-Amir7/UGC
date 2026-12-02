import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import "@/lib/config";

export const dynamic = "force-dynamic";

const has = (k) => Boolean(process.env[k] && process.env[k].trim());

// Reports which providers are configured and how they actually performed (from real usage rows).
export async function GET() {
  const configured = [
    { engine: "llm", provider: "groq", configured: has("GROQ_API_KEY"), cost: "free tier" },
    { engine: "llm", provider: "openrouter", configured: has("OPENROUTER_API_KEY"), cost: "free :free models" },
    { engine: "llm", provider: "ollama", configured: has("OLLAMA_BASE_URL"), cost: "local" },
    { engine: "llm", provider: "template", configured: true, cost: "built-in, always on" },
    { engine: "image", provider: "cloudflare", configured: has("CLOUDFLARE_ACCOUNT_ID") && has("CLOUDFLARE_API_TOKEN"), cost: "free daily neurons" },
    { engine: "image", provider: "procedural", configured: true, cost: "built-in, always on" },
    { engine: "video", provider: "hf_zerogpu", configured: has("HF_VIDEO_SPACE"), cost: "free daily GPU quota" },
    { engine: "video", provider: "composited_motion", configured: true, cost: "built-in, always on" },
    { engine: "voice", provider: "kokoro", configured: true, cost: "local CPU" },
  ];
  const usage = await query(
    `SELECT engine, provider, model, count(*)::int AS calls,
            sum((status='ok')::int)::int AS ok, round(avg(latency_ms))::int AS avg_ms, max(created_at) AS last_used
     FROM provider_usage GROUP BY 1,2,3 ORDER BY last_used DESC`);
  const [stats] = await query(
    `SELECT count(*)::int AS total, sum((status='completed')::int)::int AS completed, sum((status='failed')::int)::int AS failed,
            sum((status NOT IN ('completed','failed'))::int)::int AS active FROM jobs`);
  return NextResponse.json({ configured, usage, stats });
}
