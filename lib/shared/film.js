// One photo + one voice line in, a short talking video out. Runs on free public GPU services (open LTX
// video models), called from the visitor's own browser with no key or account of any kind: these
// services belong to other people, so no token of ours is ever sent to them.
// Tested live on 24 Dec 2026: 29 s and 37 s for a 6.7 s scene. Each visitor gets about two GPU minutes a
// day without an account, so a video is filmed in as few takes as possible.
export const quota = { wait: "" }; // how long until this visitor can film again, when a studio says so
export const STUDIOS = [
  { id: "a", host: "https://naicoi-ltx25-image-audio-to-video.hf.space", fn: "generate", data: (im, au, p, r) => [im, au, p, r, "768p", null, null] },
  { id: "b", host: "https://alexnasa-ltx-2-turbo.hf.space", fn: "generate_video", data: (im, au, p, r, sec) => [im, null, p, null, "Image-to-Video", false, sec, true, ...(r === "16:9" ? [448, 768] : r === "1:1" ? [576, 576] : [768, 448]), "No LoRA", au] },
  { id: "c", host: "https://carlosmemorandum-ltx25-image-audio-to-video.hf.space", fn: "generate", data: (im, au, p, r) => [im, au, p, r, "768p", null, null] },
];
const wait = (ms, signal) => { const t = AbortSignal.timeout(ms); return signal ? AbortSignal.any([t, signal]) : t; };
// finished files may be fetched through our server, which is often faster; only these addresses are allowed
export const isFilmUrl = (u) => { try { const x = new URL(u); return STUDIOS.some((s) => s.host === x.origin) && x.pathname.startsWith("/gradio_api/file=/tmp/gradio/") && /\.mp4$/.test(x.pathname) && !x.pathname.includes(".."); } catch { return false; } };

async function one(s, { image, audio, prompt, ratio, sec, signal }) {
  const api = `${s.host}/gradio_api`, sig = wait(150000, signal), opt = { signal: sig, credentials: "omit", referrerPolicy: "no-referrer" };
  const up = async (b, name) => { const f = new FormData(); f.append("files", new File([b], name, { type: b.type })); const r = await fetch(`${api}/upload`, { method: "POST", body: f, ...opt }); if (!r.ok) throw new Error(`upload ${r.status}`); return { path: (await r.json())[0], meta: { _type: "gradio.FileData" } }; };
  const [im, au] = await Promise.all([up(image, "scene.jpg"), up(audio, "voice.wav")]);
  const r = await fetch(`${api}/call/${s.fn}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: s.data(im, au, prompt, ratio, Math.min(15, Math.max(2, Math.ceil(sec || 10)))) }), ...opt }); if (!r.ok) throw new Error(`start ${r.status}`);
  const st = await fetch(`${api}/call/${s.fn}/${(await r.json()).event_id}`, opt), rd = st.body.getReader(), td = new TextDecoder(); let buf = "";
  for (;;) { const { done, value } = await rd.read(); if (!done) buf += td.decode(value, { stream: true }); const m = /event: (complete|error)\ndata: (.*)\n/.exec(buf); if (m) { rd.cancel().catch(() => {}); if (m[1] === "error") throw new Error(m[2].slice(0, 400)); const o = JSON.parse(m[2])[0], url = (o?.video || o)?.url; if (!isFilmUrl(url)) throw new Error("no video"); return url; } if (done) throw new Error("no answer"); }
}
const get = async (url, signal) => { for (const u of [`/api/film?u=${encodeURIComponent(url)}`, url]) { try { const r = await fetch(u, { signal: wait(120000, signal), credentials: u[0] === "/" ? "same-origin" : "omit" }); if (!r.ok) continue; const b = await r.blob(); if (b.size > 20000) return new Blob([b], { type: "video/mp4" }); } catch { if (signal?.aborted) break; } } throw new Error("download"); };
// every studio in turn; null when none can film this scene now
export async function film(o) { for (const s of STUDIOS) { try { return await get(await one(s, o), o.signal); } catch (e) { if (o.signal?.aborted) throw new Error("Stopped."); const w = /Try again in (\d+):(\d+)/.exec(e.message || ""); if (w) quota.wait = +w[1] ? `${+w[1] + (+w[2] > 30 ? 1 : 0)} hour${+w[1] + (+w[2] > 30 ? 1 : 0) > 1 ? "s" : ""}` : `${+w[2] + 1} minutes`; console.info("film", s.id, String(e.message || e).slice(0, 120)); } } return null; }
