"use client";
import { useEffect, useRef, useState } from "react";
import { mountGL, loadImage } from "@/components/fx/gl";
import { px, U } from "./media";

// One real product photo, taken apart in space. The product and its own shadow are lifted off the
// yellow backdrop in the browser, so the set, the words and the position can all be changed.
const SETS = [["#f2b807", "Yellow"], ["#e4573d", "Red"], ["#2f6bff", "Blue"], ["#d9d6cc", "Stone"], ["#7fa58a", "Sage"], ["#e9a3bd", "Pink"]];
const ROWS = [["product", "Headphones"], ["words", "Words"], ["shadow", "Shadow"], ["set", "Backdrop"]], ASPECT = 4 / 5;
const QUAD = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";
const KEY = `uniform sampler2D uTex; varying vec2 vUv; uniform float uA; float key(vec3 c){ float mx=max(max(c.r,c.g),c.b), mn=min(min(c.r,c.g),c.b), s=(mx-mn)/max(mx,.04); return 1.-smoothstep(.42,.72,s)*smoothstep(.16,.34,mx); }`;
export default function Layers() {
  const box = useRef(null), gl = useRef(null), st = useRef({ open: 0, set: SETS[0][0], show: { product: 1, words: 1, shadow: 1, set: 1 }, hot: null, words: "LOUD", x: 0, y: 0, dirty: true }), [set, setSet] = useState(SETS[0][0]), [show, setShow] = useState(st.current.show), [words, setWords] = useState("LOUD"), [apart, setApart] = useState(null);
  st.current.set = set; st.current.show = show; st.current.manual = apart; useEffect(() => { st.current.words = words; st.current.dirty = true; }, [words]);
  useEffect(() => {
    const el = gl.current, S = st.current; let G, alive = true, off = () => {};
    mountGL(el, { fov: 26 }).then(async (g) => {
      if (!g) return; if (!alive) { g.destroy(); return; } G = g; const { THREE, scene, cam } = g; await document.fonts?.load('800 100px "Host Grotesk"').catch(() => {}); const img = await loadImage(`${px(U.phonesYellow, g.small ? 900 : 1300)}&h=${g.small ? 1125 : 1625}`); if (!alive || !img) return;
      const tex = new THREE.Texture(img); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; const wc = document.createElement("canvas"); wc.width = 1024; wc.height = 1280; const wg = wc.getContext("2d"), wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.NoColorSpace; wt.anisotropy = 8;
      const type = () => { S.dirty = false; wg.clearRect(0, 0, 1024, 1280); const t = (S.words.trim() || " ").toUpperCase(); let f = 640; wg.font = `800 ${f}px "Host Grotesk"`; if ("letterSpacing" in wg) wg.letterSpacing = "-14px"; f = Math.min(620, (f * 960) / wg.measureText(t).width); wg.font = `800 ${f}px "Host Grotesk"`; wg.fillStyle = "#fff"; wg.textAlign = "center"; wg.textBaseline = "middle"; wg.fillText(t, 505, 560); wt.needsUpdate = true; }; type();
      const mk = (frag, u) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTex: { value: tex }, uA: { value: 1 }, ...u } }), R = "vec2 q=abs(vUv-.5)*vec2(.8,1.)-(vec2(.4,.5)-.035); float rd=1.-smoothstep(.034,.0365,length(max(q,0.))+min(max(q.x,q.y),0.));";
      const M = { set: mk(`${KEY} uniform vec3 uC; void main(){ ${R} vec2 p=vUv-vec2(.5,.62); gl_FragColor=vec4(uC*(1.04-.42*dot(p,p)),rd*uA); }`, { uC: { value: new THREE.Color(S.set) } }),
        shadow: mk(`${KEY} uniform vec2 uO; void main(){ ${R} vec2 u=vUv-uO; vec3 c=texture2D(uTex,u,1.5).rgb; float sh=clamp(1.-c.r/.93,0.,1.)*(1.-key(texture2D(uTex,u).rgb)*.0), in1=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); sh=max(sh,key(c)*.72); gl_FragColor=vec4(vec3(.05,.03,.02),sh*.8*in1*rd*uA); }`, { uO: { value: new THREE.Vector2() } }),
        words: mk(`${KEY} void main(){ vec4 c=texture2D(uTex,vUv); gl_FragColor=vec4(vec3(.985,.98,.965),c.a*uA); }`, { uTex: { value: wt } }),
        product: mk(`${KEY} void main(){ vec3 c=texture2D(uTex,vUv).rgb; float a=key(c); vec3 d=c; float l=dot(c,vec3(.3,.59,.11)); d=mix(vec3(l),c,.35); gl_FragColor=vec4(d,a*uA); }`) };
      const grp = new THREE.Group(); scene.add(grp); const pl = new THREE.PlaneGeometry(ASPECT, 1), edge = new THREE.EdgesGeometry(pl), O = {}; ["set", "shadow", "words", "product"].forEach((k, i) => { const m = new THREE.Mesh(pl, M[k]); m.renderOrder = i * 2; const l = new THREE.LineSegments(edge, new THREE.LineBasicMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0 })); l.renderOrder = i * 2 + 1; const h = new THREE.Group(); h.add(m, l); grp.add(h); O[k] = { h, m, l, i, a: 1, z: 0 }; g.track(l.material, M[k]); }); g.track(pl, edge, tex, wt);
      let open = 1, mx = 0, my = 0, ex = 0, ey = 0, drag = null, turn = 0, tv = 0; const C = new THREE.Color(), ray = new THREE.Raycaster(), P = new THREE.Vector2();
      g.onResize = (w, h) => { cam.position.z = Math.max(1.2, 1.12 * ASPECT / (w / h)) / (2 * Math.tan((13 * Math.PI) / 180)); }; g.onResize(g.size.w, g.size.h);
      const mv = (e) => { const r = el.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; if (!drag) return; const dx = (e.clientX - drag.x) / r.height, dy = (e.clientY - drag.y) / r.height; if (drag.kind === "product") { S.x = Math.max(-0.3, Math.min(0.3, drag.a + dx * 1.45)); S.y = Math.max(-0.3, Math.min(0.3, drag.b - dy * 1.45)); } else { turn = drag.a + dx * 2.4; } }, dn = (e) => { const r = el.getBoundingClientRect(); P.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(P, cam); const hit = ray.intersectObject(O.product.m)[0], on = hit && S.show.product && Math.hypot(hit.uv.x - 0.5, hit.uv.y - 0.5) < 0.34; drag = { x: e.clientX, y: e.clientY, kind: on ? "product" : "turn", a: on ? S.x : turn, b: S.y }; el.setPointerCapture(e.pointerId); if (e.pointerType === "touch" && !on) drag = null; }, up = () => { drag = null; };
      el.addEventListener("pointerdown", dn); addEventListener("pointermove", mv, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up); off = () => { el.removeEventListener("pointerdown", dn); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
      g.onFrame(() => { if (S.dirty) type(); const r = el.getBoundingClientRect(), far = Math.min(1, Math.max(0, (r.top + r.height * 0.5 - innerHeight * 0.52) / (innerHeight * 0.55))), goal = S.manual ?? far; open += (goal - open) * 0.09; ex += (mx - ex) * 0.06; ey += (my - ey) * 0.06; if (!drag) turn *= 0.95; grp.rotation.set(-0.1 * open + ey * 0.16, -0.78 * open + ex * 0.3 + turn, 0.05 * open); grp.scale.setScalar(1 - open * 0.2); M.set.uniforms.uC.value.lerp(C.set(S.set).convertLinearToSRGB(), 0.12); M.shadow.uniforms.uO.value.set(S.x / ASPECT, S.y);
        for (const k in O) { const o = O[k], hot = S.hot === k; o.a += ((S.show[k] ? 1 : 0) - o.a) * 0.14; o.z += ((hot ? 0.09 : 0) - o.z) * 0.12; o.h.position.z = (o.i - 1.5) * (0.012 + open * 0.34) + o.z; M[k].uniforms.uA.value = o.a; o.m.visible = o.a > 0.01; o.l.material.opacity = Math.max(0, open - 0.06) * 0.4 * o.a + (hot ? 0.5 : 0); } O.product.h.position.x = S.x; O.product.h.position.y = S.y; });
      el.dataset.on = "1";
    });
    return () => { alive = false; off(); G?.destroy(); };
  }, []);
  const hot = (k) => ({ onPointerEnter: (e) => { if (e.pointerType === "mouse") st.current.hot = k; }, onPointerLeave: () => { st.current.hot = null; } });
  return (
    <section className="ly" ref={box} data-testid="layers"><div className="hw ly-g">
      <div className="ly-l"><h2>One photo. Any set.</h2>
        <ul className="ly-rows">{ROWS.map(([k, n]) => <li key={k} {...hot(k)} className={show[k] ? "" : "off"}><button type="button" aria-pressed={!!show[k]} aria-label={`${show[k] ? "Hide" : "Show"} ${n}`} onClick={() => setShow((s) => ({ ...s, [k]: s[k] ? 0 : 1 }))}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{show[k] ? <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></> : <path d="M3 10c2 3 5.5 5 9 5s7-2 9-5 M7 14l-1.6 2.6 M12 15v3 M17 14l1.6 2.6" />}</svg></button>
          <span>{n}</span>{k === "words" && <input value={words} maxLength={9} onFocus={(e) => e.target.select()} onChange={(e) => setWords(e.target.value)} aria-label="Words behind the product" data-testid="layers-words" />}{k === "set" && <span className="ly-sw">{SETS.map(([c, l]) => <button type="button" key={c} aria-label={l} aria-pressed={set === c} style={{ background: c }} onClick={() => setSet(c)} />)}</span>}</li>)}</ul>
        <div className="ly-b"><a href="/studio" className="btn-key">Shoot my product</a><button type="button" className="btn-line" onClick={() => setApart((a) => (a === 1 ? 0 : 1))} data-testid="layers-apart">{apart === 1 ? "Put together" : "Take apart"}</button></div></div>
      <div className="ly-gl" ref={gl} role="img" aria-label="Headphones on a coloured set. Drag them to move them." />
    </div></section>
  );
}
