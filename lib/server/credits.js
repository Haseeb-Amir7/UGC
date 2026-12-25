// One credit system on top of every free allowance.
//  - Pools: the real free allowances behind the engines (Cloudflare neurons per day, Hugging Face GPU time per day,
//    Vercel AI Gateway dollars per 30 days). The gateway balance is read live; the others are estimated.
//  - Per-user limit: each visitor gets USER_CREDITS credits per USER_WINDOW_HOURS (default 30 per 5 hours), kept in
//    a signed cookie, so one person cannot drain the shared daily allowance. Browser-only work never costs credits.
import crypto from "node:crypto";
import { gatewayConfigured } from "./images/gateway";
import { currentUser } from "./auth";
import { ready } from "./db";

export const USER_CREDITS = Math.max(1, Number(process.env.USER_CREDITS || 30));
export const USER_WINDOW_MS = Math.max(0.25, Number(process.env.USER_WINDOW_HOURS || 5)) * 3600_000;

// credits charged per image, by the engine that actually made it
export const ENGINE_COST = { schnell: 1, cf4b: 1, grok: 1, gemini: 2, cf9b: 3, qwen: 3, scene: 1, view: 1, background: 1 };

const nextUtcMidnight = (now = Date.now()) => { const d = new Date(now); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };

export const POOLS = [
  { id: "cloudflare", label: "Fast photos", engines: ["cf4b", "cf9b", "schnell"], unit: "neurons", cap: 10000, use: { cf4b: 140, cf9b: 1450, schnell: 58 }, reset: "daily", note: "free every day" },
  { id: "huggingface", label: "High quality photos", engines: ["qwen"], unit: "GPU seconds", cap: 300, use: { qwen: 75 }, reset: "daily", note: "a few free every day" },
  { id: "gateway", label: "Creative photos", engines: ["grok", "gemini"], unit: "USD", cap: 5, use: { grok: 0.02, gemini: 0.039 }, reset: "monthly", note: "free every month" },
];

// engines found out of quota on this server instance (best effort, instances do not share memory)
const exhausted = new Map();
export function markExhausted(engine, until) { exhausted.set(engine, until || nextUtcMidnight()); }
export function exhaustedUntil(engine) { const t = exhausted.get(engine); if (t && t > Date.now()) return t; exhausted.delete(engine); return 0; }

// the balance endpoint is sometimes slow: cache it for a minute and never wait more than 3 s for it
let gwCache = { at: 0, v: null };
async function gatewayBalance(oidc) {
  if (Date.now() - gwCache.at < 60000) return gwCache.v;
  const v = await Promise.race([gatewayBalanceLive(oidc), new Promise((r) => setTimeout(() => r(undefined), 3000))]);
  if (v !== undefined) gwCache = { at: Date.now(), v };
  return v ?? gwCache.v;
}
async function gatewayBalanceLive(oidc) {
  const token = process.env.AI_GATEWAY_API_KEY || oidc || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return null;
  try {
    const base = process.env.AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1";
    const r = await fetch(`${base}/credits`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    const balance = Number(j.balance), used = Number(j.total_used);
    return Number.isFinite(balance) ? { balance, used: Number.isFinite(used) ? used : null } : null;
  } catch { return null; }
}

// pool status for the credits panel; `configured` maps engine id -> bool
export async function poolStatus(configured, oidc) {
  const now = Date.now();
  const gw = configured.grok || configured.gemini ? await gatewayBalance(oidc) : null;
  return POOLS.map((p) => {
    const on = p.engines.some((e) => configured[e]);
    const until = Math.max(...p.engines.map(exhaustedUntil));
    const resetAt = p.reset === "daily" ? nextUtcMidnight(now) : null;
    const base = { id: p.id, label: p.label, note: p.note, unit: p.unit, cap: p.cap, engines: p.engines, perImage: p.use, configured: on, resetAt, exhaustedUntil: until || null };
    if (p.id === "gateway" && gw) return { ...base, live: true, remaining: Math.max(0, gw.balance), exhausted: gw.balance < Math.min(...Object.values(p.use)) || Boolean(until) };
    return { ...base, live: false, remaining: null, exhausted: Boolean(until) };
  });
}

// ---- per-user window (signed cookie) ---------------------------------------------------------
const SECRET = process.env.CREDIT_SECRET || process.env.CLOUDFLARE_API_TOKEN || process.env.GEMINI_API_KEY || "ugc-local-dev";
const COOKIE = "ugc_credits";
const sign = (s) => crypto.createHmac("sha256", SECRET).update(s).digest("base64url").slice(0, 32);

function readCookie(req) {
  const raw = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [body, mac] = decodeURIComponent(raw).split(".");
  if (!body || mac !== sign(body)) return null;
  try { const j = JSON.parse(Buffer.from(body, "base64url").toString()); return Number.isFinite(j.s) && Number.isFinite(j.n) ? j : null; } catch { return null; }
}

export async function userWindow(req) {
  const now = Date.now();
  // signed in: the count lives with the account, the same on every device
  const u = await currentUser(req).catch(() => null);
  if (u) { const start = u.win_start ? new Date(u.win_start).getTime() : 0, old = now - start >= USER_WINDOW_MS, used = old ? 0 : u.win_used; return { user: u.id, start: old ? now : start, used, left: Math.max(0, USER_CREDITS - used), limit: USER_CREDITS, resetAt: used ? start + USER_WINDOW_MS : null, windowMs: USER_WINDOW_MS }; }
  let w = readCookie(req);
  if (!w || now - w.s >= USER_WINDOW_MS) w = { s: now, n: 0, fresh: true };
  const left = Math.max(0, USER_CREDITS - w.n);
  return { start: w.s, used: w.n, left, limit: USER_CREDITS, resetAt: w.fresh && w.n === 0 ? null : w.s + USER_WINDOW_MS, windowMs: USER_WINDOW_MS };
}

export async function chargeCookie(win, cost) {
  if (win.user) { const q = await ready(), h = `${USER_WINDOW_MS / 1000} seconds`; const [r] = await q`update editside.users set win_used = case when win_start is null or win_start < now() - ${h}::interval then ${cost} else win_used + ${cost} end, win_start = case when win_start is null or win_start < now() - ${h}::interval then now() else win_start end where id = ${win.user} returning win_used, win_start`; const start = new Date(r.win_start).getTime(), body = Buffer.from(JSON.stringify({ s: start, n: r.win_used })).toString("base64url"); return { cookie: `${COOKIE}=${body}.${sign(body)}; Path=/; Max-Age=${Math.max(60, Math.ceil((start + USER_WINDOW_MS - Date.now()) / 1000))}; HttpOnly; SameSite=Lax${process.env.VERCEL ? "; Secure" : ""}`, left: Math.max(0, USER_CREDITS - r.win_used), resetAt: new Date(r.win_start).getTime() + USER_WINDOW_MS, used: r.win_used }; }
  const n = Math.min(USER_CREDITS + 10, win.used + cost);
  const body = Buffer.from(JSON.stringify({ s: win.start, n })).toString("base64url");
  const maxAge = Math.ceil((win.start + USER_WINDOW_MS - Date.now()) / 1000) + 60;
  return { cookie: `${COOKIE}=${body}.${sign(body)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${process.env.VERCEL ? "; Secure" : ""}`,
    left: Math.max(0, USER_CREDITS - n), resetAt: win.start + USER_WINDOW_MS, used: n };
}

export function limitHeaders(state) {
  return { "X-Credits-Left": String(state.left), "X-Credits-Limit": String(USER_CREDITS), "X-Credits-Reset": state.resetAt ? String(state.resetAt) : "" };
}

// for routes: returns a 429 Response when the visitor has no credits left, else null
export function limitResponse(win) {
  if (win.left > 0) return null;
  return Response.json({ error: `You have used all ${USER_CREDITS} credits for this ${Math.round(USER_WINDOW_MS / 3600_000)}-hour window. Studio shots and ad variants still work.`, code: "user_limit", resetAt: win.resetAt },
    { status: 429, headers: limitHeaders(win) });
}

export { gatewayConfigured };
