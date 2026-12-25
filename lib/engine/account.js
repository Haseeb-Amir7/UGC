"use client";
import { useSyncExternalStore } from "react";
// Who is signed in, shared by the navigation, the account pages and the cloud save.
let S = { user: undefined, accounts: true }, asked = null; const L = new Set(), set = (x) => { S = { ...S, ...x }; L.forEach((f) => f()); };
export const who = () => S;
export const loadMe = () => (asked ||= fetch("/api/auth/me").then((r) => r.json()).then((j) => { set({ user: j.user || null, accounts: j.accounts !== false }); return S; }).catch(() => { asked = null; set({ user: null }); return S; }));
const server = { user: undefined, accounts: true };
export const useMe = () => useSyncExternalStore((f) => { L.add(f); loadMe(); return () => L.delete(f); }, () => S, () => server);
export async function auth(action, body = {}) {
  let r, j; try { r = await fetch(`/api/auth/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); j = await r.json(); } catch { throw new Error("No connection. Check your internet and try again."); }
  if (!r.ok) throw Object.assign(new Error(j.error || "That did not work. Try again."), { field: j.field, code: j.code }); if ("user" in j) { asked = Promise.resolve(S); set({ user: j.user }); asked = Promise.resolve(S); } return j;
}
