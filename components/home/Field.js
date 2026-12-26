"use client";
import { useEffect, useRef } from "react";
import { mountGL, loadImage } from "@/components/fx/gl";
import { px, U } from "./media";
import { SHOTS, footage } from "./reel";

// Real frames in space. One unit is one pixel at depth zero, so a frame that flies out of the
// field can land exactly on its place in the timeline, which is ordinary page content.
const PHOTOS = [U.budsCase, U.serum, U.shoeBeige, U.perfOrange, U.phonesYellow, U.sunGold, U.camera, U.phonesClay, U.shoeColor, U.perfHand];
const VERT = `attribute vec3 aA, aB; attribute vec4 aS; attribute vec2 aR; attribute vec3 aK; uniform float uP, uT, uSpin, uNear; uniform vec3 uC; varying vec2 vUv, vWh; varying float vCell, vA, vD;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){ float land=aK.y, sd=aK.z, k=clamp((uP-.06-sd*.44)/.44,0.,1.); k=k*k*(3.-2.*k);
 vec3 a=ry(uSpin)*aA; a.y+=sin(uT*.5+sd*40.)*9.; a+=uC; vec3 b=land>.5?aB:a+normalize(vec3(a.xy,1.))*vec3(900.,700.,0.)*k+vec3(0.,0.,uNear*1.15);
 vec3 p=mix(a,b,k); if(land>.5) p+=vec3(0.,-60.*sin(k*3.1416),260.*sin(k*3.1416));
 float yaw=mix(aR.x+uSpin*.6+sin(uT*.3+sd*20.)*.12,0.,k), pit=mix(aR.y,0.,k); vec2 wh=mix(aS.xy,aS.zw,land>.5?k:0.);
 vec4 mv=modelViewMatrix*vec4(p+ry(yaw)*(rx(pit)*vec3(position.xy*wh,0.)),1.); gl_Position=projectionMatrix*mv; vUv=uv; vWh=wh; vCell=aK.x; vD=-mv.z; vA=land>.5?1.-smoothstep(.95,1.,uP):1.-smoothstep(.55,.95,k); }`;
const FRAG = `uniform sampler2D uAt; uniform float uFar, uCam, uP; uniform vec2 uRes; uniform float uDpr; float dpr(){ return uDpr; } varying vec2 vUv, vWh; varying float vCell, vA, vD;
void main(){ vec2 q=abs(vUv-.5)*vWh-(vWh*.5-7.); if(length(max(q,0.))>7.) discard; float ar=vWh.x/vWh.y, ia=.5625; vec2 s=ar>ia?vec2(1.,ia/ar):vec2(ar/ia,1.); vec2 uv=(vUv-.5)*s+.5; float n=floor(vCell+.5), c=mod(n,4.), r=floor(n/4.);
 vec3 col=texture2D(uAt,(vec2(c,3.-r)+clamp(uv,.006,.994))/4.).rgb; col*=1.-.86*smoothstep(uCam*.95,uCam+uFar,vD); vec2 s2=gl_FragCoord.xy/uRes; float open=1.-smoothstep(.0,.22,uP), dim=(1.-smoothstep(.36,.66,s2.x))*smoothstep(.34,.5,s2.y); if(uRes.y>uRes.x) dim=smoothstep(.56,.66,s2.y); dim=max(dim,smoothstep(1.-90.*dpr()/uRes.y,1.-40.*dpr()/uRes.y,s2.y)); col*=1.-.93*dim*open; gl_FragColor=vec4(col,vA); }`;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export default function Field({ prog, slots }) { // slots() -> [{ x, y, w, h, shot }] in the pinned screen
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; let gl, alive = true, off = () => {};
    mountGL(el, { fov: 30, dprMax: 1.5 }).then((g) => {
      if (!g) return; if (!alive) { g.destroy(); return; } gl = g; const { THREE, scene, cam, small } = g; cam.far = 9000; cam.near = 5;
      const at = document.createElement("canvas"), CW = small ? 180 : 288, CH = small ? 320 : 512; at.width = CW * 4; at.height = CH * 4; const ag = at.getContext("2d"); ag.fillStyle = "#1a1a19"; ag.fillRect(0, 0, at.width, at.height); const tex = new THREE.CanvasTexture(at); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
      const put = (i, img, w, h) => { const k = Math.max(CW / w, CH / h), sw = CW / k, sh = CH / k; ag.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, (i % 4) * CW, Math.floor(i / 4) * CH, CW, CH); tex.needsUpdate = true; };
      PHOTOS.forEach((id, i) => loadImage(`${px(id, small ? 240 : 420)}&h=${small ? 420 : 740}`).then((m) => { if (m && alive) put(6 + i, m, m.naturalWidth, m.naturalHeight); }));
      footage().then((M) => { if (alive) SHOTS.forEach((s, i) => { const m = M.get(s.id); if (m) put(i, m.still, m.still.width, m.still.height); }); });
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: true, uniforms: { uP: { value: 0 }, uT: { value: 0 }, uSpin: { value: 0 }, uNear: { value: 1000 }, uCam: { value: 1000 }, uFar: { value: 1500 }, uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: g.renderer.getPixelRatio() }, uC: { value: new THREE.Vector3() }, uAt: { value: tex } } });
      let mesh = null; const plane = new THREE.PlaneGeometry(1, 1);
      function build(w, h) {
        const L = slots() || []; if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); } const extra = small ? 34 : 74, N = L.length + extra, ord = Array.from({ length: N }, (_, i) => i).sort((p, q) => rnd(p + 500) - rnd(q + 500)), A = new Float32Array(N * 3), B = new Float32Array(N * 3), S = new Float32Array(N * 4), R = new Float32Array(N * 2), K = new Float32Array(N * 3), G = Math.PI * (3 - Math.sqrt(5)), rad = Math.max(520, w * 0.52);
        for (let i = 0; i < N; i++) { const j = ord[i], th = j * G, r = rad * (0.3 + 0.95 * Math.sqrt(j / N)), y = (rnd(i) - 0.5) * h * 0.42 * (1.25 - r / rad / 1.6) + Math.sin(th) * r * 0.2, big = (small ? 44 : 60) + rnd(i + 50) * (small ? 34 : 62);
          A.set([Math.cos(th) * r, y, Math.sin(th) * r * 0.78], i * 3); R.set([(rnd(i + 9) - 0.5) * 1.1, (rnd(i + 77) - 0.5) * 0.36], i * 2); const s = L[i]; S.set([big, big * 1.62, s ? s.w : big, s ? s.h : big], i * 4); if (s) B.set([s.x + s.w / 2 - w / 2, h / 2 - s.y - s.h / 2, 0], i * 3); K.set([s ? SHOTS.findIndex((q) => q.id === s.shot) : i % 16, s ? 1 : 0, s ? (i / L.length) * 0.75 + rnd(i) * 0.25 : rnd(i + 3)], i * 3); }
        const geo = new THREE.InstancedBufferGeometry(); geo.index = plane.index; geo.setAttribute("position", plane.attributes.position); geo.setAttribute("uv", plane.attributes.uv); for (const [n, a, z] of [["aA", A, 3], ["aB", B, 3], ["aS", S, 4], ["aR", R, 2], ["aK", K, 3]]) geo.setAttribute(n, new THREE.InstancedBufferAttribute(a, z)); geo.instanceCount = N; mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
      }
      const lay = (w, h) => { const d = h / 2 / Math.tan((15 * Math.PI) / 180); cam.position.z = d; cam.far = d + 6000; cam.updateProjectionMatrix(); const u = mat.uniforms; u.uCam.value = d; u.uNear.value = d; u.uFar.value = w * 0.9; u.uC.value.set(small ? 0 : w * 0.2, small ? -h * 0.1 : h * 0.02, -w * 0.4); g.renderer.getDrawingBufferSize(u.uRes.value); build(w, h); };
      g.onResize = lay; lay(el.clientWidth, el.clientHeight); g.track(mat, tex, plane, { dispose: () => mesh?.geometry.dispose() });
      let spin = 0, v = 0.0011, mx = 0, my = 0, ex = 0, ey = 0, sp = 0, drag = null; const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, host = el.parentElement;
      const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (drag != null) { v += (e.clientX - drag) * 0.00006; drag = e.clientX; } }, dn = (e) => { if (e.pointerType === "mouse" && !e.target.closest("a,button,input,.w1")) drag = e.clientX; }, up = () => { drag = null; }; addEventListener("pointermove", mv, { passive: true }); host.addEventListener("pointerdown", dn); addEventListener("pointerup", up);
      off = () => { removeEventListener("pointermove", mv); host.removeEventListener("pointerdown", dn); removeEventListener("pointerup", up); };
      g.onFrame((t) => { const p = prog.current; sp += (p - sp) * (reduce ? 1 : 0.14); v += (0.0011 - v) * 0.03; spin += reduce ? 0 : v; ex += (mx - ex) * 0.05; ey += (my - ey) * 0.05; const u = mat.uniforms, q = 1 - Math.min(1, sp * 1.6); u.uP.value = Math.min(1, sp); u.uT.value = reduce ? 0 : t; u.uSpin.value = spin; scene.rotation.set(ey * 0.1 * q, ex * 0.16 * q, 0); mesh.visible = sp < 0.995; });
    });
    return () => { alive = false; off(); gl?.destroy(); };
  }, [prog, slots]);
  return <div className="s1-gl" ref={ref} aria-hidden="true" />;
}
