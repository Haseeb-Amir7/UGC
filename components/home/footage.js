// Small pictures and clips for the home page, all served from this site: one sheet with sixteen
// pictures, and three seconds of each clip. Kept apart from the editor so the opening loads fast.
export const SHOTS = ["coat", "steps", "board", "shoes", "colour", "unbox"].map((id, cell) => ({ id, cell, src: `/home/${id}.mp4` }));
export const SHEET = "/home/atlas.webp", SHEET2 = "/home/atlas2.webp", CW = 240, CH = 426;
const sheets = {};
export const sheet = (u = SHEET) => (sheets[u] ||= new Promise((ok) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => ok(null); i.src = u; }));
export const cell = (img, i, cols = 4) => { const c = document.createElement("canvas"); c.width = CW; c.height = CH; c.getContext("2d").drawImage(img, (i % cols) * CW, Math.floor(i / cols) * CH, CW, CH, 0, 0, CW, CH); return c; };
export const picture = (img, i, id) => { const el = cell(img, i); return { id: id || `p${i}`, kind: "photo", el, still: el, w: CW, h: CH, dur: 3.1, start: 0 }; };
let st = null; const vids = {};
// a still of every clip, ready as soon as the sheet is here; the moving clips replace them one by one
export const stills = () => (st ||= sheet().then((img) => (img ? new Map(SHOTS.map((s) => [s.id, { ...picture(img, s.cell, s.id), src: s.src }])) : new Map())));
export const clip = (id) => (vids[id] ||= import("@/lib/templates/media").then(({ openVideo }) => openVideo(`/home/${id}.mp4`)).then(async (m) => { const s = (await stills()).get(id)?.still; return { ...m, id, src: `/home/${id}.mp4`, still: s }; }).catch(() => null));
