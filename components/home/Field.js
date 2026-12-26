"use client";
import { useEffect, useRef } from "react";
import { createStage, cover, clamp, mix, ease, rnd } from "@/components/fx/quads";
import { onFrame } from "@/lib/ui/clock";
import { SHOTS, sheet } from "./footage";

// Real frames in space. One unit is one pixel at depth zero, so a frame that flies out of the
// field lands exactly on its place in the timeline, which is ordinary page content.
export default function Field({ prog, slots, seen }) { // slots() -> [{ x, y, w, h, shot }] in the pinned screen
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, el = cv.parentElement, S = createStage(cv); if (!S) { el.dataset.fallback = "1"; return; } let tex = null, F = [], C = [0, 0, 0], land = 0; const small = S.small, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function build() {
      const w = el.clientWidth, h = el.clientHeight; S.size(w, h); const L = slots() || [], extra = small ? 34 : 74, N = L.length + extra, G = Math.PI * (3 - Math.sqrt(5)), rad = Math.max(520, w * 0.52), ord = Array.from({ length: N }, (_, i) => i).sort((p, q) => rnd(p + 500) - rnd(q + 500)); C = [small ? 0 : w * 0.2, small ? -h * 0.1 : h * 0.02, -w * 0.4]; land = L.length;
      F = Array.from({ length: N }, (_, i) => { const j = ord[i], th = j * G, r = rad * (0.3 + 0.95 * Math.sqrt(j / N)), y = (rnd(i) - 0.5) * h * 0.42 * (1.25 - r / rad / 1.6) + Math.sin(th) * r * 0.2, big = (small ? 44 : 60) + rnd(i + 50) * (small ? 34 : 62), s = L[i]; return { a: [Math.cos(th) * r, y, Math.sin(th) * r * 0.78], b: s ? [s.x + s.w / 2 - w / 2, h / 2 - s.y - s.h / 2] : null, w: big, h: big * 1.62, lw: s?.w, lh: s?.h, yaw: (rnd(i + 9) - 0.5) * 1.1, pit: (rnd(i + 77) - 0.5) * 0.36, cell: s ? SHOTS.findIndex((q) => q.id === s.shot) : i % 16, sd: s ? (i / L.length) * 0.75 + rnd(i) * 0.25 : rnd(i + 3) }; });
    }
    build(); sheet().then((m) => { if (m && !S.gl.isContextLost()) { tex = S.texture(m); S.canvas.dataset.ready = "1"; } });
    let again = 0; const ro = new ResizeObserver(() => { clearTimeout(again); again = setTimeout(build, 60); }); ro.observe(el); const re = () => { if (land !== (slots() || []).length) build(); };
    let spin = 0, v = 0.0011, mx = 0, my = 0, ex = 0, ey = 0, sp = prog.current, drag = null; const host = el;
    const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (drag != null) { v += (e.clientX - drag) * 0.00006; drag = e.clientX; } }, dn = (e) => { if (e.pointerType === "mouse" && !e.target.closest("a,button,input,.w1")) drag = e.clientX; }, up = () => { drag = null; }; addEventListener("pointermove", mv, { passive: true }); host.addEventListener("pointerdown", dn); addEventListener("pointerup", up);
    let shown = true; const off = onFrame((t, dt) => {
      if (!seen.current) { if (shown) { S.clear(); shown = false; } return; } const f = dt / 16.7; sp += (prog.current - sp) * (reduce ? 1 : 1 - 0.84 ** f); v += (0.0011 - v) * 0.03 * f; spin += reduce ? 0 : v * f; ex += (mx - ex) * 0.05 * f; ey += (my - ey) * 0.05 * f; if (sp > 0.997) { if (shown) { S.clear(); shown = false; } return; } if (!tex) return; if (!land) re(); shown = true; S.pace(dt);
      const P = Math.min(1, sp), q = 1 - Math.min(1, sp * 1.6), cs = Math.cos(spin), sn = Math.sin(spin), near = S.d, T = reduce ? 0 : t; S.begin();
      for (const o of F) { const k = ease(clamp((P - 0.06 - o.sd * 0.44) / 0.44)), ax = cs * o.a[0] + sn * o.a[2] + C[0], ay = o.a[1] + Math.sin(T * 0.5 + o.sd * 40) * 9 + C[1], az = -sn * o.a[0] + cs * o.a[2] + C[2]; let x, y, z, w = o.w, h = o.h, al; const yaw = (o.yaw + spin * 0.6 + Math.sin(T * 0.3 + o.sd * 20) * 0.12) * (1 - k), pit = o.pit * (1 - k);
        if (o.b) { const u = Math.sin(k * Math.PI); x = mix(ax, o.b[0], k); y = mix(ay, o.b[1], k) - 60 * u; z = mix(az, 0, k) + 260 * u; w = mix(o.w, o.lw, k); h = mix(o.h, o.lh, k); al = 1 - clamp((P - 0.95) / 0.05); } else { const l = Math.hypot(ax, ay, 1); x = ax + (ax / l) * 900 * k * k; y = ay + (ay / l) * 700 * k * k; z = az + near * 1.15 * k; al = 1 - ease(clamp((k - 0.55) / 0.4)); if (z > near * 0.94) continue; }
        const uv = cover(o.cell, 4, 4, w / h); S.add(x, y, z, yaw, pit, 0, w, h, 7, ...uv, 1, al, 0); }
      S.clear(); S.draw(S.view({ rx: ey * 0.1 * q, ry: ex * 0.16 * q }), { A: tex, fog: [near * 0.95, near + Math.max(900, el.clientWidth * 1.01)], shade: 1 - ease(clamp(P / 0.22)) });
    });
    return () => { off(); ro.disconnect(); clearTimeout(again); removeEventListener("pointermove", mv); host.removeEventListener("pointerdown", dn); removeEventListener("pointerup", up); S.free(); };
  }, [prog, slots, seen]);
  return <canvas className="s1-gl" ref={ref} aria-hidden="true" />;
}
