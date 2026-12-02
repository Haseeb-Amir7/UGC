"use client";
import { useCallback, useEffect, useState } from "react";
import Status from "./Status";
import Segmented from "./Segmented";
import { STATUS_LABELS, STATUS_ORDER, LANGUAGES, ASPECTS, DURATIONS } from "@/lib/options";

const fmtTime = (iso) => new Date(iso).toLocaleTimeString([], { hour12: false });

export default function AdDetail({ id }) {
  const [data, setData] = useState(null);
  const [events, setEvents] = useState([]);
  const [err, setErr] = useState("");
  const [variant, setVariant] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/ads/${id}`, { cache: "no-store" });
    if (!r.ok) { setErr("Ad not found"); return; }
    const d = await r.json();
    setData(d);
    setEvents(d.events);
    setVariant((v) => v || { language: d.ad.language, aspect: d.ad.aspect, duration: d.ad.duration_s });
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Live status over SSE: only real events written by the worker.
  useEffect(() => {
    if (!data || ["completed", "failed"].includes(data.job?.status)) return;
    const lastId = events.length ? events[events.length - 1].id : 0;
    const es = new EventSource(`/api/ads/${id}/events?after=${lastId}`);
    es.addEventListener("event", (e) => {
      const row = JSON.parse(e.data);
      setEvents((prev) => (prev.some((p) => p.id === row.id) ? prev : [...prev, row]));
    });
    es.addEventListener("done", () => { es.close(); load(); });
    es.onerror = () => { es.close(); setTimeout(load, 2000); };
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.job?.id, data?.job?.status]);

  if (err) return <div className="empty">{err}</div>;
  if (!data) return <div className="empty">Loading…</div>;

  const { ad, scenes, job, usage } = data;
  const status = events.length ? events[events.length - 1].status : job?.status;
  const done = status === "completed";
  const failed = status === "failed";
  const meta = ad.output_meta || {};
  const qa = ad.qa_report;
  const reached = new Set(events.map((e) => e.status));
  const currentIdx = STATUS_ORDER.indexOf(status);
  const lastMsg = events.length ? events[events.length - 1].message : job?.detail;

  async function retry() {
    setBusy(true);
    await fetch(`/api/ads/${id}/retry`, { method: "POST" });
    setEvents([]);
    setBusy(false);
    load();
  }

  async function makeVariant() {
    setBusy(true);
    const fd = new FormData();
    fd.set("product_id", ad.product_id);
    fd.set("language", variant.language);
    fd.set("aspect", variant.aspect);
    fd.set("duration", String(variant.duration));
    fd.set("preference", ad.preference);
    if (ad.direction) fd.set("direction", ad.direction);
    if (ad.cta) fd.set("cta", ad.cta);
    const r = await fetch("/api/ads", { method: "POST", body: fd });
    const d = await r.json();
    setBusy(false);
    if (r.ok) window.location.href = `/ads/${d.id}`;
    else setErr(d.error);
  }

  const isRtl = ad.language === "ur";
  return (
    <>
      <div className="page-head">
        <div>
          <a href="/" className="hint">← Studio</a>
          <h1>{ad.product.name}</h1>
          <p className="sub">{ad.duration_s}s · {ad.aspect} · {LANGUAGES.find((l) => l.value === ad.language)?.label} · {ad.preference}</p>
        </div>
        <Status status={status} />
      </div>

      <div className="grid-detail">
        <div>
          <div className="player">
            {done && ad.output_path ? (
              <video key={ad.output_path} src={`/api/files/${ad.output_path}`} controls playsInline autoPlay muted loop
                poster={meta.poster ? `/api/files/${meta.poster}` : undefined} />
            ) : (
              <div className="player-placeholder" style={{ aspectRatio: ad.aspect.replace(":", "/") }}>
                <div><Status status={status} /><p style={{ marginTop: 10 }}>{lastMsg}</p></div>
              </div>
            )}
          </div>
          <div className="actions">
            {done && <a className="btn btn-accent" href={`/api/files/${ad.output_path}?download=1`}>Download MP4</a>}
            {(done || failed) && <button className="btn" onClick={retry} disabled={busy}>Re-run (reuses cached steps)</button>}
          </div>
          {failed && ad.error && <div className="error-box" style={{ marginTop: 12 }}>{ad.error}</div>}

          {(done || failed) && variant && (
            <div className="card" style={{ marginTop: 16 }}>
              <h2>Make a variant</h2>
              <div className="field"><label>Language</label><Segmented options={LANGUAGES} value={variant.language} onChange={(v) => setVariant({ ...variant, language: v })} /></div>
              <div className="field"><label>Format</label><Segmented options={ASPECTS} value={variant.aspect} onChange={(v) => setVariant({ ...variant, aspect: v })} /></div>
              <div className="field"><label>Duration</label><Segmented options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))} value={variant.duration} onChange={(v) => setVariant({ ...variant, duration: v })} /></div>
              <button className="btn btn-primary" onClick={makeVariant} disabled={busy}>Generate variant</button>
              <p className="hint" style={{ marginTop: 8 }}>Same product, cutout and voice cache are reused.</p>
            </div>
          )}
        </div>

        <div>
          <div className="two-col">
            <div className="card">
              <h2>Progress</h2>
              <ul className="steps">
                {STATUS_ORDER.map((s, i) => {
                  const cls = failed && s === [...reached].filter((x) => x !== "failed").pop() ? "failed"
                    : status === s && !done ? "current" : reached.has(s) || i < currentIdx || done ? "done" : "";
                  return <li key={s} className={cls}><span className="tick">{cls === "done" ? "✓" : cls === "failed" ? "!" : ""}</span>{STATUS_LABELS[s]}</li>;
                })}
              </ul>
            </div>
            <div className="card">
              <h2>Output</h2>
              {done ? (
                <dl className="kv">
                  <dt>Export</dt><dd>{meta.export_resolution} · {meta.fps}fps · H.264</dd>
                  <dt>Duration</dt><dd>{meta.duration_s?.toFixed(2)}s</dd>
                  <dt>Size</dt><dd>{(meta.size_bytes / 1048576).toFixed(2)} MB</dd>
                  <dt>Visual source</dt><dd>{meta.ai_video ? "AI hero clip + composited" : "Native composite (no upscaling)"}</dd>
                  <dt>Script</dt><dd className="mono">{meta.script_source}</dd>
                  <dt>Voice</dt><dd className="mono">{meta.voice} @ {meta.voice_speed}x</dd>
                  <dt>Render time</dt><dd>{meta.total_s}s</dd>
                  <dt>QA</dt><dd className={qa?.passed ? "ok" : "bad"}>{qa?.passed ? "All checks passed" : "Failed"}</dd>
                </dl>
              ) : <p className="hint">Available after rendering.</p>}
            </div>
          </div>

          <div className="card">
            <h2>Activity</h2>
            <div className="log">
              {events.map((e) => <div key={e.id}><time>{fmtTime(e.created_at)}</time><span>{e.message}</span></div>)}
            </div>
          </div>

          {scenes.length > 0 && (
            <div className="card">
              <h2>Scenes</h2>
              <table className="tbl">
                <thead><tr><th>Time</th><th>Purpose</th><th>Voiceover</th><th>Visual</th></tr></thead>
                <tbody>
                  {scenes.map((s) => (
                    <tr key={s.id}>
                      <td className="mono">{s.start_s.toFixed(1)}–{s.end_s.toFixed(1)}s</td>
                      <td>{s.purpose}</td>
                      <td className={isRtl ? "rtl" : ""}>{s.script_line}</td>
                      <td className="hint">{s.visual?.background}{s.visual?.ai_clip ? " · AI clip" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {qa && (
            <div className="card">
              <h2>Quality checks</h2>
              <table className="tbl">
                <tbody>
                  {qa.checks.map((c) => (
                    <tr key={c.check}>
                      <td className={c.ok ? "ok" : "bad"}>{c.ok ? "Pass" : "Fail"}</td>
                      <td>{c.check.replaceAll("_", " ")}</td>
                      <td className="hint mono">{typeof c.detail === "string" ? c.detail : `${c.detail.length} scenes checked`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {usage.length > 0 && (
            <div className="card">
              <h2>Provider calls</h2>
              <table className="tbl"><tbody>
                {usage.map((u, i) => <tr key={i}><td>{u.engine}</td><td className="mono">{u.provider}/{u.model}</td><td className={u.status === "ok" ? "ok" : "bad"}>{u.status}{u.error_code ? ` (${u.error_code})` : ""}</td><td className="hint">{u.latency_ms ?? "–"} ms</td></tr>)}
              </tbody></table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
