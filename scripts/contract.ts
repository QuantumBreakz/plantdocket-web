/**
 * Pin the backend's public OpenAPI contract and generate typed consumers.
 *   pnpm contract:sync [path-to-openapi.yaml]   copy, lock (version + sha256), generate types
 *   pnpm contract:check                         CI: lock matches the copy and generated types are current
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const spec = join(root, "contracts/openapi.yaml");
const lock = join(root, "contracts/openapi.lock");
const generated = join(root, "src/generated/plantdocket-api.ts");
const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");

function generate(): string {
  return execFileSync(join(root, "node_modules/.bin/openapi-typescript"), [spec], { encoding: "utf8" });
}

const mode = process.argv[2];
if (mode === "sync") {
  const source = process.argv[3] ?? join(root, "../plantdocket-backend/contracts/public/openapi.yaml");
  const text = readFileSync(source, "utf8");
  writeFileSync(spec, text);
  const version = /^\s{2}version:\s*([\w.-]+)/m.exec(text)?.[1] ?? "unknown";
  writeFileSync(lock, JSON.stringify({ version, sha256: sha256(text) }, null, 2) + "\n");
  writeFileSync(generated, generate());
  console.log(`pinned contract ${version} ${sha256(text).slice(0, 12)}`);
} else if (mode === "check") {
  const { sha256: pinned } = JSON.parse(readFileSync(lock, "utf8")) as { sha256: string };
  if (sha256(readFileSync(spec)) !== pinned) throw new Error("contracts/openapi.yaml does not match openapi.lock");
  if (generate() !== readFileSync(generated, "utf8")) throw new Error("generated types are stale: run pnpm contract:sync");
  console.log("contract ok");
} else {
  console.error("usage: contract.ts sync [source] | check");
  process.exit(2);
}
