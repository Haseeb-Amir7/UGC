"use client";
import { useEffect, useRef, useState } from "react";
import LiveTemplate from "@/components/LiveTemplate";
import { TEMPLATES } from "@/lib/templates/list";
import { usePinProgress } from "@/components/fx/pin";

// Twelve templates on the inside of a curved wall, all playing live. Scroll walks along it.
// Drop a photo and the whole wall re-edits itself with the visitor's product.
const N = TEMPLATES.length, STEP = 17.5;
const turn = (d) => ((((d + N / 2) % N) + N) % N) - N / 2; // the wall is a loop, so it never has an empty side
export default function TemplateWall() {
  const box = useRef(null), wall = useRef(null), prog = useRef(0), pos = useRef(0), pick = useRef(null);
  const [at, setAt] = useState(0), [mine, setMine] = useState(null), [files, setFiles] = useState([]), [err, setErr] = useState("");
  usePinProgress(box, (p) => { prog.current = p; });
  useEffect(() => {
    const el = wall.current; let raf = 0, vis = false, shown = -1, mx = 0, ex = 0; const cards = [...el.children];
    const loop = () => { raf = 0; if (!vis) return; const raw = prog.current * (N - 1), f0 = Math.floor(raw), fr = raw - f0, goal = f0 + (fr < 0.5 ? 4 * fr ** 3 : 1 - (2 - 2 * fr) ** 3 / 2); /* each card holds the centre for a moment */ pos.current += (goal - pos.current) * 0.09; ex += (mx - ex) * 0.05; const w = cards[0].offsetWidth, R = Math.max(w * 3.55, 620);
      cards.forEach((c, i) => { const a = turn(i - pos.current) * STEP + ex * 3, r = (a * Math.PI) / 180, off = Math.abs(a); if (off > 64) { c.style.visibility = "hidden"; return; } const near = Math.max(0, 1 - off / STEP); c.style.visibility = "visible"; c.style.transform = `translate3d(${(R * Math.sin(r)).toFixed(1)}px,0,${(R * (1 - Math.cos(r)) * 0.8 + near * 46).toFixed(1)}px) rotateY(${(-a).toFixed(2)}deg)`; c.style.setProperty("--n", near.toFixed(3)); });
      const k = Math.round(pos.current); if (k !== shown) { shown = k; setAt(Math.min(N - 1, Math.max(0, k))); } raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "100px" }); io.observe(box.current);
    const mv = (e) => { mx = 0.5 - e.clientX / innerWidth; }; window.addEventListener("pointermove", mv, { passive: true });
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("pointermove", mv); };
  }, []);
  async function take(list) { const fs = [...(list || [])].slice(0, 12); if (!fs.length) return; setErr(""); const { openFile } = await import("@/lib/templates/media"); const ok = [], keep = []; for (const f of fs) { try { ok.push(await openFile(f)); keep.push(f); } catch (e) { setErr(e.message); } } if (ok.length) { setMine(ok); setFiles(keep); } }
  const jump = (i) => { const b = box.current, y = b.getBoundingClientRect().top + scrollY + ((b.offsetHeight - innerHeight) * i) / (N - 1); window.__lenis ? window.__lenis.scrollTo(y) : window.scrollTo({ top: y }); };
  async function use(e, id) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); if (files.length) { const st = await import("@/lib/engine/store"); await st.setHandoff({ files }, "template").catch(() => {}); } location.href = `/templates?t=${id}`; }
  const T = TEMPLATES[at];
  return (
    <section className="tw" id="templates" ref={box} data-testid="template-wall">
      <div className="tw-pin" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files); }}>
        <h2>Twelve edits. <i>{mine ? "All with your footage." : "Waiting for your footage."}</i></h2>
        <div className="tw-view"><div className="tw-wall" ref={wall}>
          {TEMPLATES.map((t, i) => <a key={t.id} href={`/templates?t=${t.id}`} className="tw-card" onClick={(e) => { if (Math.abs(turn(i - pos.current)) > 0.6) { e.preventDefault(); jump(i); } else use(e, t.id); }} onFocus={() => Math.abs(turn(i - pos.current)) > 0.6 && jump(i)} aria-label={`${t.name}. ${t.desc}`}><LiveTemplate tpl={t} media={mine} enabled={() => Math.abs(turn(i - pos.current)) < 2.6} w={i % 2 ? 324 : 360} /></a>)}
        </div></div>
        <div className="tw-foot">
          <div className="tw-now" aria-live="polite"><b key={T.id}>{T.name}</b><p>{T.desc}</p></div>
          <div className="tw-cta"><button type="button" className="tw-try" onClick={() => pick.current.click()} data-testid="tw-try">{mine ? "Change footage" : "Try it with my photo"}</button><a href={`/templates?t=${T.id}`} className="ed-go" onClick={(e) => use(e, T.id)} data-testid="tw-use">Use {T.name}<span aria-hidden="true">→</span></a><input ref={pick} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" data-testid="tw-files" onChange={(e) => { take(e.target.files); e.target.value = ""; }} /></div>
          {err && <p className="cu-err" role="alert">{err}</p>}
        </div>
      </div>
    </section>
  );
}
