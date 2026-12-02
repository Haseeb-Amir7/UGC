"use client";
import { useEffect, useState } from "react";

export default function Providers() {
  const [d, setD] = useState(null);
  useEffect(() => { fetch("/api/providers", { cache: "no-store" }).then((r) => r.json()).then(setD); }, []);
  if (!d) return <div className="empty">Loading…</div>;
  return (
    <div className="two-col">
      <div className="card">
        <h2>Configured</h2>
        <table className="tbl"><thead><tr><th>Engine</th><th>Provider</th><th>Status</th><th>Cost</th></tr></thead><tbody>
          {d.configured.map((p) => <tr key={p.engine + p.provider}><td>{p.engine}</td><td className="mono">{p.provider}</td>
            <td className={p.configured ? "ok" : "hint"}>{p.configured ? "Active" : "Not configured"}</td><td className="hint">{p.cost}</td></tr>)}
        </tbody></table>
        <p className="hint" style={{ marginTop: 12 }}>Add free keys to <span className="mono">.env</span> to enable hosted providers. Nothing here requires payment.</p>
      </div>
      <div className="card">
        <h2>Jobs</h2>
        <dl className="kv"><dt>Total</dt><dd>{d.stats.total}</dd><dt>Completed</dt><dd className="ok">{d.stats.completed}</dd><dt>Failed</dt><dd className="bad">{d.stats.failed}</dd><dt>Active</dt><dd>{d.stats.active}</dd></dl>
        <h2 style={{ marginTop: 20 }}>Hosted calls (real)</h2>
        {d.usage.length ? (
          <table className="tbl"><thead><tr><th>Provider</th><th>Calls</th><th>OK</th><th>Avg</th></tr></thead><tbody>
            {d.usage.map((u) => <tr key={u.provider + u.model}><td className="mono">{u.provider}/{u.model}</td><td>{u.calls}</td><td>{u.ok}</td><td>{u.avg_ms ?? "–"} ms</td></tr>)}
          </tbody></table>
        ) : <p className="hint">No hosted provider has been called yet.</p>}
      </div>
    </div>
  );
}
