"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCredits, view, fmtIn, fmtAt, refreshCredits } from "@/lib/engine/credits";

// The Desk: everything this browser has made, read live from IndexedDB, plus live credits and engines.
function useCount(target, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    let raf, t0;
    const step = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Stat({ k, n, sub, testid }) {
  const v = useCount(n);
  return <div className="dk-stat" data-testid={testid}><span className="mono-cap">{k}</span><b>{v}</b>{sub && <small>{sub}</small>}</div>;
}

function Dial({ left, limit }) {
  const pct = limit ? Math.max(0, Math.min(1, left / limit)) : 0, r = 58, c = 2 * Math.PI * r;
  const v = useCount(left);
  return (
    <div className="dk-dial" role="img" aria-label={`${left} of ${limit} credits left`}>
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={r} className="dk-dial-bg" />
        <circle cx="70" cy="70" r={r} className="dk-dial-fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
        {Array.from({ length: 30 }, (_, i) => <line key={i} x1="70" y1="4" x2="70" y2={i % 5 ? 8 : 11} transform={`rotate(${i * 12} 70 70)`} className="dk-tick" />)}
      </svg>
      <div><b>{v}</b><span className="mono-cap">credits</span></div>
    </div>
  );
}

const greet = () => { const h = new Date().getHours(); return h < 5 ? "Working late." : h < 12 ? "Good morning." : h < 18 ? "Good afternoon." : "Good evening."; };

export default function Dashboard() {
  const snap = useCredits();
  const v = view(snap);
  const [projects, setProjects] = useState(null);
  const [ads, setAds] = useState(null);
  const urls = useRef([]);
  const mk = (b) => { const u = URL.createObjectURL(b); urls.current.push(u); return u; };

  async function load() {
    const st = await import("@/lib/engine/store");
    const [p, a] = await Promise.all([st.listProjects().catch(() => []), st.listAds().catch(() => [])]);
    setProjects(p); setAds(a);
  }
  useEffect(() => { load(); refreshCredits?.(); return () => urls.current.forEach(URL.revokeObjectURL); }, []);

  const images = useMemo(() => (projects || []).reduce((n, p) => n + (p.runs ? p.runs.reduce((a, r) => a + (r.items?.length || 0), 0) : p.images?.length || 0), 0), [projects]);
  const cover = (p) => p.runs?.flatMap((r) => r.items || [])?.[0]?.blob || p.images?.[0]?.blob || p.product;
  const count = (p) => p.runs ? p.runs.reduce((a, r) => a + (r.items?.length || 0), 0) : p.images?.length || 0;

  async function open(p) {
    const st = await import("@/lib/engine/store");
    await st.setHandoff({ projectId: p.id }, "open");
    window.location.href = "/studio?from=dashboard";
  }
  async function remove(p) { const st = await import("@/lib/engine/store"); await st.deleteProject(p.id); load(); }
  async function removeAd(a) { const st = await import("@/lib/engine/store"); await st.deleteAd(a.id); load(); }

  const u = v.user;
  const loading = projects === null;
  return (
    <main className="page dk" data-testid="dashboard">
      <header className="dk-head">
        <div className="dk-hello">
          <span className="mono-cap">The desk · {new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</span>
          <h1>{greet()}<br />Your <span className="serif">studio</span> desk.</h1>
          <div className="dk-actions">
            <a href="/studio" className="h-btn dark magnetic" data-testid="dash-new">New photoshoot<span aria-hidden="true">→</span></a>
            <a href="/video" className="h-btn magnetic">Make a video ad</a>
          </div>
        </div>
        <div className="dk-meter" data-testid="dash-credits">
          <Dial left={u?.left ?? 0} limit={u?.limit ?? 30} />
          <div className="dk-meter-txt">
            <span className="mono-cap">Free window</span>
            <p>{u ? (u.left > 0 ? `${u.left} of ${u.limit} credits left in this ${u.windowHours}-hour window.` : `Window used. Refills ${u.resetAt ? `in ${fmtIn(u.resetAt - Date.now())}` : "soon"}.`) : "Reading your credits…"}</p>
            {u?.resetAt && <small className="muted">Resets at {fmtAt(u.resetAt)}</small>}
          </div>
        </div>
      </header>

      <section className="dk-stats" aria-label="Totals">
        <Stat k="Shoots saved" n={projects?.length || 0} testid="dash-stat-projects" />
        <Stat k="Images developed" n={images} testid="dash-stat-images" />
        <Stat k="Video ads" n={ads?.length || 0} testid="dash-stat-ads" />
        <Stat k="Engines live" n={v.pools.filter((p) => p.state === "ok" || p.state === "low").length} sub={`of ${v.pools.length || 0}`} testid="dash-stat-engines" />
      </section>

      <section className="dk-sec" aria-labelledby="dk-shoots">
        <div className="dk-sec-head"><h2 id="dk-shoots">Contact sheet</h2><span className="mono-cap">{projects?.length || 0} saved shoots</span></div>
        {loading ? <div className="dk-sheet">{[0, 1, 2].map((i) => <div key={i} className="dk-frame skel" />)}</div>
          : projects.length === 0 ? (
            <div className="dk-empty"><b className="serif">Nothing in the tray yet.</b><p>Run a photoshoot and press Save. It lands here, ready to reopen.</p><a href="/studio" className="h-btn dark sm">Start a shoot<span aria-hidden="true">→</span></a></div>
          ) : (
            <div className="dk-sheet">
              {projects.map((p, i) => (
                <article key={p.id} className="dk-frame" data-testid="dash-project" style={{ "--i": i }}>
                  <button type="button" className="dk-open" onClick={() => open(p)} aria-label={`Open ${p.name}`}>
                    <span className="dk-no mono-cap">{String(i + 1).padStart(2, "0")}A</span>
                    {cover(p) && <img src={mk(cover(p))} alt="" loading="lazy" />}
                  </button>
                  <div className="dk-cap"><div><b>{p.name}</b><small>{count(p)} images · {new Date(p.updatedAt).toLocaleDateString()}</small></div>
                    <button type="button" className="dk-x" onClick={() => remove(p)} aria-label={`Delete ${p.name}`} title="Delete">×</button></div>
                </article>
              ))}
            </div>
          )}
      </section>

      <section className="dk-sec" aria-labelledby="dk-ads">
        <div className="dk-sec-head"><h2 id="dk-ads">Video ads</h2><span className="mono-cap">{ads?.length || 0} renders</span></div>
        {ads && ads.length === 0 ? (
          <div className="dk-empty"><b className="serif">No reels yet.</b><p>Turn a shoot into a 1080p video ad with captions and voice.</p><a href="/video" className="h-btn sm">Open video tool</a></div>
        ) : (
          <div className="dk-reels">
            {(ads || []).map((a) => {
              const src = a.blob ? mk(a.blob) : null;
              return (
                <article key={a.id} className="dk-reel" data-testid="dash-ad">
                  {src && <video src={src} muted playsInline loop preload="metadata" onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />}
                  <div className="dk-cap"><div><b>{a.name || "Video ad"}</b><small>{[a.aspect, a.duration && `${a.duration}s`, new Date(a.createdAt).toLocaleDateString()].filter(Boolean).join(" · ")}</small></div>
                    <div className="dk-reel-act">{src && <a href={src} download={`${(a.name || "ad").replace(/\W+/g, "-")}.mp4`} className="dk-dl" aria-label="Download">↓</a>}<button type="button" className="dk-x" onClick={() => removeAd(a)} aria-label="Delete video" title="Delete">×</button></div></div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="dk-sec" aria-labelledby="dk-eng">
        <div className="dk-sec-head"><h2 id="dk-eng">Engines</h2><span className="mono-cap">live status</span></div>
        <div className="dk-engines">
          {v.pools.map((p) => (
            <div key={p.id} className={`dk-eng ${p.state}`} data-testid={`dash-pool-${p.id}`}>
              <span className="dk-led" /><b>{p.label || p.id}</b>
              <small>{p.state === "off" ? "not configured" : p.state === "out" ? `resting${p.refillAt ? `, back in ${fmtIn(p.refillAt - Date.now())}` : ""}` : `≈ ${p.images} images`}</small>
              <i style={{ "--p": p.pct }} />
            </div>
          ))}
          <div className="dk-eng ok"><span className="dk-led" /><b>Puter</b><small>your own account, unlimited by us</small><i style={{ "--p": 1 }} /></div>
        </div>
      </section>
    </main>
  );
}
