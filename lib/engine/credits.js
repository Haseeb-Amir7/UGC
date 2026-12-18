"use client";
// Client side of the credit system: one store for the visitor's credits, every free pool and which engines are used up.
// AppShell installs a fetch watcher, so every /api response that carries credit headers updates the store.
import { useSyncExternalStore } from "react";

const LS_EX = "ugc-exhausted", LS_LOG = "ugc-usage-log";
const state = { data: null, user: null, exhausted: {}, log: [], at: 0 };
const subs = new Set();
let snap = { ...state };
const emit = () => { snap = { ...state }; subs.forEach((f) => f()); };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "") ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let booted = false;
function boot() {
  if (booted || typeof window === "undefined") return;
  booted = true;
  state.exhausted = load(LS_EX, {});
  state.log = load(LS_LOG, []).filter((x) => x.t > Date.now() - 31 * 864e5);
}

const nextUtcMidnight = (now = Date.now()) => { const d = new Date(now); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const todayStart = (now = Date.now()) => nextUtcMidnight(now) - 864e5;
// a pool's engines; UI engine choices map onto pools
const ENGINE_POOL = { schnell: "cloudflare", cf4b: "cloudflare", cf9b: "cloudflare", qwen: "huggingface", grok: "gateway", gemini: "gateway" };
export const CHOICE_POOL = { fast: "cloudflare", best: "huggingface", grok: "gateway" };

export async function refreshCredits() {
  boot();
  try {
    const r = await fetch("/api/credits", { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    state.data = j; state.user = j.user; state.at = Date.now();
    emit();
  } catch { /* offline: keep the last numbers */ }
}

function markEx(engine, until) { state.exhausted[engine] = until; save(LS_EX, state.exhausted); }

// called by the fetch watcher with any /api response
export async function noteResponse(url, res) {
  boot();
  const h = res.headers;
  let changed = false;
  if (h.get("X-Credits-Left") != null && h.get("X-Credits-Left") !== "") {
    state.user = { ...(state.user || {}), left: Number(h.get("X-Credits-Left")), limit: Number(h.get("X-Credits-Limit")), resetAt: Number(h.get("X-Credits-Reset")) || null };
    changed = true;
  }
  const tried = h.get("X-Tried");
  let triedList = tried ? JSON.parse(tried) : [];
  if (!res.ok && (h.get("content-type") || "").includes("json")) {
    try { const j = await res.clone().json(); triedList = j.tried || triedList; if (j.code === "user_limit") { state.user = { ...(state.user || {}), left: 0, resetAt: j.resetAt }; changed = true; } } catch {}
  }
  for (const t of triedList) if (t.code === "quota" && ENGINE_POOL[t.engine]) { markEx(t.engine, ENGINE_POOL[t.engine] === "gateway" ? Date.now() + 6 * 3600e3 : nextUtcMidnight()); changed = true; }
  const engine = h.get("X-Engine") || (res.ok && /\/api\/(scene|views|background)/.test(url) ? "cf4b" : null);
  if (res.ok && engine && ENGINE_POOL[engine]) {
    state.log.push({ t: Date.now(), e: engine }); save(LS_LOG, state.log.slice(-2000));
    if (state.exhausted[engine]) { delete state.exhausted[engine]; save(LS_EX, state.exhausted); }
    changed = true;
  }
  if (changed) emit();
}

export function installFetchWatcher() {
  if (typeof window === "undefined" || window.__ugcFetch) return;
  const orig = window.fetch.bind(window);
  window.__ugcFetch = true;
  window.fetch = async (input, init) => {
    const res = await orig(input, init);
    const url = typeof input === "string" ? input : input?.url || "";
    if (url.startsWith("/api/") && !url.startsWith("/api/credits")) noteResponse(url, res).catch(() => {});
    return res;
  };
}

// ---- derived view -----------------------------------------------------------------------------
export function view(s = snap, now = Date.now()) {
  const d = s.data;
  const pools = (d?.pools || []).map((p) => {
    const exUntil = Math.max(p.exhaustedUntil || 0, ...p.engines.map((e) => (s.exhausted[e] > now ? s.exhausted[e] : 0)));
    const since = p.id === "gateway" ? now - 30 * 864e5 : todayStart(now);
    const usedEst = s.log.filter((x) => x.t >= since && p.engines.includes(x.e)).reduce((a, x) => a + (p.perImage[x.e] || 0), 0);
    const remaining = exUntil ? 0 : p.live ? p.remaining : Math.max(0, p.cap - usedEst);
    const cheapest = Math.min(...Object.values(p.perImage));
    const images = Math.floor(remaining / cheapest + 1e-9);
    const state = !p.configured ? "off" : exUntil || images < 1 ? "out" : remaining / p.cap < 0.2 ? "low" : "ok";
    return { ...p, remaining, images, pct: p.configured ? Math.max(0, Math.min(1, remaining / p.cap)) : 0, state,
      refillAt: exUntil || p.resetAt || null, live: p.live, usedEst };
  });
  const byId = Object.fromEntries(pools.map((p) => [p.id, p]));
  const usable = pools.filter((p) => p.state === "ok" || p.state === "low");
  const totalImages = usable.reduce((a, p) => a + p.images, 0);
  const user = s.user || d?.user || null;
  const userOut = user && user.left <= 0 && (!user.resetAt || user.resetAt > now);
  function choice(id) {
    if (id === "puter") return { available: true, note: "Your own Puter account" };
    if (userOut) return { available: false, reason: "limit", refillAt: user.resetAt };
    if (id === "auto") return usable.length ? { available: true, note: `≈ ${totalImages} images left across ${usable.length} free engines` } : { available: false, reason: pools.some((p) => p.configured) ? "out" : "off", refillAt: Math.min(...pools.filter((p) => p.refillAt).map((p) => p.refillAt)) || null };
    const p = byId[CHOICE_POOL[id]];
    if (!p) return { available: false, reason: "off" };
    if (p.state === "off") return { available: false, reason: "off" };
    if (p.state === "out") return { available: false, reason: "out", refillAt: p.refillAt, pool: p };
    return { available: true, note: `≈ ${p.images} left${p.live ? "" : " (est.)"}`, pool: p };
  }
  return { ready: Boolean(d), user, userOut, pools, totalImages, choice, cost: d?.cost || {} };
}

export function useCredits() {
  boot();
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => snap, () => snap);
}

export function fmtIn(ms) {
  if (!ms || ms <= 0) return "now";
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${String(m % 60).padStart(2, "0")}m`;
}
export function fmtAt(t) { return t ? new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""; }
