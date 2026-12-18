import { EngineError } from "./errors";

// Vercel AI Gateway, OpenAI-compatible Images API. Auth: AI_GATEWAY_API_KEY, or on a Vercel deployment the
// project's OIDC token (sent to every function call in the x-vercel-oidc-token header), so no key is needed there.
// Billing: the gateway's free credit ($5 every 30 days on a free account, no card). When it runs out the gateway
// answers 402/429 and we move on to the next free engine; nothing is ever charged.
const BASE = process.env.AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1";

export function gatewayConfigured() {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
}

async function toDataUrl(b) {
  return `data:${b.type || "image/png"};base64,${Buffer.from(await b.arrayBuffer()).toString("base64")}`;
}

export async function gatewayEngine({ prompt, refs, oidc }, model) {
  const token = process.env.AI_GATEWAY_API_KEY || oidc || process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new EngineError("not_configured", "AI Gateway needs AI_GATEWAY_API_KEY or a Vercel deployment");
  const edit = refs.length > 0;
  const body = { model, prompt, n: 1, response_format: "b64_json" };
  if (edit) body.images = await Promise.all(refs.map(async (b) => ({ image_url: await toDataUrl(b) })));
  let r;
  try {
    r = await fetch(`${BASE}/images/${edit ? "edits" : "generations"}`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  } catch (e) { throw new EngineError("busy", String(e.message || e)); }
  const text = r.ok ? null : await r.text();
  if (r.status === 401 || r.status === 403) throw new EngineError(/credit|balance|billing|payment/i.test(text) ? "quota" : "not_configured", `AI Gateway auth: ${text.slice(0, 160)}`);
  if (r.status === 402 || r.status === 429 || /insufficient|out of credit|no credit|credit balance|free credits|quota exceeded/i.test(text || "")) throw new EngineError("quota", "AI Gateway free credit used up (refills every 30 days)");
  if (r.status === 400 && /safety|moderat|policy/i.test(text)) throw new EngineError("bad_request", text.slice(0, 200));
  if (!r.ok) throw new EngineError(r.status >= 500 ? "busy" : "error", `HTTP ${r.status}: ${text.slice(0, 200)}`);
  const j = await r.json();
  const d = j?.data?.[0];
  if (d?.b64_json) return { bytes: Buffer.from(d.b64_json, "base64"), model };
  if (d?.url) {
    const u = d.url.startsWith("data:") ? Buffer.from(d.url.replace(/^data:image\/\w+;base64,/, ""), "base64") : Buffer.from(await (await fetch(d.url)).arrayBuffer());
    return { bytes: u, model };
  }
  throw new EngineError("error", "AI Gateway returned no image");
}
