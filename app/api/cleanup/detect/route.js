import { checkAccess } from "@/lib/server/env";
import { visionJson } from "@/lib/server/vision";

export const runtime = "nodejs";
export const maxDuration = 60;

const PROMPT = `You find overlays that were added on top of a photo or video frame: watermarks, logos, @handles, website URLs, captions, date or time stamps, "sample"/"preview" text, channel bugs, and semi-transparent repeated patterns.
Do NOT return text or logos that are physically part of the product or scene (a printed label on a bottle, a sign in the street).
Return JSON only: {"marks":[{"label":"short description","kind":"text|logo|timestamp|pattern|other","box":[x0,y0,x1,y1],"confidence":0.0}]}
Coordinates are integers 0..1000 relative to image width and height (x0,y0 top-left; x1,y1 bottom-right), boxes tight around each overlay. If none, return {"marks":[]}.`;

function validate(d) {
  if (!d || !Array.isArray(d.marks)) throw new Error("schema");
  for (const m of d.marks) if (!Array.isArray(m.box) || m.box.length !== 4 || m.box.some((v) => typeof v !== "number")) throw new Error("schema");
}

// POST { image: "data:image/jpeg;base64,..." } -> { marks:[{label,kind,box:[0..1 normalised],confidence}], provider }
export async function POST(req) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(b?.image || "");
  if (!m) return Response.json({ error: "image (data URL) required" }, { status: 400 });
  if (m[2].length > 6_000_000) return Response.json({ error: "image too large" }, { status: 413 });
  const { data, provider, attempts } = await visionJson([{ mime: m[1], b64: m[2] }], PROMPT, validate, "detect");
  if (!data) return Response.json({ marks: [], provider: null, attempts }, { status: 200 });
  const marks = data.marks.map((k) => {
    const [a, c, e, f] = k.box.map((v) => Math.max(0, Math.min(1000, v)) / 1000);
    return { label: String(k.label || k.kind || "mark").slice(0, 60), kind: k.kind || "other", box: [Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)], confidence: +k.confidence || 0.5 };
  }).filter((k) => k.box[2] - k.box[0] > 0.005 && k.box[3] - k.box[1] > 0.005).slice(0, 8);
  return Response.json({ marks, provider, attempts: attempts.map(({ provider: p, status }) => ({ provider: p, status })) });
}
