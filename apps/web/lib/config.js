import fs from "node:fs";
import path from "node:path";

// Repo root .env is shared by the web app and the Python worker.
const ROOT = path.resolve(process.cwd(), "../..");
const envFile = path.join(ROOT, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export const DATABASE_URL = process.env.DATABASE_URL || "postgresql://ugc:ugc@localhost:5432/ugc";
export const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || path.join(ROOT, "storage"));
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const ROOT_DIR = ROOT;
