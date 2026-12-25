import { hasDb, ready, allow } from "@/lib/server/db";
import { hash, same, newCode, cleanCode, openSession, closeSession, clearCookie, currentUser, foreign, ipOf } from "@/lib/server/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const J = (o, status = 200, cookie) => Response.json(o, { status, headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) } });
const pub = (u) => u && { id: u.id, email: u.email, name: u.name, since: u.created_at };
const NODB = () => J({ error: "Accounts are not switched on for this site yet. You can keep using every tool without one.", code: "nodb" }, 503), BUSY = "Too many tries. Wait a few minutes and try again.";
const mail = (e) => String(e || "").trim().toLowerCase(), okMail = (e) => e.length < 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e), badPass = (p) => (typeof p !== "string" || p.length < 8 ? "Use at least 8 characters for the password." : p.length > 200 ? "That password is too long." : null);
const guard = (f) => async (req, ctx) => { try { return await f(req, (await ctx.params).action); } catch (e) { console.error("auth", e?.code || "", e?.message); return J({ error: "The account service did not answer. Try again in a moment.", code: "db" }, 503); } };

export const GET = guard(async (req, a) => { if (a !== "me") return J({ error: "Not found" }, 404); if (!hasDb()) return J({ user: null, accounts: false }); return J({ user: pub(await currentUser(req)), accounts: true }); });

export const POST = guard(async (req, a) => {
  if (!hasDb()) return NODB(); if (foreign(req)) return J({ error: "Not allowed" }, 403); const b = await req.json().catch(() => ({})), ip = ipOf(req), email = mail(b.email), q = await ready();
  if (a === "signup") {
    if (!okMail(email)) return J({ error: "Check the email address.", field: "email" }, 400); const p = badPass(b.password); if (p) return J({ error: p, field: "password" }, 400); if (!(await allow(`up:${ip}`, 12, 60))) return J({ error: BUSY }, 429);
    const code = newCode(), name = String(b.name || "").trim().slice(0, 60) || email.split("@")[0], [u] = await q`insert into editside.users (email, name, pass, recovery) values (${email}, ${name}, ${await hash(b.password)}, ${await hash(code)}) on conflict (email) do nothing returning *`;
    if (!u) return J({ error: "There is already an account with this email. Sign in instead.", field: "email", code: "exists" }, 409); return J({ user: pub(u), recovery: code }, 200, await openSession(u.id));
  }
  if (a === "signin") {
    if (!okMail(email) || !b.password) return J({ error: "Enter your email and password." }, 400); if (!(await allow(`in:${ip}`, 30, 10)) || !(await allow(`in:${email}`, 10, 10))) return J({ error: BUSY }, 429);
    const [u] = await q`select * from editside.users where email = ${email}`, good = await same(String(b.password), u?.pass || "AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"); if (!u || !good) return J({ error: "Email or password is wrong." }, 401); return J({ user: pub(u) }, 200, await openSession(u.id));
  }
  if (a === "reset") {
    const p = badPass(b.password); if (p) return J({ error: p, field: "password" }, 400); if (!(await allow(`re:${ip}`, 10, 30)) || !(await allow(`re:${email}`, 6, 30))) return J({ error: BUSY }, 429);
    const [u] = await q`select * from editside.users where email = ${email}`; if (!u || !(await same(cleanCode(b.code), u.recovery))) return J({ error: "That email and recovery code do not match.", field: "code" }, 401);
    const code = newCode(); await q`update editside.users set pass = ${await hash(b.password)}, recovery = ${await hash(code)} where id = ${u.id}`; await q`delete from editside.sessions where user_id = ${u.id}`; return J({ user: pub(u), recovery: code }, 200, await openSession(u.id));
  }
  if (a === "signout") { await closeSession(req); return J({ user: null }, 200, clearCookie()); }
  const me = await currentUser(req); if (!me) return J({ error: "Sign in first." }, 401);
  if (a === "update") { const name = String(b.name || "").trim().slice(0, 60); if (!name) return J({ error: "Enter a name.", field: "name" }, 400); const [u] = await q`update editside.users set name = ${name} where id = ${me.id} returning *`; return J({ user: pub(u) }); }
  if (a === "delete") { if (!(await allow(`de:${me.id}`, 6, 30))) return J({ error: BUSY }, 429); const [u] = await q`select pass from editside.users where id = ${me.id}`; if (!(await same(String(b.password || ""), u.pass))) return J({ error: "That password is wrong.", field: "password" }, 401); await q`delete from editside.users where id = ${me.id}`; return J({ user: null }, 200, clearCookie()); }
  return J({ error: "Not found" }, 404);
});
