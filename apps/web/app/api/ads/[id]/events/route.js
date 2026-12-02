import { pool } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events: streams real job_events rows as the worker writes them.
export async function GET(req, { params }) {
  const { id } = await params;
  const encoder = new TextEncoder();
  let closed = false;
  req.signal.addEventListener("abort", () => { closed = true; });

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event, data) => controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      let lastId = Number(new URL(req.url).searchParams.get("after") || 0);
      let jobId = null;
      const started = Date.now();
      while (!closed && Date.now() - started < 15 * 60 * 1000) {
        const { rows: [job] } = await pool.query(
          "SELECT id, status, detail FROM jobs WHERE ad_id=$1 ORDER BY created_at DESC LIMIT 1", [id]);
        if (!job) { send("error", { error: "not found" }); break; }
        if (jobId && job.id !== jobId) lastId = 0;
        jobId = job.id;
        const { rows } = await pool.query(
          "SELECT id, status, message, data, created_at FROM job_events WHERE job_id=$1 AND id>$2 ORDER BY id", [job.id, lastId]);
        for (const r of rows) { send("event", r); lastId = Number(r.id); }
        if (job.status === "completed" || job.status === "failed") { send("done", { status: job.status }); break; }
        send("ping", { status: job.status });
        await new Promise((r) => setTimeout(r, 800));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
