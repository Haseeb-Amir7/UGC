"use client";
import { useEffect, useState } from "react";
import Status from "./Status";

export default function AdList() {
  const [ads, setAds] = useState(null);
  useEffect(() => {
    let alive = true, timer;
    const load = async () => {
      try {
        const r = await fetch("/api/ads", { cache: "no-store" });
        const d = await r.json();
        if (!alive) return;
        setAds(d.ads);
        const active = d.ads.some((a) => !["completed", "failed"].includes(a.status));
        timer = setTimeout(load, active ? 2000 : 8000);
      } catch { timer = setTimeout(load, 5000); }
    };
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  if (ads === null) return <div className="empty">Loading…</div>;
  if (!ads.length) return <div className="empty">No ads yet. Upload a product photo to generate your first ad.</div>;
  return (
    <div className="ads-grid">
      {ads.map((a) => (
        <a key={a.id} href={`/ads/${a.id}`} className="ad-card">
          <div className="ad-thumb">
            {a.poster ? <img src={`/api/files/${a.poster}`} alt="" /> : <Status status={a.status} />}
          </div>
          <div className="ad-meta">
            <div className="ad-title">{a.product_name}</div>
            <div className="chips"><span className="chip">{a.aspect}</span><span className="chip">{a.duration_s}s</span><span className="chip">{a.language.toUpperCase()}</span></div>
            <div style={{ marginTop: 8 }}><Status status={a.status} /></div>
            {a.status !== "completed" && <div className="detail-line">{a.error || a.detail}</div>}
          </div>
        </a>
      ))}
    </div>
  );
}
