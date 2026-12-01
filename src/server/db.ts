import "server-only";
import pg from "pg";
import { config } from "./config";

const g = globalThis as unknown as { pdWebPool?: pg.Pool; pdMarkerChecked?: boolean };

/** Session database pool. Verifies the environment marker once before first use. */
export async function db(): Promise<pg.Pool> {
  const c = config();
  g.pdWebPool ??= new pg.Pool({ connectionString: c.dbUrl, max: 10 });
  if (!g.pdMarkerChecked) {
    const { rows } = await g.pdWebPool.query("SELECT environment, installation_id FROM pd_meta.environment");
    if (rows[0]?.environment !== c.environment || rows[0]?.installation_id !== c.installationId) {
      throw new Error("web database environment marker mismatch");
    }
    g.pdMarkerChecked = true;
  }
  return g.pdWebPool;
}
