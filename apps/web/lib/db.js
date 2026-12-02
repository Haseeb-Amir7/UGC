import pg from "pg";
import { DATABASE_URL } from "./config";

const g = globalThis;
export const pool = g.__ugcPool || new pg.Pool({ connectionString: DATABASE_URL, max: 8 });
if (!g.__ugcPool) g.__ugcPool = pool;

export async function query(text, params) {
  const res = await pool.query(text, params);
  return res.rows;
}

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
