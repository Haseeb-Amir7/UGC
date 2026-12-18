import { env } from "@/lib/server/env";
import { engineStatus } from "@/lib/server/images";
import { visionChain } from "@/lib/server/vision";

export const dynamic = "force-dynamic";

// Which free providers are configured (never returns keys).
export async function GET() {
  return Response.json({
    accessCodeRequired: Boolean(env.ACCESS_CODE),
    script: { groq: Boolean(env.GROQ_API_KEY), openrouter: Boolean(env.OPENROUTER_API_KEY), gemini: Boolean(env.GEMINI_API_KEY), template: true },
    voice: { gemini: Boolean(env.GEMINI_API_KEY), model: env.GEMINI_TTS_MODEL },
    background: { cloudflare: Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN), procedural: true },
    views: { cloudflare: Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN) },
    photoshoot: { engines: engineStatus(), vision: visionChain().map((v) => v.name) },
  });
}
