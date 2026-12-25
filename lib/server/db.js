// Postgres: Neon or Supabase, whichever is connected in Vercel. Tables are made on first use.
// Without a database the site still works, only accounts are switched off.
import postgres from "postgres";

const found = () => { const ok = (v) => /^postgres(ql)?:\/\//.test(v || ""), E = process.env; for (const k of ["DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL", "NEON_DATABASE_URL"]) if (ok(E[k])) return E[k]; const k = Object.keys(E).filter((x) => /(DATABASE|POSTGRES)_URL$|_URL$/.test(x) && ok(E[x]) && !/NON_POOLING|UNPOOLED/.test(x)).sort()[0]; return k ? E[k] : null; };
export const hasDb = () => !!found();
const G = globalThis; // one pool per server instance, also across hot reloads
export function db() {
  if (G.__esql) return G.__esql; const raw = found(); if (!raw) return null; const u = new URL(raw), local = ["localhost", "127.0.0.1"].includes(u.hostname); u.search = ""; // extra url flags are for other drivers
  return (G.__esql = postgres(u.toString(), { ssl: local ? false : "require", max: 4, idle_timeout: 20, connect_timeout: 12, prepare: false, onnotice: () => {} }));
}
const SCHEMA = `
create schema if not exists editside;
create table if not exists editside.users (id uuid primary key default gen_random_uuid(), email text not null unique, name text not null default '', pass text not null, recovery text not null, win_start timestamptz, win_used int not null default 0, created_at timestamptz not null default now());
create table if not exists editside.sessions (id text primary key, user_id uuid not null references editside.users(id) on delete cascade, expires_at timestamptz not null, created_at timestamptz not null default now());
create index if not exists sessions_user on editside.sessions(user_id);
create table if not exists editside.items (id text not null, user_id uuid not null references editside.users(id) on delete cascade, kind text not null, name text not null default '', data jsonb not null default '{}', thumb text, updated_at timestamptz not null default now(), primary key (user_id, id));
create table if not exists editside.files (id uuid primary key default gen_random_uuid(), user_id uuid not null references editside.users(id) on delete cascade, item_id text not null, mime text not null, size int not null, body bytea not null);
create index if not exists files_item on editside.files(user_id, item_id);
create table if not exists editside.hits (key text primary key, n int not null, until timestamptz not null);
alter table editside.users enable row level security; alter table editside.sessions enable row level security; alter table editside.items enable row level security; alter table editside.files enable row level security; alter table editside.hits enable row level security;`;
export async function ready() {
  const q = db(); if (!q) return null; if (!G.__eready) { G.__eready = q.begin(async (t) => { await t`select pg_advisory_xact_lock(778201)`; await t.unsafe(SCHEMA); }).catch((e) => { G.__eready = null; throw e; }); } await G.__eready; return q;
}
// counts tries per key; false when there were too many
export async function allow(key, max, minutes) { const q = await ready(), [r] = await q`insert into editside.hits (key, n, until) values (${key}, 1, now() + ${minutes + " minutes"}::interval) on conflict (key) do update set n = case when editside.hits.until < now() then 1 else editside.hits.n + 1 end, until = case when editside.hits.until < now() then now() + ${minutes + " minutes"}::interval else editside.hits.until end returning n`; if (Math.random() < 0.02) q`delete from editside.hits where until < now()`.catch(() => {}); return r.n <= max; }
