import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { STORAGE_DIR } from "@/lib/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TYPES = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".wav": "audio/wav", ".ass": "text/plain; charset=utf-8" };

// Serves storage files with HTTP Range support (needed for video seeking).
export async function GET(req, { params }) {
  const { path: parts } = await params;
  const rel = parts.map(decodeURIComponent).join("/");
  const abs = path.resolve(STORAGE_DIR, rel);
  if (!abs.startsWith(STORAGE_DIR + path.sep)) return new Response("forbidden", { status: 403 });
  let stat;
  try { stat = fs.statSync(abs); } catch { return new Response("not found", { status: 404 }); }
  if (!stat.isFile()) return new Response("not found", { status: 404 });
  const type = TYPES[path.extname(abs).toLowerCase()] || "application/octet-stream";
  const headers = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=60" };
  if (new URL(req.url).searchParams.get("download")) headers["Content-Disposition"] = `attachment; filename="${path.basename(abs)}"`;
  const range = req.headers.get("range");
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    let start = m && m[1] ? Number(m[1]) : 0;
    let end = m && m[2] ? Number(m[2]) : stat.size - 1;
    if (m && !m[1] && m[2]) { start = stat.size - Number(m[2]); end = stat.size - 1; }
    if (start >= stat.size || end >= stat.size || start > end)
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(abs, { start, end })), {
      status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(abs)), { headers: { ...headers, "Content-Length": String(stat.size) } });
}
