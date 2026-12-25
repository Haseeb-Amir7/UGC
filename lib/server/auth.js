// Email and password accounts. Passwords are scrypt hashes, sessions are random tokens kept only as a hash.
import crypto from "node:crypto";
import { promisify } from "node:util";
import { ready, hasDb } from "./db";

const scrypt = promisify(crypto.scrypt), NAME = "es_session", DAYS = 60, sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
export async function hash(p) { const s = crypto.randomBytes(16), k = await scrypt(p.normalize("NFKC"), s, 32); return `${s.toString("base64url")}.${k.toString("base64url")}`; }
export async function same(p, stored) { const [s, k] = String(stored).split("."); if (!k) return false; const a = Buffer.from(k, "base64url"), b = await scrypt(p.normalize("NFKC"), Buffer.from(s, "base64url"), 32); return a.length === b.length && crypto.timingSafeEqual(a, b); }
// four short groups without letters that look alike
export const newCode = () => { const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", b = crypto.randomBytes(16); return [...b].map((x) => A[x % A.length]).join("").match(/.{4}/g).join("-"); };
export const cleanCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").match(/.{1,4}/g)?.join("-") || "";
const cookieOf = (v, age) => `${NAME}=${v}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${process.env.VERCEL ? "; Secure" : ""}`;
export const clearCookie = () => cookieOf("", 0);
const tokenOf = (req) => (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${NAME}=`))?.slice(NAME.length + 1) || null;
export async function openSession(userId) { const q = await ready(), t = crypto.randomBytes(32).toString("base64url"); await q`insert into editside.sessions (id, user_id, expires_at) values (${sha(t)}, ${userId}, now() + ${DAYS + " days"}::interval)`; q`delete from editside.sessions where expires_at < now()`.catch(() => {}); return cookieOf(t, DAYS * 86400); }
export async function closeSession(req) { const t = tokenOf(req); if (t) { const q = await ready(); await q`delete from editside.sessions where id = ${sha(t)}`; } }
export async function currentUser(req) { const t = tokenOf(req); if (!t || !hasDb()) return null; const q = await ready(), [u] = await q`select u.id, u.email, u.name, u.created_at, u.win_start, u.win_used from editside.sessions s join editside.users u on u.id = s.user_id where s.id = ${sha(t)} and s.expires_at > now()`; return u || null; }
// only our own pages may change things
export const foreign = (req) => { const o = req.headers.get("origin"); if (!o) return false; try { return new URL(o).host !== (req.headers.get("x-forwarded-host") || req.headers.get("host")); } catch { return true; } };
export const ipOf = (req) => (req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "local").trim();
