import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { signedIn, sql } from "./helpers";

// F03 browser journeys. Without R2 credentials only the "storage not configured" path can run;
// set PD_TEST_R2=1 once plantdocket-backend has PD_S3_* and the bucket CORS rule (pnpm r2:cors).
const R2 = process.env.PD_TEST_R2 === "1";
const dir = join(process.cwd(), "test-results", "upload-fixtures");

function fixture(name: string, bytes: number): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  const chunk = randomBytes(1024 * 1024);
  const buf = Buffer.alloc(bytes);
  for (let off = 0; off < bytes; off += chunk.length) chunk.copy(buf, off, 0, Math.min(chunk.length, bytes - off));
  writeFileSync(path, buf);
  return path;
}

async function openPanels(page: Page) {
  await page.getByRole("link", { name: /Plant North/ }).click();
  await page.getByRole("link", { name: /Panel Drawings/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel Drawings" })).toBeVisible();
}

test("viewers get no upload control; contributors do", async ({ page, browser }) => {
  await signedIn(page, "reader");
  await openPanels(page);
  await expect(page.getByRole("heading", { name: "Upload a document" })).toHaveCount(0);
  const eng = await browser.newPage();
  await signedIn(eng, "engineer");
  await openPanels(eng);
  await expect(eng.getByRole("heading", { name: "Upload a document" })).toBeVisible();
  await eng.close();
});

test("without storage configured the upload fails clearly and reserves nothing", async ({ page }) => {
  test.skip(R2, "storage is configured");
  const name = `no-storage-${Date.now()}.bin`;
  await signedIn(page, "engineer");
  await openPanels(page);
  await page.getByLabel("Choose a file (up to 500 MB)").setInputFiles(fixture(name, 2 * 1024 * 1024));
  await expect(page.getByRole("alert").filter({ hasText: "File storage is not configured" })).toBeVisible();
  const rows = await sql("library", "SELECT 1 FROM nodes WHERE name = $1", [name]);
  expect(rows).toHaveLength(0);
});

test("F03-A01 (browser leg): upload, pause, reload, reselect and resume to scan-pending", async ({ page }) => {
  test.skip(!R2, "needs the R2 bucket (PD_TEST_R2=1)");
  test.setTimeout(10 * 60_000);
  const name = `resume-${Date.now()}.bin`;
  const path = fixture(name, 60 * 1024 * 1024); // 4 parts
  await signedIn(page, "engineer");
  await openPanels(page);
  await page.getByLabel("Choose a file (up to 500 MB)").setInputFiles(path);
  await expect(page.getByText(/Uploading .*: [1-9]\d?%/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText(/Paused/)).toBeVisible();
  await page.reload();
  await page.getByLabel(`Resume ${name}`).setInputFiles(path);
  await expect(page.getByRole("status").filter({ hasText: "waiting for the malware scan" })).toBeVisible({ timeout: 5 * 60_000 });
  await expect(page.getByRole("cell", { name })).toBeVisible();
  const rows = await sql<{ state: string }>("library", "SELECT r.state FROM revisions r JOIN nodes n ON n.id = r.document_id WHERE n.name = $1", [name]);
  expect(rows.map((r) => r.state)).toEqual(["pending_registration"]);
});

test("reselecting a different file cannot resume someone else's bytes", async ({ page }) => {
  test.skip(!R2, "needs the R2 bucket (PD_TEST_R2=1)");
  const name = `mismatch-${Date.now()}.bin`;
  const path = fixture(name, 40 * 1024 * 1024);
  await signedIn(page, "engineer");
  await openPanels(page);
  await page.getByLabel("Choose a file (up to 500 MB)").setInputFiles(path);
  await expect(page.getByText(/Uploading/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Pause" }).click();
  await page.reload();
  await page.getByLabel(`Resume ${name}`).setInputFiles(fixture(`other-${name}`, 40 * 1024 * 1024));
  await expect(page.getByRole("alert").filter({ hasText: "content differs" })).toBeVisible();
});

test("F03-A01: three 500 MB uploads in parallel browser sessions", async ({ browser }) => {
  test.skip(!R2, "needs the R2 bucket (PD_TEST_R2=1)");
  test.setTimeout(60 * 60_000);
  const runs = await Promise.all(
    ["a", "b", "c"].map(async (n) => {
      const page = await browser.newPage();
      const name = `big-${n}-${Date.now()}.bin`;
      await signedIn(page, "engineer");
      await openPanels(page);
      const started = Date.now();
      await page.getByLabel("Choose a file (up to 500 MB)").setInputFiles(fixture(name, 500_000_000));
      await expect(page.getByRole("status").filter({ hasText: "waiting for the malware scan" })).toBeVisible({ timeout: 55 * 60_000 });
      await page.close();
      return { name, seconds: (Date.now() - started) / 1000 };
    }),
  );
  console.log(JSON.stringify({ case_id: "F03-A01", bytes: 500_000_000, concurrency: 3, runs }));
});

test("F03-A11: a page on an unapproved origin cannot use a signed part URL", async ({ page }) => {
  test.skip(!R2, "needs the R2 bucket and its CORS rule (PD_TEST_R2=1)");
  await signedIn(page, "engineer");
  const ws = (await (await page.request.get("/api/v1/me")).json()).memberships.find((m: { workspaceName: string }) => m.workspaceName === "Plant North").workspaceId;
  const folder = (await sql<{ id: string }>("library", "SELECT id FROM nodes WHERE workspace_id = $1 AND name = 'Panel Drawings'", [ws]))[0]!.id;
  const csrf = await page.locator('input[name="csrf"]').first().inputValue();
  const headers = { origin: "http://localhost:3000", "x-csrf-token": csrf };
  const session = await (
    await page.request.post(`/api/v1/workspaces/${ws}/uploads`, {
      headers: { ...headers, "idempotency-key": `cors-${Date.now()}` },
      data: { folderId: folder, name: `cors-${Date.now()}.bin`, byteSize: 10, sha256: "0".repeat(64) },
    })
  ).json();
  const signed = await (await page.request.post(`/api/v1/uploads/${session.uploadId}/parts:sign`, { headers, data: { partNumbers: [1] } })).json();
  const url = signed.parts[0].url as string;

  // Approved origin: the PUT works and the ETag receipt is readable.
  await page.goto("/");
  const approved = await page.evaluate(async (u) => (await fetch(u, { method: "PUT", body: "0123456789" })).headers.get("ETag"), url);
  expect(approved).toBeTruthy();
  // Unapproved origin (127.0.0.1 is a different origin than localhost): CORS blocks the response.
  await page.goto("http://127.0.0.1:3000/login");
  const blocked = await page.evaluate(async (u) => {
    try {
      await fetch(u, { method: "PUT", body: "0123456789" });
      return "readable";
    } catch {
      return "blocked";
    }
  }, url);
  expect(blocked).toBe("blocked");
  await page.request.delete(`/api/v1/uploads/${session.uploadId}`, { headers });
});
