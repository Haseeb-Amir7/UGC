// Work saved in this browser (IndexedDB). When somebody is signed in it is also kept in their account.
const DB = "ugc-ad-studio", STORE = "ads";
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => {
      for (const name of [STORE, "projects", "handoff"]) if (!r.result.objectStoreNames.contains(name)) r.result.createObjectStore(name, { keyPath: "id" });
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); });
}
const own = async (x) => { try { const { who } = await import("./account"); const u = who().user; if (u) x.owner = u.id; } catch { /* guest */ } return x; };
const cloud = (fn, ...a) => import("./cloud").then((m) => m[fn](...a)).catch(() => {}); // never blocks or breaks the local save
export const putAd = (ad) => tx("readwrite", (s) => s.put(ad));
export const saveAd = async (ad) => { const r = await putAd(await own(ad)); cloud("pushAd", ad); return r; };
export const deleteAd = async (id) => { const r = await tx("readwrite", (s) => s.delete(id)); cloud("remove", id); return r; };
export async function listAds() {
  const db = await open();
  return new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).getAll(); r.onsuccess = () => res(r.result.sort((a, b) => b.createdAt - a.createdAt)); r.onerror = () => rej(r.error); });
}

// Photoshoot projects and the photo hand-off from the photoshoot page to the video studio.
async function store(name, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(name, mode); const r = fn(t.objectStore(name)); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); });
}
export const putProject = (p) => store("projects", "readwrite", (s) => s.put(p));
export const saveProject = async (p) => { const r = await putProject(await own(p)); cloud("pushProject", p); return r; };
export const deleteProject = async (id) => { const r = await store("projects", "readwrite", (s) => s.delete(id)); cloud("remove", id); return r; };
export const listProjects = async () => ((await store("projects", "readonly", (s) => s.getAll())) || []).sort((a, b) => b.updatedAt - a.updatedAt);
export const setHandoff = (h, key = "photos") => store("handoff", "readwrite", (s) => s.put({ ...h, id: key, at: Date.now() }));
export const takeHandoff = async (key = "photos") => { const h = await store("handoff", "readonly", (s) => s.get(key)); if (h) await store("handoff", "readwrite", (s) => s.delete(key)); return h; };
