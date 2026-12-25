"use client";
import { useEffect, useRef, useState } from "react";
import { usePinProgress } from "@/components/fx/pin";
import { LOOKS, FIELDS, CLIP } from "@/lib/templates/fields";
import { loadFonts, pic, rnd } from "@/lib/templates/kit";
import { openDemo, makeState, paint } from "@/lib/templates/media";

// One talking clip goes through the whole Auto Edit pipeline as you scroll: raw, silences cut,
// captions on, then the same words dressed for eight fields. Drawn by the real template engine.
const STEPS = [["You just talk.", "Upload the raw clip. Pauses, umms and all."], ["The silences go.", "Gaps and filler words are cut. Your voice stays natural."], ["Every word appears.", "Captions in English, Urdu or Roman Urdu, timed to your voice."], ["Then it dresses for your field.", "News, business, real estate, classes, podcasts, reminders and more."]];
const PER = FIELDS.map(([f]) => LOOKS.find((l) => l.field === f)), RAW = { bpm: 100, draw: (S) => pic(S.g, S.m(0, S.t), 0, 0, S.W, S.H, { fy: 0.3 }) };
const stepAt = (p) => (p < 0.17 ? 0 : p < 0.36 ? 1 : p < 0.52 ? 2 : 3), fieldAt = (p) => Math.max(0, Math.min(7, Math.floor((p - 0.52) / 0.06)));

export default function AutoStory() {
  const box = useRef(null), cv = useRef(null), wv = useRef(null), prog = useRef(0), [step, setStep] = useState(0), [f, setF] = useState(0);
  usePinProgress(box, (p) => { prog.current = p; const s = stepAt(p); setStep(s); if (s === 3) setF(fieldAt(p)); });
  useEffect(() => {
    let raf = 0, vis = false, alive = true, clip = null, last = 0, sp = 0; const c = cv.current, g = c.getContext("2d", { alpha: false }), w = wv.current, wg = w.getContext("2d"), cache = {}; g.fillStyle = "#161614"; g.fillRect(0, 0, c.width, c.height);
    const script = LOOKS[0].script, words = script.map((q, i) => ({ ...q, k: q.k && i > 2 })), D = script.at(-1).e + 0.4;
    // bars: speech from the script, with the pauses the speaker really leaves between sentences
    const bars = []; let gap = 0; script.forEach((q, i) => { const n = Math.max(2, Math.round((q.e - q.s) * 14)); for (let k = 0; k < n; k++) bars.push({ v: 0.3 + 0.7 * rnd(i, k), on: true }); if (/[.,]$/.test(q.w) || i === 4 || i === 12) { const m = 9 + Math.round(5 * rnd(i, 9)); for (let k = 0; k < m; k++) bars.push({ v: 0.06, on: false }); gap += m; } });
    const S = (key, tpl) => (cache[key] ||= makeState({ tpl, g, W: c.width, H: c.height, media: [clip], texts: tpl.fields ? { ...Object.fromEntries(tpl.fields.map((x) => [x.k, x.def])), ...LOOKS[0].fields.reduce((a, x) => ({ ...a, [x.k]: x.def }), {}) } : {}, accent: tpl.accent || "#fff", bpm: tpl.bpm, words: key === "raw" ? [] : words, points: [{ text: "Opens on Friday", t: 1.2 }, { text: "Come early", t: 3.8 }], D: D + 9, tail: 9 }));
    const draw = (now) => {
      raf = vis ? requestAnimationFrame(draw) : 0; if (now - last < 36) return; last = now; sp += (prog.current - sp) * 0.18; const s = stepAt(sp), t = (now / 1000) % D;
      const shut = Math.min(1, Math.max(0, (sp - 0.17) / 0.12)), ease = shut * shut * (3 - 2 * shut), tot = bars.reduce((a, b) => a + (b.on ? 1 : 1 - ease), 0), u = w.width / tot; wg.clearRect(0, 0, w.width, w.height); let x = 0; for (const b of bars) { const bw = u * (b.on ? 1 : 1 - ease); if (bw > 0.4) { const h = Math.max(5, b.v * w.height * 0.94); wg.fillStyle = b.on ? (s >= 1 ? "#d4ff3a" : "#f4f2ea") : "#ff5a4a"; wg.fillRect(x, (w.height - h) / 2, Math.max(1, bw * 0.55), h); } x += bw; } wg.fillStyle = "#fff"; wg.fillRect((t / D) * w.width, 0, 3, w.height);
      if (!clip) return; if (s < 2) paint(S("raw", RAW), t); else if (s === 2) paint(S("cap", { ...PER[0], draw: capOnly }), t); else { const k = fieldAt(sp); paint(S(`f${k}`, PER[k]), 2.3 + (t % (D - 2.3))); }
    };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { if (!clip) Promise.all([loadFonts(), openDemo(CLIP.man)]).then(([, m]) => { if (!alive) return; clip = m; if (vis) m.el.play?.().catch(() => {}); }).catch(() => {}); else clip.el.play?.().catch(() => {}); if (!raf) raf = requestAnimationFrame(draw); } else clip?.el.pause?.(); }, { rootMargin: "150px" }); io.observe(box.current);
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); clip?.el.pause?.(); };
  }, []);
  return (
    <section className="as" id="auto" ref={box} data-testid="auto-story">
      <div className="as-pin">
        <div className="as-copy"><ol>{STEPS.map(([h, p], i) => <li key={h} className={i === step ? "on" : i < step ? "past" : ""}><h2>{h}</h2><p>{p}</p></li>)}</ol><a href="/editor" className="ed-go" data-testid="as-go">Edit my video<span aria-hidden="true">→</span></a></div>
        <div className="as-stage" aria-hidden="true"><canvas ref={cv} width="432" height="768" className="as-screen" /><b className={step === 3 ? "on" : ""}>{FIELDS[f][1]}</b></div>
        <canvas ref={wv} width="1600" height="120" className="as-wave" aria-hidden="true" />
      </div>
    </section>
  );
}
function capOnly(S) { RAW.draw(S); const { g, W, H, t } = S, on = S.words.filter((w) => t >= w.s - 0.05), n = Math.floor((on.length - 1) / 3) * 3, ws = S.words.slice(Math.max(0, n), Math.max(0, n) + 3).filter((w) => t >= w.s - 0.05); if (!ws.length) return; const line = ws.map((w) => w.w).join(" "); g.font = `${W * 0.075}px "LT Sans"`; if ("letterSpacing" in g) g.letterSpacing = "-1px"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = W * 0.016; g.strokeStyle = "rgba(0,0,0,.75)"; g.strokeText(line, W / 2, H * 0.8); g.fillStyle = "#fff"; g.fillText(line, W / 2, H * 0.8); }
