// Colour and lens effects in one WebGL pass: fast in the preview, identical in the export, and it
// does not depend on canvas filters, which Safari lacks.
// look values are neutral at 0. st / ht tint shadows and highlights (RGB).
const L = (id, name, o) => ({ id, name, st: [0, 0, 0], ht: [0, 0, 0], ...o });
export const LOOKS = [
  L("none", "Original", {}),
  L("cinema", "Cinema", { contrast: 0.16, sat: 0.08, st: [-0.035, 0.012, 0.05], ht: [0.05, 0.012, -0.045], vig: 0.3 }),
  L("reel", "Reel", { contrast: 0.2, vib: 0.42, clar: 0.28, glow: 0.14, sharp: 0.14, st: [-0.022, 0.004, 0.03], ht: [0.026, 0.01, -0.022], vig: 0.26, grain: 0.05 }),
  L("natural", "Natural", { contrast: 0.11, sat: 0.1, sharp: 0.2, vig: 0.1 }),
  L("crisp", "Crisp", { contrast: 0.14, sat: 0.14, bright: 0.03, sharp: 0.5 }),
  L("golden", "Golden hour", { warm: 0.24, contrast: 0.06, bright: 0.03, sat: 0.1, ht: [0.05, 0.015, -0.03], vig: 0.18 }),
  L("night", "Night city", { contrast: 0.2, sat: 0.12, bright: -0.05, st: [-0.02, 0, 0.09], ht: [0.05, -0.02, 0.05], vig: 0.38 }),
  L("film", "Film", { fade: 0.09, contrast: 0.05, sat: -0.1, warm: 0.08, st: [0.015, 0.01, 0.035], grain: 0.35, vig: 0.2 }),
  L("faded", "Faded", { fade: 0.15, sat: -0.24, contrast: -0.06, bright: 0.03 }),
  L("mono", "Black and white", { sat: -1, contrast: 0.18, vig: 0.22 }),
  L("noir", "Noir", { sat: -1, contrast: 0.42, bright: -0.05, grain: 0.4, vig: 0.5 }),
  L("luxe", "Luxe", { sat: -0.3, contrast: 0.14, st: [0.02, 0.01, -0.012], ht: [0.03, 0.018, -0.012], vig: 0.26 }),
  L("fresh", "Fresh", { bright: 0.07, sat: 0.12, warm: -0.06, contrast: -0.02 }),
  L("arctic", "Arctic", { warm: -0.24, sat: -0.12, contrast: 0.1, bright: 0.03 }),
  L("emerald", "Emerald", { st: [-0.03, 0.035, 0.012], ht: [0.03, 0.03, -0.03], contrast: 0.12, sat: -0.08, vig: 0.26 }),
  L("pop", "Colour pop", { sat: 0.38, contrast: 0.12, bright: 0.02 }),
  L("shadow", "Dark shadow", { bright: -0.015, contrast: 0.24, sat: -0.2, fade: 0.03, st: [-0.03, -0.012, 0.02], ht: [0.035, 0.012, -0.03], vig: 0.5, grain: 0.1 }),
  L("airy", "Bright rooms", { bright: 0.11, contrast: 0.04, sat: 0.1, warm: 0.03, sharp: 0.35 }),
  L("retro", "Retro tape", { sat: 0.1, warm: 0.12, fade: 0.06, st: [0.03, -0.01, 0.05], grain: 0.5, tape: 0.45, vig: 0.24 }),
];
export const lookById = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];
const KEYS = ["bright", "contrast", "sat", "warm", "vig", "grain", "fade", "sharp", "tape", "vib", "clar", "glow"];
export function gradeOf(look = {}) { const b = lookById(look.id), k = look.amt ?? 1, o = {}; for (const q of KEYS) o[q] = (b[q] || 0) * k + (look[q] || 0); o.st = b.st.map((v) => v * k); o.ht = b.ht.map((v) => v * k); return o; }
export const isPlain = (v) => KEYS.every((k) => Math.abs(v[k] || 0) < 0.004) && [...v.st, ...v.ht].every((x) => !x) && !v.yaw && !v.pitch && !v.zoomB && !v.blurX && !v.blurY && !v.glitch && !v.ca && !v.exp && !v.streak && !v.lv;

const VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;varying vec2 v;uniform sampler2D T;uniform vec2 px,bl,turn;uniform float bright,contrast,sat,warm,vig,grain,fade,sharp,tape,zoomB,glitch,ca,time,asp,vib,clar,glow,exp,streak;uniform vec3 st,ht,gain;uniform vec2 lv;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 tx(vec2 u){return texture2D(T,clamp(u,.001,.999)).rgb;}
vec3 get(vec2 u){vec2 b=bl;if(zoomB>.001)b+=(u-.5)*zoomB;if(dot(b,b)<1e-8)return tx(u);vec3 c=vec3(0.);float j=h(u*731.+time)-.5;for(int i=0;i<16;i++)c+=tx(u+b*((float(i)+j)/15.-.5));return c/16.;}
void main(){vec2 u=v;if(abs(turn.x)+abs(turn.y)>.0005){vec2 n=(u-.5)*2.;u=.5+(u-.5)*(1.-abs(turn.x)-abs(turn.y))/(1.+dot(n,turn));}float f=floor(time*24.);
if(glitch>.01){float r=floor(u.y*18.+h(vec2(f,2.))*6.);float g=h(vec2(r,f));if(g>1.-glitch*.65)u.x+=(h(vec2(r+7.,f))-.5)*.22*glitch;}
if(tape>.01){u.x+=sin(u.y*220.+time*9.)*.0007*tape+(h(vec2(floor(u.y*240.),f))-.5)*.0022*tape;}
float s=ca+glitch*.016+tape*.0028;vec3 c;if(s>.0004)c=vec3(get(u+vec2(s,0.)).r,get(u).g,get(u-vec2(s,0.)).b);else c=get(u);
if(clar>.01||glow>.01){vec3 a=vec3(0.),q=vec3(0.);float j=h(u*517.+time)*6.283;for(int i=0;i<10;i++){float fi=float(i),r=sqrt((fi+.5)/10.),w=j+fi*2.39996;vec2 d=vec2(cos(w),sin(w)*asp)*r;a+=tx(u+d*.03);vec3 b=tx(u+d*.085);q+=b*smoothstep(.5,.95,dot(b,vec3(.3,.59,.11)));}a/=10.;q/=10.;float lc=dot(c,vec3(.2126,.7152,.0722)),la=dot(a,vec3(.2126,.7152,.0722));c*=1.+clamp((lc-la)*clar*1.5/(lc+.18),-.3,.35);c+=q*glow*(1.-c*.6);}
if(streak>.01){vec3 q=vec3(0.);float j=h(u*311.+time)-.5;for(int i=0;i<16;i++){vec3 b=tx(vec2(u.x+(float(i)+j-7.5)*.06,u.y));q+=b*smoothstep(.42,.9,dot(b,vec3(.3,.59,.11)));}c+=q/16.*streak*2.4*vec3(1.,.94,.84);}
if(sharp>.01){vec3 a=(tx(u+vec2(px.x,0.))+tx(u-vec2(px.x,0.))+tx(u+vec2(0.,px.y))+tx(u-vec2(0.,px.y)))*.25;c+=(c-a)*sharp*1.6;}
c=(c*gain-lv.x)/(lv.y-lv.x);c+=vec3(warm*.13,warm*.03,-warm*.14);c=clamp(c,0.,1.);if(exp>.001)c=1.-pow(1.-c*.995,vec3(1.+exp*2.6));
if(bright>=0.)c=1.-pow(1.-c,vec3(1.+bright*2.4));else c=pow(c,vec3(1.-bright*2.4));
float l=dot(c,vec3(.2126,.7152,.0722));c+=st*(1.-smoothstep(0.,.65,l))+ht*smoothstep(.35,1.,l);
vec3 k=c-.5;c=clamp(.5+k*(1.+contrast*1.15)-contrast*.35*k*abs(k)*2.,0.,1.);
l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,max(0.,1.+sat));if(abs(vib)>.01){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),z=mx-mn;float skin=smoothstep(.02,.12,c.r-c.g)*smoothstep(.0,.1,c.g-c.b)*(1.-smoothstep(.45,.7,z));c=mix(vec3(l),c,1.+vib*(1.-z)*(1.-.75*skin));}c=c*(1.-fade)+fade*vec3(.62,.6,.64)*.9*(1.-c)+c*fade*.35;
if(tape>.01)c*=1.-.07*tape*step(.5,fract(gl_FragCoord.y/4.));
vec2 q=(v-.5)*vec2(asp>1.?1.:asp,asp>1.?1./asp:1.)*1.18;c*=1.-vig*smoothstep(.18,.86,length(q))*.95;
if(grain>.01){float g=h(floor(gl_FragCoord.xy/1.5)+f*vec2(3.1,7.7))-.5;c+=g*grain*.22*(1.-abs(l-.5));}
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
const U = ["px", "bl", "turn", "zoomB", "glitch", "ca", "exp", "streak", "time", "asp", "st", "ht", "gain", "lv", ...KEYS];
export function makeGrader() {
  const c = document.createElement("canvas"), g = c.getContext("webgl", { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false }); if (!g) return null;
  const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const u = Object.fromEntries(U.map((k) => [k, g.getUniformLocation(p, k)])), tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  return { el: c, run(src, v, t) { const W = src.width, H = src.height; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; g.viewport(0, 0, W, H); } g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, src); const soft = Math.abs(v.blurX || 0) + Math.abs(v.blurY || 0) + Math.abs(v.zoomB || 0); for (const k of KEYS) g.uniform1f(u[k], k === "sharp" ? (v.sharp || 0) * Math.max(0, 1 - soft * 60) : v[k] || 0); /* sharpening a blurred picture leaves a second outline */ for (const k of ["zoomB", "glitch", "ca", "exp", "streak"]) g.uniform1f(u[k], v[k] || 0); g.uniform1f(u.time, t % 60); g.uniform1f(u.asp, W / H); g.uniform2f(u.px, 1 / W, 1 / H); g.uniform2f(u.bl, v.blurX || 0, v.blurY || 0); g.uniform2f(u.turn, v.yaw || 0, v.pitch || 0); g.uniform3fv(u.gain, v.lv?.gain || [1, 1, 1]); g.uniform2f(u.lv, v.lv?.lo || 0, v.lv?.hi || 1); g.uniform3fv(u.st, v.st); g.uniform3fv(u.ht, v.ht); g.drawArrays(g.TRIANGLES, 0, 3); return c; }, lost: () => g.isContextLost(), free: () => g.getExtension("WEBGL_lose_context")?.loseContext() };
}
