import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { query, tx } from "@/lib/db";
import { STORAGE_DIR, MAX_UPLOAD_BYTES } from "@/lib/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const LANGS = ["en", "ur", "hi"];
const DURS = [5, 8, 10];
const ASPECTS = ["9:16", "16:9", "1:1"];
const PREFS = ["fast", "balanced", "best"];
const ANGLES = ["first_impression", "problem_solution", "benefit_focus", "demo", "lifestyle", "unboxing", "premium"];

function bad(msg, status = 400) {
  return NextResponse.json({ error: msg }, { status });
}

// Magic-byte check: the declared MIME type alone is not trusted.
function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export async function GET() {
  const rows = await query(
    `SELECT a.id, a.language, a.duration_s, a.aspect, a.preference, a.status, a.error, a.created_at, a.updated_at,
            a.output_path, a.output_meta->>'poster' AS poster, p.name AS product_name, p.id AS product_id,
            (SELECT detail FROM jobs j WHERE j.ad_id = a.id ORDER BY created_at DESC LIMIT 1) AS detail
     FROM ads a JOIN products p ON p.id = a.product_id ORDER BY a.created_at DESC LIMIT 60`);
  return NextResponse.json({ ads: rows });
}

export async function POST(req) {
  let form;
  try {
    form = await req.formData();
  } catch {
    return bad("Expected multipart/form-data");
  }
  const language = String(form.get("language") || "en");
  const duration = Number(form.get("duration") || 10);
  const aspect = String(form.get("aspect") || "9:16");
  const preference = String(form.get("preference") || "balanced");
  const direction = String(form.get("direction") || "") || null;
  const cta = String(form.get("cta") || "").trim().slice(0, 60) || null;
  if (!LANGS.includes(language)) return bad("language must be en, ur or hi");
  if (!DURS.includes(duration)) return bad("duration must be 5, 8 or 10");
  if (!ASPECTS.includes(aspect)) return bad("aspect must be 9:16, 16:9 or 1:1");
  if (!PREFS.includes(preference)) return bad("preference must be fast, balanced or best");
  if (direction && !ANGLES.includes(direction)) return bad("unknown direction");

  let productId = String(form.get("product_id") || "") || null;
  const files = form.getAll("images").filter((f) => f && typeof f === "object" && f.size > 0);

  if (!productId) {
    const name = String(form.get("name") || "").trim().slice(0, 80);
    const description = String(form.get("description") || "").trim().slice(0, 1200);
    const url = String(form.get("url") || "").trim().slice(0, 500) || null;
    if (!name) return bad("Product name is required");
    if (!files.length) return bad("At least one product image is required");
    if (files.length > 5) return bad("Up to 5 images");
    const dir = crypto.randomUUID();
    const saved = [];
    for (const f of files) {
      if (f.size > MAX_UPLOAD_BYTES) return bad(`${f.name} is larger than 15 MB`);
      const buf = Buffer.from(await f.arrayBuffer());
      const type = sniff(buf);
      if (!type || !ALLOWED[type]) return bad(`${f.name} is not a JPG, PNG or WebP image`);
      const rel = path.posix.join("uploads", dir, `${saved.length}${ALLOWED[type]}`);
      await fs.mkdir(path.join(STORAGE_DIR, "uploads", dir), { recursive: true });
      await fs.writeFile(path.join(STORAGE_DIR, rel), buf);
      saved.push(rel);
    }
    const [p] = await query(
      "INSERT INTO products (name, description, url, images) VALUES ($1,$2,$3,$4) RETURNING id",
      [name, description, url, JSON.stringify(saved)]);
    productId = p.id;
  } else {
    const [p] = await query("SELECT id FROM products WHERE id=$1", [productId]);
    if (!p) return bad("product not found", 404);
  }

  const ad = await tx(async (c) => {
    const { rows: [a] } = await c.query(
      `INSERT INTO ads (product_id, language, duration_s, aspect, preference, direction, cta)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [productId, language, duration, aspect, preference, direction, cta]);
    const { rows: [j] } = await c.query("INSERT INTO jobs (ad_id) VALUES ($1) RETURNING id", [a.id]);
    await c.query("INSERT INTO job_events (job_id, status, message) VALUES ($1,'queued','Job queued')", [j.id]);
    await c.query("SELECT pg_notify('jobs', $1)", [j.id]);
    return { id: a.id, job_id: j.id, product_id: productId };
  });
  return NextResponse.json(ad, { status: 201 });
}
