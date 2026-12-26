// A very small 3D engine for moving pictures: flat rounded frames in space, drawn in one call.
// One unit is one CSS pixel at depth zero, so a frame can land exactly on something in the page.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3, seg = (v, a, b) => clamp((v - a) / (b - a)), rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const FOV = (30 * Math.PI) / 180;
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const M4 = {
  mul, persp(f, asp, n, r) { const t = 1 / Math.tan(f / 2), k = 1 / (n - r); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) * k, -1, 0, 0, 2 * r * n * k, 0]); },
  move: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), scale: (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, ry(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, rz(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
};
export function program(gl, vs, fs) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, `#version 300 es\nprecision highp float;\n${s}`); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); const U = {}; return { p, u: (n) => (n in U ? U[n] : (U[n] = gl.getUniformLocation(p, n))), a: (n) => gl.getAttribLocation(p, n) };
}
const VS = `in vec2 q; in vec3 aP, aR; in vec4 aS, aU, aC; uniform mat4 uVP; uniform float uOff; out vec2 vL, vUv; flat out vec4 vS, vC, vR; out float vD, vY;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void main(){ vec3 l=ry(aR.x)*(rx(aR.y)*(rz(aR.z)*vec3(q*aS.xy,0.))), w=aP+l; vec4 c=uVP*vec4(w,1.); vD=c.w; vY=w.y; c.y+=uOff*c.w; gl_Position=c; vL=q*aS.xy; vS=aS; vC=aC; vUv=aU.xy+vec2(q.x+.5,.5-q.y)*aU.zw; vR=aU; }`;
const FS = `in vec2 vL, vUv; flat in vec4 vS, vC, vR; in float vD, vY; uniform sampler2D uA; uniform sampler2D uB; uniform highp sampler2DArray uL; uniform vec2 uFog; uniform vec3 uFloor, uShade; uniform vec2 uRes; out vec4 o;
void main(){ vec2 q=abs(vL)-(vS.xy*.5-vS.z); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-vS.z, aa=max(fwidth(d),.0001), a=(1.-smoothstep(-aa,aa*.2,d))*vC.y; if(a<.004) discard;
 float t=vC.z; vec2 e=vec2(.0015); vec2 uv=clamp(vUv,min(vR.xy,vR.xy+vR.zw)+e,max(vR.xy,vR.xy+vR.zw)-e); vec3 A=texture(uA,uv).rgb, B=texture(uB,uv).rgb, L=texture(uL,vec3(uv,max(0.,t-2.))).rgb; vec3 c=t<.5?A:t<1.5?B:L;
 c*=vC.x*(1.-smoothstep(uFog.x,uFog.y,vD)); if(vC.w>.5) a*=uFloor.y*(1.-smoothstep(0.,uFloor.z,uFloor.x-vY)); 
 if(uShade.x>0.){ vec2 s=gl_FragCoord.xy/uRes; float k=uRes.y>uRes.x?smoothstep(.56,.66,s.y):(1.-smoothstep(.36,.66,s.x))*smoothstep(.34,.5,s.y); k=max(k,smoothstep(1.-90.*uShade.y/uRes.y,1.-40.*uShade.y/uRes.y,s.y)); c*=1.-.93*k*uShade.x; }
 o=vec4(c*a,a); }`;
const N = 20; // numbers per frame: place 3, turn 3, size+corner 4, picture 4, light+opacity+source+mirror 4, spare 2
export function createStage(canvas, { max = 1.5, alpha = true } = {}) {
  let gl; try { gl = canvas.getContext("webgl2", { antialias: false, alpha, depth: true, powerPreference: "high-performance", premultipliedAlpha: true }); } catch { gl = null; } if (!gl) return null;
  const P = program(gl, VS, FS), vao = gl.createVertexArray(), buf = gl.createBuffer(), plane = gl.createBuffer(); let W = 1, H = 1, cap = 256, data = new Float32Array(cap * N), sorted = new Float32Array(cap * N), n = 0, mir = 0, dpr = Math.min(max, devicePixelRatio || 1), slow = 0, seen = 0; const small = innerWidth < 760; if (small) dpr = Math.min(dpr, 1.5); else if ((navigator.hardwareConcurrency || 8) <= 4) dpr = Math.min(dpr, 1.1);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, plane); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW); const q = P.a("q"); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
  const alloc = () => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, cap * N * 4, gl.DYNAMIC_DRAW); let o = 0; for (const [k, z] of [["aP", 3], ["aR", 3], ["aS", 4], ["aU", 4], ["aC", 4]]) { const l = P.a(k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, z, gl.FLOAT, false, N * 4, o * 4); gl.vertexAttribDivisor(l, 1); o += z; } }; alloc();
  const blank = gl.createTexture(), blankL = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([26, 26, 25, 255])); gl.bindTexture(gl.TEXTURE_2D_ARRAY, blankL); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([26, 26, 25, 255]));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  const S = {
    gl, small, canvas, get W() { return W; }, get H() { return H; }, get dpr() { return dpr; }, get d() { return H / 2 / Math.tan(FOV / 2); },
    size(w, h) { W = Math.max(1, w); H = Math.max(1, h); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); },
    // weak graphics chip: draw fewer pixels rather than fewer frames
    pace(dt) { seen++; slow = slow * 0.95 + dt * 0.05; if (seen > 50 && slow > 21 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.82); S.size(W, H); seen = 0; slow = 16; } },
    clear() { gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    // camera straight ahead at the distance where one unit is one pixel; tilt turns the whole scene
    view({ rx = 0, ry = 0, z = 0, x = 0, y = 0, pivot = 0 } = {}) { const d = S.d; let m = M4.mul(M4.persp(FOV, W / H, 5, d + 9000), M4.move(-x, -y, -d - z)); if (rx || ry) m = M4.mul(m, M4.mul(M4.move(0, 0, pivot), M4.mul(M4.rx(rx), M4.mul(M4.ry(ry), M4.move(0, 0, -pivot))))); return m; },
    texture(src, { mip = true } = {}) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; },
    layers(w, h, count) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, count); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); let two = null, fb = null; // a canvas goes to a plain texture first and is copied on the chip: sending it straight to a layer makes the browser read it back
      return { t, put(i, src) { gl.activeTexture(gl.TEXTURE0); if (!two) { two = S.texture(src, { mip: false }); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, two, 0); } else { gl.bindTexture(gl.TEXTURE_2D, two); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); } gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, null); } }; },
    begin() { n = 0; mir = 0; },
    // f: [x,y,z, yaw,pitch,roll, w,h,corner, u,v,uw,vh, light, opacity, source]
    add(x, y, z, yaw, pitch, roll, w, h, r, u, v, uw, uh, light = 1, op = 1, src = 0, mirror = 0) { if (op < 0.004) return; if (n >= cap) { cap *= 2; const d = new Float32Array(cap * N); d.set(data); data = d; sorted = new Float32Array(cap * N); alloc(); } data.set([x, y, z, yaw, pitch, roll, w, h, Math.min(r, w / 2, h / 2), 0, u, v, uw, uh, light, op, src, mirror, 0, 0], n * N); n++; },
    // the same frame again, upside down in a dark glossy floor
    addMirror(floor, x, y, z, yaw, pitch, roll, w, h, r, u, v, uw, uh, light, op, src) { S.add(x, 2 * floor - y, z, yaw, -pitch, -roll, w, h, r, u, v + uh, uw, -uh, light, op, src, 1); },
    draw(vp, { A = blank, B = blank, L = null, off = 0, fog = [1e6, 2e6], floor = [0, 0.3, 200], shade = 0 } = {}) {
      if (!n) return; const zs = []; for (let i = 0; i < n; i++) { const o = i * N, x = data[o], y = data[o + 1], z = data[o + 2]; zs.push([vp[3] * x + vp[7] * y + vp[11] * z + vp[15] + (data[o + 17] ? 1e5 : 0), i]); } zs.sort((a, b) => b[0] - a[0]); zs.forEach(([, i], k) => sorted.set(data.subarray(i * N, i * N + N), k * N));
      gl.disable(gl.DEPTH_TEST); gl.useProgram(P.p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sorted.subarray(0, n * N)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, L || blankL); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(P.u("uA"), 0); gl.uniform1i(P.u("uB"), 1); gl.uniform1i(P.u("uL"), 2); gl.uniformMatrix4fv(P.u("uVP"), false, vp); gl.uniform1f(P.u("uOff"), (-2 * off) / H); gl.uniform2f(P.u("uFog"), ...fog); gl.uniform3f(P.u("uFloor"), ...floor); gl.uniform3f(P.u("uShade"), shade, dpr, 0); gl.uniform2f(P.u("uRes"), canvas.width, canvas.height); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); n = 0;
    },
    free() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
  return S;
}
// the part of a cell in a sheet of pictures that fills a frame of this shape
export function cover(i, cols, rows, aspect, cell = 240 / 426) { const c = i % cols, r = Math.floor(i / cols), w = aspect > cell ? 1 : aspect / cell, h = aspect > cell ? cell / aspect : 1; return [(c + (1 - w) / 2) / cols, (r + (1 - h) / 2) / rows, w / cols, h / rows]; }
