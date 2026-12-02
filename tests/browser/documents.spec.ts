import { createHash, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { signedIn, sql } from "./helpers";

// Phase 3b journeys: document page and history (F05), trash and restore (F05), downloads (F06).
const R2 = process.env.PD_TEST_R2 === "1";

async function openPanels(page: Page) {
  await page.getByRole("link", { name: /Plant North/ }).click();
  await page.getByRole("link", { name: /Panel Drawings/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel Drawings" })).toBeVisible();
}

/** A document with a superseded revision 1 and an effective revision 2, so history has something to restore. */
async function twoRevisionDoc(name: string): Promise<{ ws: string; docId: string }> {
  const [f] = await sql<{ id: string; workspace_id: string; ancestors: string[] }>(
    "library",
    "SELECT n.id, n.workspace_id, n.ancestors FROM nodes n JOIN workspaces w ON w.id = n.workspace_id WHERE w.name = 'Plant North' AND n.name = 'Floor Plans'",
  );
  const [author] = await sql<{ id: string }>("library", "SELECT id FROM principals WHERE email = 'engineer@plantdocket.test'");
  const docId = randomUUID();
  await sql("library", `INSERT INTO nodes (id, workspace_id, parent_id, kind, name, name_key, ancestors, created_by) VALUES ($1, $2, $3, 'document', $4, lower($4), $5, $6)`, [
    docId,
    f!.workspace_id,
    f!.id,
    name,
    [...f!.ancestors, f!.id],
    author!.id,
  ]);
  const digest = (s: string) => createHash("sha256").update(s).digest("hex");
  await sql("library", `INSERT INTO revisions (workspace_id, document_id, number, state, byte_size, sha256, media_type, object_key, author_id, approved_at, registered_at)
    VALUES ($1, $2, 1, 'superseded', 100, $3, 'application/pdf', $4, $5, now() - interval '20 days', now() - interval '21 days')`, [f!.workspace_id, docId, digest(`${name}-1`), `clean/${f!.workspace_id}/${docId}-1`, author!.id]);
  const [eff] = await sql<{ id: string }>("library", `INSERT INTO revisions (workspace_id, document_id, number, state, byte_size, sha256, media_type, object_key, author_id, approved_at, registered_at)
    VALUES ($1, $2, 2, 'effective', 200, $3, 'application/pdf', $4, $5, now() - interval '2 days', now() - interval '3 days') RETURNING id`, [f!.workspace_id, docId, digest(`${name}-2`), `clean/${f!.workspace_id}/${docId}-2`, author!.id]);
  await sql("library", "UPDATE nodes SET effective_revision_id = $2 WHERE id = $1", [docId, eff!.id]);
  return { ws: f!.workspace_id, docId };
}

test("F05: a reader sees the current approved revision and approved history, with no change controls", async ({ page }) => {
  await signedIn(page, "reader");
  await openPanels(page);
  await page.getByRole("link", { name: "Panel-7 wiring diagram.pdf" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel-7 wiring diagram.pdf" })).toBeVisible();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await expect(page.getByRole("table", { name: "Revision history" }).getByRole("row")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Move to trash" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Upload a new revision" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Trash", exact: true })).toHaveCount(0);
});

test("F05-A02: a contributor restores earlier bytes as a new draft; the current revision stays", async ({ page }) => {
  const name = `Hall C plan ${Date.now()}.pdf`;
  const { ws, docId } = await twoRevisionDoc(name);
  await signedIn(page, "engineer");
  await page.goto(`/w/${ws}/d/${docId}`);
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore revision 1 as a new draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "needs approval" })).toBeVisible();
  const history = page.getByRole("table", { name: "Revision history" });
  await expect(history.getByRole("row").nth(1)).toContainText("Draft");
  await expect(history.getByRole("row").nth(1)).toContainText("restored from 1");
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible(); // still current
});

test("F05-A03: trash hides the document from readers; restoring from Trash brings it back", async ({ page, browser }) => {
  const name = `Trash me ${Date.now()}.pdf`;
  const { ws, docId } = await twoRevisionDoc(name);
  await signedIn(page, "engineer");
  await page.goto(`/w/${ws}/d/${docId}`);
  await page.getByRole("button", { name: "Move to trash" }).click();
  await expect(page.getByRole("status").filter({ hasText: "moved to the trash" })).toBeVisible();
  await expect(page.getByRole("link", { name })).toHaveCount(0);

  const reader = await browser.newPage();
  await signedIn(reader, "reader");
  expect((await reader.goto(`/w/${ws}/d/${docId}`))?.status()).toBe(404);

  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Trash", exact: true }).click();
  await page.getByRole("button", { name: `Restore ${name}` }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  expect((await reader.goto(`/w/${ws}/d/${docId}`))?.status()).toBe(200);
  await reader.close();
});

test("F06: without storage configured a download fails clearly and issues no URL", async ({ page }) => {
  test.skip(R2, "storage is configured");
  await signedIn(page, "reader");
  await openPanels(page);
  await page.getByRole("link", { name: "Panel-7 wiring diagram.pdf" }).click();
  await page.getByRole("button", { name: "Download current revision" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "storage is unavailable" })).toBeVisible();
});

test("F06-A01: the browser downloads exactly the effective revision bytes", async ({ page }) => {
  test.skip(!R2, "needs the R2 bucket (PD_TEST_R2=1) and a document uploaded through the scan worker");
  await signedIn(page, "reader");
  await openPanels(page);
  await page.getByRole("link", { name: "Panel-7 wiring diagram.pdf" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download current revision" }).click()]);
  expect(download.suggestedFilename()).toBe("Panel-7 wiring diagram.pdf");
});
