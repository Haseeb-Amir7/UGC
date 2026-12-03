import json
import psycopg
from psycopg.rows import dict_row
from . import config


def connect():
    return psycopg.connect(config.DATABASE_URL, row_factory=dict_row, autocommit=True, client_encoding="utf8")


def apply_schema(conn):
    sql = (config.ROOT / "db" / "schema.sql").read_text()
    conn.execute(sql)


class Events:
    """Writes real status transitions. The UI only ever shows what is written here."""

    def __init__(self, conn, job_id, ad_id):
        self.conn, self.job_id, self.ad_id = conn, job_id, ad_id

    def status(self, status, message, data=None):
        self.conn.execute(
            "UPDATE jobs SET status=%s, detail=%s, updated_at=now() WHERE id=%s",
            (status, message, self.job_id))
        self.conn.execute("UPDATE ads SET status=%s, updated_at=now() WHERE id=%s", (status, self.ad_id))
        self.log(status, message, data)

    def log(self, status, message, data=None):
        self.conn.execute(
            "INSERT INTO job_events (job_id, status, message, data) VALUES (%s,%s,%s,%s)",
            (self.job_id, status, message, json.dumps(data) if data is not None else None))
        self.conn.execute("SELECT pg_notify('job_events', %s)", (str(self.job_id),))

    def usage(self, engine, provider, model, status, latency_ms=None, error_code=None, meta=None):
        self.conn.execute(
            "INSERT INTO provider_usage (job_id, engine, provider, model, status, error_code, latency_ms, meta) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
            (self.job_id, engine, provider, model, status, error_code, latency_ms,
             json.dumps(meta) if meta else None))
