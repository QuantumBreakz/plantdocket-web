/**
 * Web session-database migrator. Same rules as plantdocket-backend cmd/migrator:
 * environment marker first, advisory lock, ordered files, no editing applied files.
 *   PD_WEB_MIGRATE_URL=... PD_ENVIRONMENT=dev PD_INSTALLATION_ID=local-dev pnpm db:migrate
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing ${name}`);
  return v;
}

const dir = join(import.meta.dirname, "../migrations");
const client = new pg.Client({ connectionString: need("PD_WEB_MIGRATE_URL") });
await client.connect();
try {
  const { rows } = await client.query("SELECT environment, installation_id FROM pd_meta.environment");
  if (rows[0]?.environment !== need("PD_ENVIRONMENT") || rows[0]?.installation_id !== need("PD_INSTALLATION_ID")) {
    throw new Error(`environment marker mismatch (found ${rows[0]?.environment ?? "none"})`);
  }
  await client.query("SELECT pg_advisory_lock(hashtext('pd_migrate_web'))");
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const applied = new Map(
    (await client.query<{ name: string; sha256: string }>("SELECT name, sha256 FROM schema_migrations")).rows.map((r) => [r.name, r.sha256]),
  );
  for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = await readFile(join(dir, name), "utf8");
    const sha = createHash("sha256").update(sql).digest("hex");
    if (applied.get(name) === sha) continue;
    if (applied.has(name)) throw new Error(`${name} changed after it was applied`);
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (name, sha256) VALUES ($1, $2)", [name, sha]);
    await client.query("COMMIT");
    console.log(JSON.stringify({ service: "web", migration: name, result: "applied" }));
  }
  console.log(JSON.stringify({ service: "web", result: "up_to_date" }));
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(JSON.stringify({ service: "web", result: "failed", error: (err as Error).message }));
  process.exitCode = 1;
} finally {
  await client.end();
}
