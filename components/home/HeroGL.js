"use client";
import { useEffect, useRef } from "react";

// WebGL backdrop: a slow, mouse-reactive liquid gradient (lime, violet, cyan on warm white).
// Pauses when off-screen or when the tab is hidden; falls back to the CSS gradient if WebGL is missing.
const FRAG = `
precision highp float;
uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse;
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec2 mod289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}
vec3 permute(vec3 x){return mod289(((x*34.0)+1.0)*x);}
float snoise(vec2 v){const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
 vec2 i=floor(v+dot(v,C.yy)); vec2 x0=v-i+dot(i,C.xx); vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
 vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1; i=mod289(i);
 vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
 vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0); m=m*m; m=m*m;
 vec3 x=2.0*fract(p*C.www)-1.0; vec3 h=abs(x)-0.5; vec3 ox=floor(x+0.5); vec3 a0=x-ox;
 m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
 vec3 g; g.x=a0.x*x0.x+h.x*x0.y; g.yz=a0.yz*x12.xz+h.yz*x12.yw; return 130.0*dot(m,g);}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec2 p=uv; p.x*=uRes.x/uRes.y;
  float t=uTime*0.06; vec2 m=(uMouse-0.5)*0.35;
  float n1=snoise(p*1.2+vec2(t,-t)+m); float n2=snoise(p*1.8-vec2(t*1.3,t*0.7)-m); float n3=snoise(p*0.9+vec2(-t*0.8,t*1.1));
  vec3 base=vec3(0.965,0.961,0.945);
  vec3 lime=vec3(0.83,1.0,0.23); vec3 violet=vec3(0.73,0.64,1.0); vec3 cyan=vec3(0.61,0.91,1.0);
  vec3 col=base;
  col=mix(col,lime,smoothstep(0.15,0.9,n1)*0.75*smoothstep(1.1,0.2,uv.y));
  col=mix(col,violet,smoothstep(0.25,0.95,n2)*0.55);
  col=mix(col,cyan,smoothstep(0.3,1.0,n3)*0.45*uv.y);
  col=mix(col,base,smoothstep(0.35,0.0,uv.y)*0.85);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  col+= (grain-0.5)*0.025;
  gl_FragColor=vec4(col,1.0);
}`;

export default function HeroGL({ className = "" }) {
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
      try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" }); } catch { el.dataset.fallback = "1"; return; }
      renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const uniforms = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) } };
      const mat = new THREE.ShaderMaterial({ uniforms, fragmentShader: FRAG, vertexShader: "void main(){gl_Position=vec4(position,1.0);}" });
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
      const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); };
      size();
      const ro = new ResizeObserver(size); ro.observe(el);
      const target = new THREE.Vector2(0.5, 0.5);
      const onMove = (e) => { const r = el.getBoundingClientRect(); target.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height); };
      window.addEventListener("pointermove", onMove, { passive: true });
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let visible = true, raf = 0, t0 = performance.now();
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }, { threshold: 0 });
      io.observe(el);
      function loop() {
        raf = 0;
        if (!visible || document.hidden) return;
        uniforms.uTime.value = reduce ? 8 : (performance.now() - t0) / 1000;
        uniforms.uMouse.value.lerp(target, 0.04);
        renderer.render(scene, cam);
        if (!reduce) raf = requestAnimationFrame(loop);
      }
      loop();
      const onVis = () => { if (!document.hidden && !raf) loop(); };
      document.addEventListener("visibilitychange", onVis);
      cleanup = () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis); renderer.dispose(); mat.dispose(); renderer.domElement.remove(); };
    })();
    return () => { alive = false; cleanup(); };
  }, []);
  return <div ref={ref} className={`hero-gl ${className}`} aria-hidden="true" />;
}
