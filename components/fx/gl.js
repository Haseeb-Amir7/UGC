// Page colour as raw sRGB, used by every scene to fade distance into the background.
export const PAPER = [11 / 255, 11 / 255, 10 / 255];

// Textures are passed through untouched (no linear decode), so photos keep their true colours.
// Small shared WebGL harness for the landing scenes: renderer, resize, pause off-screen, cleanup.
export async function mountGL(el, { camera = "persp", fov = 35, alpha = true, dprMax = 1.75, pbr = false } = {}) {
  const THREE = await import("three");
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: "high-performance" }); }
  catch { el.dataset.fallback = "1"; return null; }
  const small = window.innerWidth < 760;
  renderer.setPixelRatio(Math.min(small ? 1.5 : dprMax, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (alpha) renderer.setClearColor(0x000000, 0);
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (pbr) { // real materials: soft studio light around the object, highlights that roll off
    const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = env.texture; scene.environmentIntensity = 0.55; pm.dispose();
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  }
  const cam = camera === "ortho" ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10) : new THREE.PerspectiveCamera(fov, 1, 0.05, 100);
  if (camera === "ortho") cam.position.z = 1;
  let w = 1, h = 1;
  const size = () => { w = el.clientWidth || 1; h = el.clientHeight || 1; renderer.setSize(w, h, false); if (cam.isPerspectiveCamera) { cam.aspect = w / h; cam.updateProjectionMatrix(); } api.onResize?.(w, h); };
  const ro = new ResizeObserver(size); ro.observe(el);
  let vis = false, raf = 0, frameFn = null; const t0 = performance.now();
  const loop = () => { raf = 0; if (!vis || document.hidden) return; frameFn?.((performance.now() - t0) / 1000); renderer.render(scene, cam); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "120px" }); io.observe(el);
  const onVis = () => { if (!document.hidden && vis && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener("visibilitychange", onVis);
  const disposables = [];
  const api = {
    THREE, renderer, scene, cam, small,
    get size() { return { w, h }; },
    onFrame(fn) { frameFn = fn; },
    onResize: null,
    track(...d) { disposables.push(...d); },
    destroy() { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); disposables.forEach((d) => d?.dispose?.()); renderer.dispose(); renderer.domElement.remove(); },
  };
  queueMicrotask(size);
  el.dataset.ready = "1";
  return api;
}

export function loadImage(src) {
  return new Promise((ok) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

export function texFrom(THREE, img) {
  const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// 4x4 atlas of real shots, painted in as each photo arrives (cell k at column k%4, row k/4 from the top)
export function makeAtlas(THREE, urls, size = 2048) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d");
  g.fillStyle = "#1c1c1a"; g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
  const cs = size / 4;
  urls.slice(0, 16).forEach((u, k) => loadImage(u).then((img) => {
    if (!img) return; const s = Math.max(cs / img.naturalWidth, cs / img.naturalHeight), sw = cs / s, sh = cs / s;
    g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, (k % 4) * cs, Math.floor(k / 4) * cs, cs, cs); tex.needsUpdate = true;
  }));
  return tex;
}
// GLSL helper: uv inside atlas cell k (row 0 at the top of the canvas)
export const ATLAS_GLSL = "vec2 atlasUv(float k, vec2 uv){ float c = mod(k, 4.), r = floor(k / 4.); return (vec2(c, 3. - r) + uv) / 4.; }";
// GLSL helper: cover-fit uv for an image of aspect ia on a surface of aspect sa
export const COVER_GLSL = "vec2 coverUv(vec2 uv, float sa, float ia){ vec2 s = sa > ia ? vec2(1., ia / sa) : vec2(sa / ia, 1.); return (uv - .5) * s + .5; }";
