import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const [ad] = await query(
    `SELECT a.*, row_to_json(p) AS product FROM ads a JOIN products p ON p.id = a.product_id WHERE a.id=$1`, [id]);
  if (!ad) return NextResponse.json({ error: "not found" }, { status: 404 });
  const scenes = await query("SELECT * FROM scenes WHERE ad_id=$1 ORDER BY idx", [id]);
  const [job] = await query("SELECT * FROM jobs WHERE ad_id=$1 ORDER BY created_at DESC LIMIT 1", [id]);
  const events = job ? await query("SELECT id, status, message, data, created_at FROM job_events WHERE job_id=$1 ORDER BY id", [job.id]) : [];
  const usage = job ? await query("SELECT engine, provider, model, status, error_code, latency_ms FROM provider_usage WHERE job_id=$1 ORDER BY id", [job.id]) : [];
  return NextResponse.json({ ad, scenes, job, events, usage });
}
