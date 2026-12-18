import { checkAccess } from "@/lib/server/env";
import { completeJson, chain } from "@/lib/server/llm";
import { brainOf } from "@/lib/shared/brains";
import { copyMessages, validateCopy, normalizeCopy } from "@/lib/shared/copybrief";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST { profile, brain } -> { ad_copy, headlines, provider } written by the chosen AI brain
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  if (!b?.profile || typeof b.profile !== "object") return Response.json({ error: "profile required" }, { status: 400 });
  const brain = brainOf(b.brain);
  if (!chain("creative", brain).length) return Response.json({ error: "no text model configured" }, { status: 503 });
  const { data, provider, attempts } = await completeJson(copyMessages(b.profile), validateCopy, { brain, temperature: 0.9, maxTokens: 700 });
  if (!data) return Response.json({ error: "all text models are busy, try again", attempts }, { status: 502 });
  return Response.json({ ...normalizeCopy(data), provider, attempts });
}
