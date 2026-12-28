"use client";
import { useEffect, useRef, useState } from "react";
import { useLibrary, Card, Skeletons } from "@/components/app/library";
import LiveTemplate from "@/components/LiveTemplate";
import { Ico } from "@/components/SiteNav";
import { TEMPLATES } from "@/lib/templates/list";

// One box to start from. It looks at what was dropped in and suggests the tool; the person can always change it.
const TO = {
  reel: { name: "Reel", go: "Edit my reel", href: "/editor", key: "editor", many: true, takes: /^(video|image)\//, say: "Say how to edit it. For example: 15 seconds, cut to the beat, Punjabi song", need: "Add your clips" },
  shoot: { name: "Photoshoot", go: "Shoot my product", href: "/studio?from=home", key: "start", takes: /^image\//, say: "Describe the photo you want, or leave it empty and get a full shoot", need: "Add a product photo" },
  ad: { name: "Video ad", go: "Make my ad", href: "/video?from=home", key: "ad", takes: /^image\//, say: "What is the product, and who is it for?", need: "Add a product photo" },
  captions: { name: "Captions", go: "Add captions", href: "/auto", key: "captions", takes: /^video\//, say: "", need: "Add a talking video" },
  clean: { name: "Remove a mark", go: "Clean my file", href: "/cleanup", key: "cleanup", takes: /^(video|image)\//, say: "", need: "Add a photo or video of yours" },
};
const guess = (files, text) => (files.some((f) => f.type.startsWith("video/")) ? (/caption|subtitle/i.test(text) ? "captions" : /watermark|remove|logo/i.test(text) ? "clean" : "reel") : files.length > 1 ? "reel" : /video ad|advert|\bad\b/i.test(text) ? "ad" : files.length === 1 || /photo|shoot|model|studio/i.test(text) ? "shoot" : "reel");
const LOOKS = ["first-drop", "hard-cut", "cover-story", "word-pop", "polaroids", "triptych"].map((id) => TEMPLATES.find((t) => t.id === id)).filter(Boolean);

export default function Dashboard() {
  const lib = useLibrary(), [files, setFiles] = useState([]), [text, setText] = useState(""), [own, setOwn] = useState(null), [over, setOver] = useState(false), [going, setGoing] = useState(false), pick = useRef(null), id = own || guess(files, text), T = TO[id], fit = files.filter((f) => T.takes.test(f.type)), name = lib.me.user?.name?.split(" ")[0];
  const [pics, setPics] = useState([]); useEffect(() => { const u = files.map((f) => ({ u: URL.createObjectURL(f), v: f.type.startsWith("video/") })); setPics(u); return () => u.forEach((x) => URL.revokeObjectURL(x.u)); }, [files]);
  const add = (l) => { const ok = [...(l || [])].filter((f) => /^(video|image)\//.test(f.type)); if (ok.length) setFiles((x) => [...x, ...ok].slice(0, 30)); };
  async function go() {
    if (!fit.length && !(id === "reel" && text.trim())) { pick.current.click(); return; } setGoing(true);
    const st = await import("@/lib/engine/store"); await st.setHandoff(T.key === "start" ? { product: fit[0], prompt: text.trim() } : { files: T.many ? fit : fit.slice(0, 1), text: text.trim() }, T.key).catch(() => {}); location.href = T.href;
  }
  const L = lib.list, wrong = files.length > 0 && !fit.length;
  return (
    <main className="pg hm" data-testid="dashboard">
      <header className="pg-head"><h1>{name ? `What are we making, ${name}?` : "What are we making?"}</h1></header>
      <section className={`mb ${over ? "over" : ""}`} aria-label="Start something" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
        <div className="mb-to" role="radiogroup" aria-label="What to make">{Object.entries(TO).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={id === k} onClick={() => setOwn(k)} data-testid={`mk-${k}`}><Ico n={k} s={19} />{t.name}</button>)}</div>
        <div className="mb-in">
          <button type="button" className="mb-add" onClick={() => pick.current.click()} data-testid="mk-add">{pics.length ? <><span className="mb-pics">{pics.slice(0, 3).map((p) => (p.v ? <video key={p.u} src={`${p.u}#t=0.6`} muted playsInline preload="metadata" /> : <img key={p.u} src={p.u} alt="" />))}</span><em>{files.length} {files.length === 1 ? "file" : "files"}, add more</em></> : <><i><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></i><b>{T.need}</b><em>Drop here, or browse</em></>}</button>
          {T.say ? <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") go(); }} placeholder={T.say} aria-label="Describe what you want" maxLength={600} data-testid="mk-text" /> : <p className="mb-say">{id === "captions" ? "Every word is heard and set in the style you pick next." : "You choose the area on the next screen. Only use files that are yours."}</p>}
        </div>
        <div className="mb-end">{wrong ? <span role="alert">{T.name} needs {T.takes.test("video/x") && !T.takes.test("image/x") ? "a video" : "a photo"}. Yours will not fit here.</span> : files.length > 0 ? <button type="button" className="mb-x" onClick={() => { setFiles([]); setOwn(null); }}>Clear</button> : <span />}<button type="button" className="btn-go" onClick={go} disabled={going || wrong} data-testid="mk-go">{going ? "Opening" : T.go}</button></div>
        <input ref={pick} type="file" hidden multiple accept="video/*,image/jpeg,image/png,image/webp" onChange={(e) => { add(e.target.files); e.target.value = ""; }} data-testid="mk-files" />
      </section>
      {lib.err && <p className="pg-err" role="alert">{lib.err}</p>}
      {(L === null || L.length > 0) && <section className="hm-sec"><div className="hm-t"><h2>Recent</h2><a href="/projects">All projects</a></div>{L === null ? <Skeletons /> : <div className="lb-grid">{L.slice(0, 5).map((x) => <Card key={x.id} x={x} lib={lib} />)}</div>}</section>}
      <section className="hm-sec"><div className="hm-t"><h2>Start from a template</h2><a href="/templates">All templates</a></div><div className="hm-tp">{LOOKS.map((t) => <a key={t.id} href={`/templates?t=${t.id}`} data-testid={`hm-${t.id}`}><LiveTemplate tpl={t} w={300} /><b>{t.name}</b></a>)}</div></section>
      {lib.me.user === null && lib.me.accounts && <p className="pg-note"><span>Your work is only in this browser. A free account keeps it and opens it on your phone too.</span><a href="/signup?next=/dashboard" className="btn-line sm">Create account</a></p>}
    </main>
  );
}
