import { NextResponse } from "next/server";
import { query, tx } from "@/lib/db";

export const dynamic = "force-dynamic";

// Re-queues the ad. Completed steps are reused from the content-addressed cache.
export async function POST(_req, { params }) {
  const { id } = await params;
  const [job] = await query("SELECT status FROM jobs WHERE ad_id=$1 ORDER BY created_at DESC LIMIT 1", [id]);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!["completed", "failed"].includes(job.status))
    return NextResponse.json({ error: "Job is still running" }, { status: 409 });
  const out = await tx(async (c) => {
    await c.query("UPDATE ads SET status='queued', error=NULL, updated_at=now() WHERE id=$1", [id]);
    const { rows: [j] } = await c.query("INSERT INTO jobs (ad_id, kind) VALUES ($1,'retry') RETURNING id", [id]);
    await c.query("INSERT INTO job_events (job_id, status, message) VALUES ($1,'queued','Retry queued (cached steps will be reused)')", [j.id]);
    await c.query("SELECT pg_notify('jobs', $1)", [j.id]);
    return { job_id: j.id };
  });
  return NextResponse.json(out, { status: 202 });
}
