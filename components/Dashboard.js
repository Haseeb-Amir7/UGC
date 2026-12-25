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
  return <div className="db-stat" data-testid={testid}><span>{k}</span><b>{v}</b>{sub && <small>{sub}</small>}</div>;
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
  const latest = projects?.[0];
  const pct = u?.limit ? Math.round((u.left / u.limit) * 100) : 0;
  const PX = (id, w = 700) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
  return (
    <main className="page db" data-testid="dashboard">
      <header className="db-top">
        <div>
          <span className="db-date">{new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</span>
          <h1>{greet()}</h1>
          <p className="db-sub">{loading ? "Loading your work…" : projects.length ? `You have ${projects.length} saved ${projects.length === 1 ? "shoot" : "shoots"} and ${images} images.` : "Start a shoot and it will be saved here."}</p>
        </div>
        <div className="db-credit" data-testid="dash-credits">
          <Dial left={u?.left ?? 0} limit={u?.limit ?? 30} />
          <div>
            <b>{u ? `${u.left} credits left` : "Reading credits…"}</b>
            <div className="db-bar"><i style={{ width: `${pct}%` }} /></div>
            <small>{u?.resetAt ? `Refills ${fmtIn(u.resetAt - Date.now())} · ${fmtAt(u.resetAt)}` : `${u?.limit ?? 30} free credits every ${u?.windowHours ?? 5} hours`}</small>
          </div>
        </div>
      </header>

      <section className="db-actions" aria-label="Quick actions">
        <a href="/studio" className="db-act big" data-tilt="6" data-testid="dash-new" style={{ "--img": `url(${PX(17891264)})` }}>
          <span className="db-act-k">Photoshoot</span><b>New shoot</b><p>Upload a product, get models, studio sets, UGC and covers.</p><i>Start →</i>
        </a>
        <a href="/editor" className="db-act" data-testid="dash-editor" style={{ "--img": `url(${PX(14687019)})` }}>
          <span className="db-act-k">Create video</span><b>Describe a video</b><p>Get a finished ad, or have your raw video edited.</p><i>Open →</i>
        </a>
        <a href="/video" className="db-act" style={{ "--img": `url(${PX(7896560)})` }}>
          <span className="db-act-k">Video</span><b>Make a video ad</b><p>Turn photos into a 9:16 ad with captions and voice.</p><i>Open →</i>
        </a>
        {latest ? (
          <button type="button" className="db-act" onClick={() => open(latest)} style={cover(latest) ? { "--img": `url(${mk(cover(latest))})` } : undefined}>
            <span className="db-act-k">Continue</span><b>{latest.name}</b><p>{count(latest)} images · {new Date(latest.updatedAt).toLocaleDateString()}</p><i>Open shoot →</i>
          </button>
        ) : (
          <a href="/pricing" className="db-act" style={{ "--img": `url(${PX(8558523)})` }}>
            <span className="db-act-k">Plans</span><b>Free while in beta</b><p>30 credits every 5 hours. Studio shots and variants cost nothing.</p><i>See plans →</i>
          </a>
        )}
      </section>

      <section className="db-stats" aria-label="Totals">
        <Stat k="Saved shoots" n={projects?.length || 0} testid="dash-stat-projects" />
        <Stat k="Images made" n={images} testid="dash-stat-images" />
        <Stat k="Video ads" n={ads?.length || 0} testid="dash-stat-ads" />
        <Stat k="Engines online" n={v.pools.filter((p) => p.state === "ok" || p.state === "low").length} sub={`of ${v.pools.length || 0} free engines`} testid="dash-stat-engines" />
      </section>

      <section className="db-sec" aria-labelledby="db-shoots">
        <div className="db-sec-head"><h2 id="db-shoots">Your shoots</h2>{projects?.length > 0 && <span>{projects.length} saved</span>}</div>
        {loading ? <div className="db-covers">{[0, 1, 2, 3].map((i) => <div key={i} className="db-cover skel" />)}</div>
          : projects.length === 0 ? (
            <div className="db-empty">
              <div className="db-empty-cover"><img src={PX(17891264, 500)} alt="" /><span className="db-mast">Editside</span><span className="db-empty-tag">Your first issue</span></div>
              <div><b>No shoots yet</b><p>Run a photoshoot and press Save. Every shoot lands here as a cover you can reopen, download or turn into a video.</p><a href="/studio" className="db-btn">Start a shoot →</a></div>
            </div>
          ) : (
            <div className="db-covers">
              {projects.map((p, i) => (
                <article key={p.id} className="db-cover" data-testid="dash-project" style={{ "--i": i }}>
                  <button type="button" data-tilt="12" className="dk-open db-cover-img" onClick={() => open(p)} aria-label={`Open ${p.name}`}>
                    {cover(p) && <img src={mk(cover(p))} alt="" loading="lazy" />}
                    <span className="db-mast">Editside</span>
                    <span className="db-no">Nº {String(projects.length - i).padStart(2, "0")}</span>
                  </button>
                  <div className="db-cap"><div><b>{p.name}</b><small>{count(p)} images · {new Date(p.updatedAt).toLocaleDateString()}</small></div>
                    <button type="button" className="db-x" onClick={() => remove(p)} aria-label={`Delete ${p.name}`} title="Delete">×</button></div>
                </article>
              ))}
            </div>
          )}
      </section>

      <section className="db-sec" aria-labelledby="db-ads">
        <div className="db-sec-head"><h2 id="db-ads">Video ads</h2>{ads?.length > 0 && <span>{ads.length} renders</span>}</div>
        {ads && ads.length === 0 ? (
          <div className="db-empty slim"><div><b>No video ads yet</b><p>Open a shoot and press Make video ad, or start from the video tool.</p><a href="/video" className="db-btn ghost">Open video tool →</a></div></div>
        ) : (
          <div className="db-reels">
            {(ads || []).map((a) => {
              const src = a.blob ? mk(a.blob) : null;
              return (
                <article key={a.id} className="db-reel" data-testid="dash-ad">
                  {src && <video src={src} muted playsInline loop preload="metadata" onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />}
                  <div className="db-cap"><div><b>{a.name || "Video ad"}</b><small>{[a.aspect, a.duration && `${a.duration}s`, new Date(a.createdAt).toLocaleDateString()].filter(Boolean).join(" · ")}</small></div>
                    <div className="db-row">{src && <a href={src} download={`${(a.name || "ad").replace(/\W+/g, "-")}.mp4`} className="db-x" aria-label="Download">↓</a>}<button type="button" className="db-x" onClick={() => removeAd(a)} aria-label="Delete video" title="Delete">×</button></div></div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="db-sec" aria-labelledby="db-eng">
        <div className="db-sec-head"><h2 id="db-eng">Engines</h2><span>Live status</span></div>
        <div className="db-engines">
          {v.pools.map((p) => (
            <div key={p.id} className={`db-eng ${p.state}`} data-testid={`dash-pool-${p.id}`}>
              <span className="db-led" /><b>{p.label || p.id}</b>
              <small>{p.state === "off" ? "Not configured" : p.state === "out" ? `Resting${p.refillAt ? `, back in ${fmtIn(p.refillAt - Date.now())}` : ""}` : `About ${p.images} images left`}</small>
              <i style={{ "--p": p.pct }} />
            </div>
          ))}
          <div className="db-eng ok"><span className="db-led" /><b>Premium</b><small>Runs on your own free account</small><i style={{ "--p": 1 }} /></div>
        </div>
      </section>
    </main>
  );
}
