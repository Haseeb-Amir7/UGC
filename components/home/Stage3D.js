"use client";
import { useEffect, useRef } from "react";

// Studio stage: a procedural product bottle on a turntable on a warm paper set, one soft key light,
// dust drifting in the beam. Cursor orbits the camera; scrolling the pinned section turns the shoot.
// Lazy (dynamic import), pauses off-screen / hidden tab, one static frame for reduced motion,
// and the CSS backdrop stays if WebGL is unavailable.
export default function Stage3D({ className = "", onStep }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cleanup = () => {};
    let alive = true;
    (async () => {
      const THREE = await import("three");
      if (!alive) return;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
      catch { el.dataset.fallback = "1"; return; }
      const small = window.innerWidth < 760;
      renderer.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.shadowMap.enabled = !small;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xf6f5f1, 11, 26);
      const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

      // ---- environment for reflections: a tiny gradient room, rendered once
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new THREE.Scene();
      const roomGeo = new THREE.SphereGeometry(10, 32, 16);
      const roomMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader: "varying vec3 p; void main(){ float y=normalize(p).y; vec3 c=mix(vec3(0.55,0.54,0.5),vec3(0.98,0.97,0.94),smoothstep(-0.2,0.6,y)); float s=smoothstep(0.92,1.0,dot(normalize(p),normalize(vec3(-0.6,0.7,0.4)))); c+=vec3(1.0,0.97,0.9)*s*3.0; float k=smoothstep(0.95,1.0,dot(normalize(p),normalize(vec3(0.8,0.3,0.5)))); c+=vec3(0.95,0.92,0.86)*k*1.6; gl_FragColor=vec4(c,1.0);}" });
      room.add(new THREE.Mesh(roomGeo, roomMat));
      const envRT = pmrem.fromScene(room, 0.02);
      scene.environment = envRT.texture;
      roomGeo.dispose(); roomMat.dispose();

      // ---- floor: dark satin disc that catches the spot
      const floorGeo = new THREE.CircleGeometry(9, 64);
      const floorMat = new THREE.MeshStandardMaterial({ color: 0xefece4, roughness: 0.85, metalness: 0 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

      // turntable plinth
      const plinthGeo = new THREE.CylinderGeometry(1.25, 1.32, 0.22, 96);
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat); plinth.position.y = 0.11; plinth.receiveShadow = true; plinth.castShadow = true; scene.add(plinth);
      const ringGeo = new THREE.TorusGeometry(1.29, 0.012, 8, 128);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xb6e600 });
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.225; scene.add(ring);

      // ---- product: a lathe-turned bottle (glass body, liquid, metal cap, paper label)
      const product = new THREE.Group(); product.position.y = 0.22; scene.add(product);
      const prof = [[0, 0], [0.5, 0], [0.56, 0.04], [0.58, 0.16], [0.58, 1.2], [0.55, 1.34], [0.42, 1.48], [0.2, 1.56], [0.17, 1.62], [0.17, 1.72], [0, 1.72]].map(([x, y]) => new THREE.Vector2(x, y));
      const glassGeo = new THREE.LatheGeometry(prof, 96);
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffb37a, roughness: 0.06, metalness: 0, transmission: small ? 0 : 0.92, thickness: 0.6, ior: 1.45, transparent: small, opacity: small ? 0.55 : 1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, attenuationColor: new THREE.Color(0xff7a2e), attenuationDistance: 0.9 });
      const glass = new THREE.Mesh(glassGeo, glassMat); glass.castShadow = true; product.add(glass);
      const liqGeo = new THREE.CylinderGeometry(0.53, 0.53, 0.98, 96);
      const liqMat = new THREE.MeshStandardMaterial({ color: 0xf2701c, roughness: 0.2, metalness: 0, emissive: 0x2a0c02, transparent: true, opacity: 0.92 });
      const liq = new THREE.Mesh(liqGeo, liqMat); liq.position.y = 0.6; product.add(liq);
      const capGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.52, 96);
      const capMat = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.18, metalness: 1 });
      const cap = new THREE.Mesh(capGeo, capMat); cap.position.y = 1.96; cap.castShadow = true; product.add(cap);
      // label drawn on a canvas so it is crisp and original
      const lc = document.createElement("canvas"); lc.width = 1024; lc.height = 256;
      const g = lc.getContext("2d");
      g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 1024, 256);
      g.fillStyle = "#111113"; g.font = "italic 900 92px 'UGC Serif', Georgia, serif"; g.textAlign = "center"; g.fillText("Nº 7", 512, 132);
      g.font = "600 22px ui-monospace, monospace"; g.fillText("U G C   S T U D I O   ·   E A U   D E   P A R F U M", 512, 196);
      g.fillStyle = "#b6e600"; g.fillRect(442, 214, 140, 6);
      const labelTex = new THREE.CanvasTexture(lc); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 4;
      const labelGeo = new THREE.CylinderGeometry(0.585, 0.585, 0.5, 96, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
      const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.7, transparent: true });
      const label = new THREE.Mesh(labelGeo, labelMat); label.position.y = 0.72; label.rotation.y = Math.PI; product.add(label);

      // ---- light: one warm safelight spot + cool rim + low ambient
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 0.55));
      const spot = new THREE.SpotLight(0xfff4e6, 120, 20, 0.42, 0.6, 1.5);
      spot.position.set(-2.2, 7.5, 2.4); spot.target = product; spot.castShadow = !small;
      spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; spot.shadow.radius = 6; scene.add(spot);
      const rim = new THREE.DirectionalLight(0xd4ff3a, 1.4); rim.position.set(3.5, 2.2, -3.5); scene.add(rim);
      const fill = new THREE.PointLight(0xffffff, 1.2, 12); fill.position.set(3, 1.2, 3); scene.add(fill);

      // visible beam: additive open cone with a soft vertical falloff
      const beamGeo = new THREE.ConeGeometry(2.6, 7.6, 64, 1, true);
      const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide,
        uniforms: { uCol: { value: new THREE.Color(0xfff1c9) }, uA: { value: 0.22 } },
        vertexShader: "varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;}",
        fragmentShader: "uniform vec3 uCol; uniform float uA; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),2.0); float fall=smoothstep(0.0,0.9,vY)*smoothstep(1.0,0.75,vY); gl_FragColor=vec4(uCol, uA*edge*fall);}" });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(-1.1, 3.75, 1.2); beam.lookAt(-2.2, 7.5, 2.4); beam.rotateX(-Math.PI / 2); scene.add(beam);

      // dust in the beam
      const N = small ? 260 : 700;
      const pos = new Float32Array(N * 3), seed = new Float32Array(N);
      for (let i = 0; i < N; i++) { const r = Math.random() * 2.4, a = Math.random() * Math.PI * 2; pos[i * 3] = Math.cos(a) * r - 0.6; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = Math.sin(a) * r + 0.5; seed[i] = Math.random(); }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); dustGeo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
      const dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.NormalBlending, uniforms: { uT: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
        vertexShader: "attribute float seed; uniform float uT; uniform float uPR; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y+uT*(0.05+seed*0.08),6.0); p.x+=sin(uT*0.3+seed*20.0)*0.15; p.z+=cos(uT*0.25+seed*13.0)*0.15; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=(1.5+seed*2.5)*uPR*(6.0/-mv.z); vA=(0.25+0.75*seed)*smoothstep(0.0,1.0,p.y)*smoothstep(6.0,4.5,p.y);}",
        fragmentShader: "varying float vA; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(0.72,0.62,0.4, vA*smoothstep(0.5,0.0,d)*0.7);}" });
      const dust = new THREE.Points(dustGeo, dustMat); scene.add(dust);

      // ---- sizing, input, loop
      const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
      size();
      const ro = new ResizeObserver(size); ro.observe(el);
      const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
      const onMove = (e) => { target.x = e.clientX / window.innerWidth - 0.5; target.y = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onMove, { passive: true });
      let scroll = 0;
      const sec = el.closest("[data-stage]") || el; let step = -1;
      const onScroll = () => { const r = sec.getBoundingClientRect(); scroll = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight))); const k = Math.min(3, Math.floor(scroll * 4)); if (k !== step) { step = k; onStep?.(k); } };
      window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let visible = true, raf = 0; const t0 = performance.now();
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf && !reduce) raf = requestAnimationFrame(loop); }, { threshold: 0 });
      io.observe(el);
      // the product sits on the right of wide screens, centred on phones
      const offX = () => (el.clientWidth > 900 ? -1.8 : 0);
      function frame(t) {
        cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
        const s = reduce ? 0 : scroll;
        const wide = el.clientWidth > 900, base = Math.max(wide ? 9.4 : 8.6, 6.4 / Math.max(0.3, cam.aspect));
        // beats: hero wide -> low close-up -> top-down orbit -> pulled back
        const close = Math.sin(Math.min(1, s * 1.6) * Math.PI) * 1.9;
        const az = -0.35 + cur.x * 0.5 + s * 1.2, dist = base - close - s * 0.8, h = 2.4 + cur.y * -0.6 - close * 0.35 + Math.max(0, s - 0.5) * 6;
        cam.position.set(Math.sin(az) * dist + offX(), h, Math.cos(az) * dist);
        cam.lookAt(offX(), wide ? 1.05 : 1.45, 0);
        product.rotation.y = reduce ? -0.35 : t * 0.2 + s * 4.2;
        plinth.rotation.y = product.rotation.y;
        dustMat.uniforms.uT.value = t;
        beamMat.uniforms.uA.value = 0.2 + Math.sin(t * 1.7) * 0.015;
        renderer.render(scene, cam);
      }
      function loop() {
        raf = 0;
        if (!visible || document.hidden) return;
        frame((performance.now() - t0) / 1000);
        raf = requestAnimationFrame(loop);
      }
      if (reduce) frame(4); else raf = requestAnimationFrame(loop);
      el.dataset.ready = "1";
      const onVis = () => { if (!document.hidden && !raf && !reduce) raf = requestAnimationFrame(loop); };
      document.addEventListener("visibilitychange", onVis);
      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        window.removeEventListener("pointermove", onMove); window.removeEventListener("scroll", onScroll); document.removeEventListener("visibilitychange", onVis);
        [floorGeo, plinthGeo, ringGeo, glassGeo, liqGeo, capGeo, labelGeo, beamGeo, dustGeo].forEach((x) => x.dispose());
        [floorMat, plinthMat, ringMat, glassMat, liqMat, capMat, labelMat, beamMat, dustMat].forEach((x) => x.dispose());
        labelTex.dispose(); envRT.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
      };
    })();
    return () => { alive = false; cleanup(); };
  }, []);
  return <div ref={ref} className={`hero-gl ${className}`} aria-hidden="true" />;
}
