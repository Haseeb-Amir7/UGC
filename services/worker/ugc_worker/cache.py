"""Content-addressed step cache. Same inputs + same model + same params = reuse the file."""
import hashlib
import json
from pathlib import Path
from . import config


def key(step, **parts):
    blob = json.dumps({"step": step, **parts}, sort_keys=True, default=str).encode()
    return f"{step}-{hashlib.sha256(blob).hexdigest()[:24]}"


def file_hash(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:24]


def get(conn, k):
    row = conn.execute("SELECT * FROM assets WHERE hash=%s", (k,)).fetchone()
    if not row:
        return None
    if row["path"] and not (config.STORAGE_DIR / row["path"]).exists():
        return None                                     # file vanished: recompute
    return row


def put(conn, k, kind, path=None, meta=None):
    conn.execute(
        "INSERT INTO assets (hash, kind, path, meta) VALUES (%s,%s,%s,%s) "
        "ON CONFLICT (hash) DO UPDATE SET path=EXCLUDED.path, meta=EXCLUDED.meta",
        (k, kind, str(path) if path else None, json.dumps(meta or {})))


def rel(p):
    return str(Path(p).resolve().relative_to(config.STORAGE_DIR))


def abs_path(rel_path):
    return config.STORAGE_DIR / rel_path
