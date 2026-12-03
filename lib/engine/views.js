// Asks the server to generate another angle of the product from the real front photo.
import { canvasOf } from "./image";

export async function viewInput(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, 504 / Math.max(bmp.width, bmp.height));
  const c = canvasOf(Math.round(bmp.width * s), Math.round(bmp.height * s));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ececec"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c.convertToBlob ? c.convertToBlob({ type: "image/png" }) : new Promise((r) => c.toBlob(r, "image/png"));
}

export async function generateView(file, angle, accessCode) {
  const fd = new FormData();
  fd.set("image", await viewInput(file), "product.png");
  fd.set("angle", angle);
  const r = await fetch("/api/views", { method: "POST", body: fd, headers: accessCode ? { "x-access-code": accessCode } : {} });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code; throw e; }
  return { blob: await r.blob(), model: r.headers.get("X-View-Model") || "cloudflare" };
}
