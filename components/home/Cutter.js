"use client";
import { useEffect, useRef, useState } from "react";
import { px, U, P } from "./media";
import { mountGL, makeAtlas, ATLAS_GLSL } from "@/components/fx/gl";
import { usePinProgress } from "@/components/fx/pin";

// A minute of film runs into a blade. Weak frames drop out of the picture, strong ones fly on and join the reel.
const N = 28, BAD = new Set([1, 2, 4, 6, 7, 9, 10, 12, 13, 14, 16, 18, 19, 21, 22, 24, 25, 26]), SHOTS = [9775166, P.sunniesJacket, 2410047, U.shoeColor, 6475985, U.serumHand, 14687026, U.phonesClay, 2056864, U.perfHand, P.bagWoman, 19183478, U.watchBand, 7801878, U.sunBeach, 30473034].map((i) => px(i, 480));
const STEPS = [["A minute of raw footage.", "Shaky starts, dark corners, the bits where nothing happens."], ["The weak parts fall out.", "Blurred, dark and empty frames are found and dropped."], ["Only the reel is left.", "The strongest seconds, in order, on the beat."]];
const VERT = "attribute float aC; attribute float aB; varying vec2 vUv; varying float vC, vB, vZ; void main(){ vUv = uv; vC = aC; vB = aB; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vZ = -p.z; gl_Position = projectionMatrix * p; }";
const FRAG = `uniform sampler2D uT; uniform float uFar; varying vec2 vUv; varying float vC, vB, vZ; ${ATLAS_GLSL}
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){ vec2 u = vUv; vec3 c = vec3(.075,.075,.07); float hx = fract(u.x * 7.) - .5, ey = min(u.y, 1. - u.y); float hole = box(vec2(hx / 7. , ey - .036), vec2(.034, .016), .008); c = mix(vec3(.62,.6,.55), c, smoothstep(-.002, .002, hole)); vec2 q = vec2(u.x, (u.y - .075) / .85);
if(ey > .075){ vec2 a = atlasUv(vC, clamp(vec2(.5 + (q.x - .5) * .66, q.y), .02, .98)); vec3 s = texture2D(uT, a).rgb, b = texture2D(uT, a, 4.4).rgb; float l = dot(b, vec3(.3,.6,.1)); s = mix(s, mix(vec3(l), b, .35) * (.38 + .3 * step(.5, fract(vC * .5))), vB); c = s; }
c *= mix(1., .12, smoothstep(uFar * .8, uFar * 1.7, vZ)); gl_FragColor = vec4(c, 1.); }`;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;

export default function Cutter() {
  const box = useRef(null), stage = useRef(null), prog = useRef(0), num = useRef(null), [s, setS] = useState(0);
  usePinProgress(box, (p) => { prog.current = p; setS(p < 0.24 ? 0 : p < 0.74 ? 1 : 2); if (num.current) { const v = Math.round(mix(60, 15, clamp((p - 0.12) / 0.66))); num.current.textContent = v === 60 ? "1:00" : `0:${String(v).padStart(2, "0")}`; } });
  useEffect(() => {
    const el = stage.current; let gl, alive = true;
    (async () => {
      gl = await mountGL(el, { fov: 34 }); if (!gl || !alive) { gl?.destroy(); return; } const { THREE, scene, cam } = gl, W = 1, H = 1.78, geo = new THREE.PlaneGeometry(W, H, 1, 1), tex = makeAtlas(THREE, SHOTS, gl.small ? 1536 : 2048); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uT: { value: tex }, uFar: { value: 9 } } }), mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; const aC = new Float32Array(N), aB = new Float32Array(N); for (let i = 0; i < N; i++) { aC[i] = (i * 5) % 16; aB[i] = 0; } geo.setAttribute("aC", new THREE.InstancedBufferAttribute(aC, 1)); const bad = new THREE.InstancedBufferAttribute(aB, 1); geo.setAttribute("aB", bad); scene.add(mesh);
      // the blade: a sheet of lime light with a hot edge
      const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }", fragmentShader: "uniform float uK; varying vec2 v; void main(){ float x = abs(v.x - .5) * 2., y = smoothstep(0., .22, v.y) * smoothstep(1., .78, v.y); float e = exp(-x * 60.) * 1.4 + exp(-x * 7.) * (.16 + .4 * uK); gl_FragColor = vec4(.86, 1., .3, min(1., e * y)); }" })); scene.add(bl); gl.track(geo, mat, tex, bl.geometry, bl.material);
      const good = [...Array(N).keys()].filter((i) => !BAD.has(i)), rank = new Map(good.map((g, i) => [g, i])), G = good.length, o = new THREE.Object3D(); let P0 = 0, mx = 0, my = 0, ex = 0, ey = 0, narrow = false, D = 9;
      gl.onResize = (w, h) => { const a = w / h; narrow = a < 0.8; D = narrow ? 14.5 : Math.max(9.8, 13 / a); cam.position.set(narrow ? 0.4 : 0.6, narrow ? 0.2 : 0.35, D); mat.uniforms.uFar.value = D; }; gl.onResize(gl.size.w, gl.size.h); const mv = (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; addEventListener("pointermove", mv, { passive: true }); gl.track({ dispose: () => removeEventListener("pointermove", mv) });
      gl.onFrame((t) => {
        P0 += (prog.current - P0) * 0.1; ex += (mx - ex) * 0.05; ey += (my - ey) * 0.05; cam.position.x = 0.5 + ex * 1.6; cam.position.y = 0.35 - ey * 1.1; cam.lookAt(narrow ? 0 : 0.2, narrow ? 0 : -0.1, 0);
        const run = mix(3.2, N + 1.5, clamp(P0 / 0.78)), end = ease(clamp((P0 - 0.74) / 0.22)), bx = narrow ? -0.1 : -0.6; let cut = 0; bl.position.set(bx, narrow ? 0.6 : -0.55, 0.02); bl.scale.y = 1 - end; bl.rotation.y = 0.25;
        for (let i = 0; i < N; i++) { const u = run - i - 1; /* frames past the blade */ let x, y, z, rx = 0, ry = 0, rz = 0, sc = 1; const d = Math.min(1, Math.abs(u)); if (u > 0 && u < 0.35) cut = Math.max(cut, 1 - u / 0.35);
          if (u <= 0) { x = bx + u * 1.0 - 0.5; const q = -u * 0.32; y = Math.sin(q * 1.3 + t * 0.6) * 0.16 * Math.min(1, -u * 0.5) + -u * 0.04; z = -(u * u) * 0.028; ry = Math.min(0.9, -u * 0.075); aB[i] = BAD.has(i) ? 0.35 : 0; }
          else if (BAD.has(i)) { aB[i] = Math.min(1, 0.35 + u * 2); x = bx + 0.5 + u * 0.55; y = -0.9 * u * u * 0.55 + 0.1 * u; z = 0.4 * u; rx = u * 0.9 * (i % 2 ? 1 : -1); rz = -u * 0.45; ry = u * 0.4; }
          else { const r = rank.get(i), done = ease(clamp(u / 2.4)), slot = r - (G - 1) / 2; /* on the way: a rising arc. at the end: a curved reel, facing you */ const ax = bx + 0.6 + mix(0, 1.4 + (run - i) * 0.24, done), ay = 0.15 + done * 0.35 + Math.sin(t + i) * 0.04, az = -done * 0.4 - Math.max(0, u - 2.4) * 0.12, a = slot * (narrow ? 0.34 : 0.3), Rr = narrow ? 3.6 : 4.6; x = mix(ax, Math.sin(a) * Rr + (narrow ? 0 : 0.2), end); y = mix(ay, narrow ? 0.7 : 0.1, end); z = mix(az, Rr * (1 - Math.cos(a)) * -1 + (narrow ? 0.6 : 1.4), end); ry = mix(-0.35 - done * 0.2, a * 0.85, end); sc = mix(1, 1.18, end); aB[i] = 0; }
          o.position.set(x, y + (narrow ? 0.6 : -0.55), z); o.rotation.set(rx, ry, rz); o.scale.setScalar(sc); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
        mesh.instanceMatrix.needsUpdate = true; bad.needsUpdate = true; bl.material.uniforms.uK.value += (cut - bl.material.uniforms.uK.value) * 0.3;
      });
    })();
    return () => { alive = false; gl?.destroy(); };
  }, []);
  return (
    <section className="ct" ref={box} data-s={s} data-testid="cutter"><div className="ct-pin">
      <div className="ct-gl" ref={stage} aria-hidden="true" />
      <div className="ct-copy">{STEPS.map(([h, p], i) => <div key={h} className={s === i ? "on" : ""}><h2>{h}</h2><p>{p}</p></div>)}</div>
      <b className="ct-num" ref={num} aria-hidden="true">1:00</b>
    </div></section>
  );
}
