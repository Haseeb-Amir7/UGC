// Parts of the Editside machine: key caps with printed legends, screens and plates. Shared by the hero,
// the tool keys and the sign-in card, so every 3D object on the site is made of the same material.
export const BONE = 0xe9e6dc, INK = 0x191917, LIME = 0xd4ff3a, STEEL = 0xb9b7b0;

// line icons on a 24 grid, the same ones the navigation uses
export const ICONS = {
  cut: ["M7 4v16 M17 4v16 M3 12h3 M18 12h3", "M12 5v14"],
  beat: ["M3 12h3l2-6 4 13 3-9 2 4h4"],
  face: ["M4 8V5a1 1 0 0 1 1-1h3 M16 4h3a1 1 0 0 1 1 1v3 M20 16v3a1 1 0 0 1-1 1h-3 M8 20H5a1 1 0 0 1-1-1v-3", "M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z"],
  colour: ["M12 3.5a8.5 8.5 0 1 0 0 17z", "M12 3.5a8.5 8.5 0 0 1 0 17"],
  angle: ["M4 7h3l2-2h6l2 2h3v12H4z", "M12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z"],
  speed: ["M4 6l7 6-7 6z M12 6l7 6-7 6z"],
  words: ["M4 7V5h16v2 M12 5v14 M9 19h6"],
  sound: ["M4 10v4h3l5 4V6L7 10z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.5 7.5 0 0 1 0 11"],
  shoot: ["M4 7h3l2-2h6l2 2h3v12H4z", "M12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z"],
  reel: ["M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M10.5 9l4 3-4 3z"],
  ad: ["M4 6h12v12H4z M16 10l4-2v8l-4-2z"],
  captions: ["M3.5 5h17v14h-17z", "M7 12h4 M13 12h4 M7 15.5h7"],
  templates: ["M4 4h7v16H4z M14 4h6v7h-6z M14 14h6v6h-6z"],
  clean: ["M5 19l6.5-6.5 M13 4l7 7-6 6-7-7z", "M17.5 2.5v3 M21.5 6h-3"],
  go: ["M4 12h15 M13 6l6 6-6 6"],
};
export function drawIcon(g, name, x, y, s, color, w = 1.7) {
  g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round";
  (ICONS[name] || []).forEach((d) => g.stroke(new Path2D(d))); if (name === "colour") { g.fillStyle = color; g.fill(new Path2D(ICONS.colour[0])); } g.restore();
}
export const FONT = "'Lumio Sans', Inter, system-ui, sans-serif";

// the print on top of a key: icon in the corner, word at the bottom, like a real console
export function legend(THREE, { icon, text, ink = "#f4f2ea", bg = "#1b1b19", w = 1, d = 1, big = false, px = 256 }) {
  const c = document.createElement("canvas"); c.width = Math.round(px * w); c.height = Math.round(px * d); const g = c.getContext("2d"), W = c.width, H = c.height, m = Math.min(W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const paint = () => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textBaseline = "alphabetic";
    if (big) { drawIcon(g, icon, m * 0.27, m * 0.29, m * 0.3, ink, 1.6); g.font = `${bg === "#1b1b19" ? 600 : 700} ${m * 0.125}px ${FONT}`; const L = text.split("|"); L.forEach((l, i) => g.fillText(l, m * 0.13, H - m * 0.14 - (L.length - 1 - i) * m * 0.145)); }
    else if (w > 1.4) { g.font = `650 ${m * 0.27}px ${FONT}`; const tw = g.measureText(text).width; g.fillText(text, (W - tw) / 2 - m * 0.16, H / 2 + m * 0.095); drawIcon(g, icon, (W + tw) / 2 + m * 0.06, H / 2, m * 0.3, ink, 2.1); }
    else { drawIcon(g, icon, W / 2, H * 0.4, m * 0.42, ink, 1.8); g.font = `${bg === "#1b1b19" ? 600 : 750} ${m * 0.135}px ${FONT}`; g.textAlign = "center"; g.fillText(text, W / 2, H * 0.83); g.textAlign = "left"; } t.needsUpdate = true; };
  paint(); document.fonts?.ready.then(paint); return t;
}
// one key: a rounded cap with a dished top that carries the print. Returns a group; `cap` is what moves.
export function makeKey(THREE, RoundedBox, { w = 1, d = 1, h = 0.36, color = INK, r = 0.1, map, rough = 0.42 }) {
  const grp = new THREE.Group(), cap = new THREE.Group(), body = new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const box = new THREE.Mesh(new RoundedBox(w, h, d, 5, r), body); cap.add(box);
  const top = new THREE.MeshPhysicalMaterial({ map, roughness: rough + 0.06, clearcoat: 0.3, clearcoatRoughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
  const face = new THREE.Mesh(plate(THREE, w - r * 1.5, d - r * 1.5, r * 0.7), top); face.rotation.x = -Math.PI / 2; face.position.y = h / 2 + 0.002; cap.add(face); grp.add(cap);
  grp.userData = { cap, box, face, body, top, down: 0, want: 0 }; box.userData.key = face.userData.key = grp; return grp;
}
// flat rounded rectangle with proper uv
export function plate(THREE, w, h, r = 0.1) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g;
}
// soft contact shadow: a radial picture on a plane, cheaper and smoother than shadow maps on phones
export function shadow(THREE, w, h, a = 0.7) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.55, `rgba(0,0,0,${a * 0.45})`); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m;
}
export function disposeAll(root) { root.traverse((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { for (const k of ["map", "emissiveMap", "alphaMap"]) m[k]?.dispose?.(); m.dispose?.(); } }); }
