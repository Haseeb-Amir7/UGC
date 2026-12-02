"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Segmented from "./Segmented";
import { LANGUAGES, DURATIONS, ASPECTS, PREFERENCES, ANGLES } from "@/lib/options";

export default function NewAdForm() {
  const router = useRouter();
  const fileRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [opts, setOpts] = useState({ language: "en", duration: 10, aspect: "9:16", preference: "balanced", direction: "" });
  const set = (k) => (v) => setOpts((o) => ({ ...o, [k]: v }));

  function pick(list) {
    const imgs = [...list].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, 5);
    if (!imgs.length) { setError("Please add a JPG, PNG or WebP product photo."); return; }
    setError("");
    setFiles(imgs.map((f) => ({ file: f, url: URL.createObjectURL(f) })));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);
    if (!files.length) { setError("Add at least one product photo."); return; }
    files.forEach((f) => fd.append("images", f.file));
    Object.entries(opts).forEach(([k, v]) => fd.set(k, String(v)));
    setBusy(true);
    try {
      const res = await fetch("/api/ads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      router.push(`/ads/${data.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>New ad</h2>
      {error && <div className="error-box">{error}</div>}
      <div className="field">
        <label>Product photo</label>
        <div className={`drop ${over ? "over" : ""}`} onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
          <strong>Drop product photos</strong> or click to browse
          <div className="hint">JPG, PNG, WebP up to 15 MB. First photo is used as the hero. Transparent PNGs skip background removal.</div>
          {files.length > 0 && <div className="thumbs">{files.map((f) => <img key={f.url} src={f.url} alt="" />)}</div>}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => pick(e.target.files)} />
      </div>
      <div className="field"><label htmlFor="name">Product name</label>
        <input id="name" name="name" className="input" required maxLength={80} placeholder="e.g. LUMA Glow Serum" /></div>
      <div className="field"><label htmlFor="description">What it does</label>
        <textarea id="description" name="description" className="textarea" maxLength={1200}
          placeholder="Key benefits, who it's for, what makes it different. The script only claims what you write here." /></div>
      <div className="field"><label htmlFor="url">Product URL (optional)</label>
        <input id="url" name="url" className="input" type="url" placeholder="https://" /></div>
      <div className="field"><label>Language</label><Segmented name="Language" options={LANGUAGES} value={opts.language} onChange={set("language")} /></div>
      <div className="row2">
        <div className="field"><label>Duration</label><Segmented name="Duration" options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))} value={opts.duration} onChange={set("duration")} /></div>
        <div className="field"><label>Format</label><Segmented name="Format" options={ASPECTS} value={opts.aspect} onChange={set("aspect")} /></div>
      </div>
      <div className="field"><label>Mode</label><Segmented name="Mode" options={PREFERENCES} value={opts.preference} onChange={set("preference")} />
        <span className="hint">{PREFERENCES.find((p) => p.value === opts.preference)?.hint}</span></div>
      <div className="row2">
        <div className="field"><label htmlFor="direction">Angle</label>
          <select id="direction" className="select" value={opts.direction} onChange={(e) => set("direction")(e.target.value)}>
            {ANGLES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select></div>
        <div className="field"><label htmlFor="cta">CTA (optional)</label>
          <input id="cta" name="cta" className="input" maxLength={60} placeholder="Shop now" /></div>
      </div>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Uploading…" : "Generate ad"}</button>
    </form>
  );
}
