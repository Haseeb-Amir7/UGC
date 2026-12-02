"""Worker loop: claims queued jobs from Postgres (FOR UPDATE SKIP LOCKED), runs the pipeline.

Usage: python -m ugc_worker.main            # run forever
       python -m ugc_worker.main --once     # process one job and exit (tests)
"""
import argparse
import gc
import select
import threading
import sys
import time
import traceback
from . import config, db, pipeline
from .db import Events

CLAIM = """
UPDATE jobs SET status='analyzing_product', locked_by=%s, locked_at=now(), attempts=attempts+1, updated_at=now()
WHERE id = (SELECT id FROM jobs WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
RETURNING *"""


STALE_SECONDS = 120          # no heartbeat for this long = the worker died
MAX_ATTEMPTS = 3


def recover_stale(conn):
    """Jobs whose worker stopped heartbeating (crash, OOM kill) go back to the queue, up to MAX_ATTEMPTS."""
    rows = conn.execute(
        "UPDATE jobs SET status = CASE WHEN attempts >= %s THEN 'failed' ELSE 'queued' END, locked_by=NULL, "
        "detail = CASE WHEN attempts >= %s THEN 'Worker stopped responding too many times' "
        "ELSE 'Re-queued: previous worker stopped responding' END, updated_at=now() "
        "WHERE status NOT IN ('queued','completed','failed') AND locked_at < now() - make_interval(secs => %s) "
        "RETURNING id, ad_id, status, detail", (MAX_ATTEMPTS, MAX_ATTEMPTS, STALE_SECONDS)).fetchall()
    for r in rows:
        conn.execute("INSERT INTO job_events (job_id, status, message) VALUES (%s,%s,%s)", (r["id"], r["status"], r["detail"]))
        conn.execute("UPDATE ads SET status=%s WHERE id=%s", (r["status"], r["ad_id"]))
    return len(rows)


class Heartbeat(threading.Thread):
    """Refreshes jobs.locked_at while a job runs, including long silent provider waits."""

    def __init__(self, job_id):
        super().__init__(daemon=True)
        self.job_id, self.stop = job_id, threading.Event()

    def run(self):
        conn = db.connect()
        while not self.stop.wait(20):
            conn.execute("UPDATE jobs SET locked_at=now() WHERE id=%s AND locked_by=%s", (self.job_id, config.WORKER_ID))
        conn.close()


def process_one(conn):
    job = conn.execute(CLAIM, (config.WORKER_ID,)).fetchone()
    if not job:
        return False
    ev = Events(conn, job["id"], job["ad_id"])
    ev.log("analyzing_product", f"Picked up by {config.WORKER_ID} (attempt {job['attempts']})")
    hb = Heartbeat(job["id"])
    hb.start()
    try:
        pipeline.run(conn, job)
        conn.execute("UPDATE jobs SET finished_at=now() WHERE id=%s", (job["id"],))
    except Exception as e:
        msg = str(e) if isinstance(e, pipeline.JobError) else f"{type(e).__name__}: {e}"
        traceback.print_exc()
        conn.execute("UPDATE ads SET error=%s WHERE id=%s", (msg[:1000], job["ad_id"]))
        ev.status("failed", msg[:1000])
        conn.execute("UPDATE jobs SET finished_at=now() WHERE id=%s", (job["id"],))
    finally:
        hb.stop.set()
        gc.collect()
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true")
    args = ap.parse_args()
    conn = db.connect()
    db.apply_schema(conn)
    n = recover_stale(conn)
    print(f"[{config.WORKER_ID}] ready. storage={config.STORAGE_DIR} recovered={n}", flush=True)
    if args.once:
        process_one(conn)
        return
    listen = db.connect()
    listen.execute("LISTEN jobs")
    while True:
        try:
            recover_stale(conn)
            while process_one(conn):
                pass
            # sleep until a new job is announced (or 5s, as a safety poll)
            if select.select([listen.fileno()], [], [], 5) != ([], [], []):
                for _ in listen.notifies(timeout=0):
                    pass
        except KeyboardInterrupt:
            sys.exit(0)
        except Exception:
            traceback.print_exc()
            time.sleep(3)
            conn = db.connect()


if __name__ == "__main__":
    main()
