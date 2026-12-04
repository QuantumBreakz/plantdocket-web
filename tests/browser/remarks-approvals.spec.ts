import { createHash, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signIn, signedIn, sql } from "./helpers";

// Phase 4 journeys: F11 append-only document/revision remarks, F12 multi-step approval workflow,
// reviewer queue, return with reason, final atomic release, and admin approval templates.

async function twoRevisionDoc(name: string): Promise<{ ws: string; docId: string; rev2Id: string }> {
  const [f] = await sql<{ id: string; workspace_id: string; ancestors: string[] }>(
    "library",
    "SELECT n.id, n.workspace_id, n.ancestors FROM nodes n JOIN workspaces w ON w.id = n.workspace_id WHERE w.name = 'Plant North' AND n.name = 'Floor Plans'",
  );
  const [author] = await sql<{ id: string }>("library", "SELECT id FROM principals WHERE email = 'engineer@plantdocket.test'");
  const docId = randomUUID();
  await sql(
    "library",
    `INSERT INTO nodes (id, workspace_id, parent_id, kind, name, name_key, ancestors, created_by)
     VALUES ($1, $2, $3, 'document', $4, lower($4), $5, $6)`,
    [docId, f!.workspace_id, f!.id, name, [...f!.ancestors, f!.id], author!.id],
  );
  const digest = (s: string) => createHash("sha256").update(s).digest("hex");
  await sql(
    "library",
    `INSERT INTO revisions (workspace_id, document_id, number, state, byte_size, sha256, media_type, object_key, author_id, approved_at, registered_at)
     VALUES ($1, $2, 1, 'superseded', 100, $3, 'application/pdf', $4, $5, now() - interval '20 days', now() - interval '21 days')`,
    [f!.workspace_id, docId, digest(`${name}-1`), `clean/${f!.workspace_id}/${docId}-1`, author!.id],
  );
  const [eff] = await sql<{ id: string }>(
    "library",
    `INSERT INTO revisions (workspace_id, document_id, number, state, byte_size, sha256, media_type, object_key, author_id, approved_at, registered_at)
     VALUES ($1, $2, 2, 'effective', 200, $3, 'application/pdf', $4, $5, now() - interval '2 days', now() - interval '3 days') RETURNING id`,
    [f!.workspace_id, docId, digest(`${name}-2`), `clean/${f!.workspace_id}/${docId}-2`, author!.id],
  );
  await sql("library", "UPDATE nodes SET effective_revision_id = $2 WHERE id = $1", [docId, eff!.id]);
  return { ws: f!.workspace_id, docId, rev2Id: eff!.id };
}

test("F11-A01/A05/A06: document-wide vs draft-revision remarks, linked correction as plain text, and reader privacy", async ({
  page,
  browser,
}) => {
  const name = `Remark-Test-${Date.now()}.pdf`;
  const { ws, docId } = await twoRevisionDoc(name);

  await signedIn(page, "engineer");
  await page.goto(`/w/${ws}/d/${docId}`);
  // Create draft rev 3 via restore so we have a draft revision to remark on
  await page.getByRole("button", { name: "Restore revision 1 as a new draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "needs approval" })).toBeVisible();

  // Add a document-wide remark claiming approval (F11-A06: must NOT change effective revision)
  await page.getByLabel("Scope").selectOption("document");
  await page.getByRole("textbox", { name: "Remark" }).fill("Document approved in meeting — verify effective stays Rev 2.");
  await page.getByRole("button", { name: "Add remark" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Remark recorded." })).toBeVisible();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();

  // Add a revision-bound remark on draft Rev 3 containing markup (F11-A05: plain text)
  await page.locator('select[name="scope"]').selectOption("revision");
  await page.locator('select[name="revisionId"]').selectOption({ label: "Revision 3 (draft)" });
  await page.getByRole("textbox", { name: "Remark" }).fill("Draft note <script>window.__xss=1</script> check breaker T4.");
  await page.getByRole("button", { name: "Add remark" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Remark recorded." })).toBeVisible();
  await expect(page.getByText("Draft note <script>window.__xss=1</script> check breaker T4.")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // Post a linked correction to the document-wide remark
  await page.getByRole("button", { name: "Post correction" }).first().click();
  await page.getByRole("textbox", { name: "Remark" }).fill("Correction: still waiting for formal Maintenance approval.");
  await page.getByRole("button", { name: "Add remark" }).click();
  await expect(page.getByText(/Correction to Erin Engineer/)).toBeVisible();

  // Reader sees ONLY document-wide remarks, NEVER the draft Rev 3 remark (F11-A01)
  const reader = await browser.newPage();
  await signIn(reader, "reader");
  await reader.goto(`/w/${ws}/d/${docId}`);
  await expect(reader.getByText("Document approved in meeting — verify effective stays Rev 2.", { exact: true })).toBeVisible();
  await expect(reader.getByText("Correction: still waiting for formal Maintenance approval.")).toBeVisible();
  await expect(reader.getByText("Draft note <script>window.__xss=1</script> check breaker T4.")).toHaveCount(0);
  await expect(reader.getByText("Revision 2", { exact: true })).toBeVisible();
  await reader.close();
});

test("F12-A01/A02/A04/A11: full two-step approval journey with return, queue visibility, and atomic release", async ({
  page,
  browser,
}) => {
  const name = `Approval-Journey-${Date.now()}.pdf`;
  const { ws, docId } = await twoRevisionDoc(name);

  // 1. Contributor creates draft Rev 3 and submits for two-step review (Engineering -> Maintenance)
  await signedIn(page, "engineer");
  await page.goto(`/w/${ws}/d/${docId}`);
  await page.getByRole("button", { name: "Restore revision 1 as a new draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "needs approval" })).toBeVisible();
  await page.getByRole("button", { name: "Submit revision 3 for review" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Revision submitted for multi-step approval." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Active approval · Revision 3" })).toBeVisible();

  // Submitter cannot self-approve (Approve button is hidden because canDecide is false)
  await expect(page.getByRole("button", { name: "Approve step 1" })).toHaveCount(0);

  // 2. Maintenance does NOT see the item in /reviews yet (Step 1 is Engineering)
  const maint = await browser.newPage();
  await signIn(maint, "maintenance");
  await maint.goto(`/w/${ws}/reviews`);
  await expect(maint.getByRole("link", { name })).toHaveCount(0);

  // 3. Admin (eligible Engineering approver) sees it in /reviews and approves Step 1
  const admin = await browser.newPage();
  await signIn(admin, "admin");
  await admin.goto(`/w/${ws}/reviews`);
  await expect(admin.getByRole("link", { name })).toBeVisible();
  await admin.getByRole("link", { name }).click();
  await expect(admin.getByRole("heading", { name: "Active approval · Revision 3" })).toBeVisible();
  await admin.getByLabel("Optional approval note").fill("Engineering geometry verified.");
  await admin.getByRole("button", { name: "Approve step 1" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Approval recorded." })).toBeVisible();
  // Prior Revision 2 MUST stay current after Step 1 only!
  await expect(admin.getByText("Revision 2", { exact: true })).toBeVisible();

  // 4. Maintenance NOW sees Step 2 in /reviews and RETURNS Rev 3 with a reason (F12-A02)
  await maint.goto(`/w/${ws}/reviews`);
  await expect(maint.getByRole("link", { name })).toBeVisible();
  await maint.getByRole("link", { name }).click();
  await maint.getByLabel("Required return reason").fill("Add emergency stop callout before release.");
  await maint.getByRole("button", { name: "Return revision" }).click();
  await expect(maint.getByRole("status").filter({ hasText: "Revision returned to the author with your note." })).toBeVisible();
  // Revision 2 STILL effective; returned review preserved in Approval history
  await expect(maint.getByText("Revision 2", { exact: true })).toBeVisible();
  await expect(maint.getByRole("heading", { name: "Approval history" })).toBeVisible();
  await expect(maint.getByText("Add emergency stop callout before release.")).toBeVisible();

  // 5. Contributor creates a new draft Rev 4 and submits -> Admin approves Step 1 -> Maintenance gives final approval
  await page.reload();
  await page.getByRole("button", { name: "Restore revision 1 as a new draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "needs approval" })).toBeVisible();
  await page.getByRole("button", { name: "Submit revision 4 for review" }).click();
  await expect(page.getByRole("heading", { name: "Active approval · Revision 4" })).toBeVisible();

  await admin.goto(`/w/${ws}/d/${docId}`);
  await admin.getByRole("button", { name: "Approve step 1" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Approval recorded." })).toBeVisible();

  await maint.goto(`/w/${ws}/reviews`);
  await expect(maint.getByRole("link", { name })).toBeVisible();
  await maint.getByRole("link", { name }).click();
  await maint.getByLabel("Optional approval note").fill("Emergency stop verified — released.");
  await maint.getByRole("button", { name: "Final approve & issue revision" }).click();
  await expect(maint.getByRole("status").filter({ hasText: "Approval recorded." })).toBeVisible();

  // 6. Revision 4 is NOW current for Reader, and full decision trail is preserved!
  const reader = await browser.newPage();
  await signIn(reader, "reader");
  await reader.goto(`/w/${ws}/d/${docId}`);
  await expect(reader.getByRole("definition").filter({ hasText: /^Revision 4$/ })).toBeVisible();
  await expect(reader.getByRole("heading", { name: "Approval history" })).toBeVisible();
  await expect(reader.getByText("Emergency stop verified — released.")).toBeVisible();

  await admin.close();
  await maint.close();
  await reader.close();
});

test("F12-A12: admin creates a new approval template and assigns it to a category", async ({ page }) => {
  const tplName = `Safety-QA-${Date.now()}`;
  const catName = `Safety-${Date.now().toString(36)}`;
  await signedIn(page, "admin");
  await page.getByRole("link", { name: /Plant North/ }).click();
  await page.getByRole("link", { name: "Approvals" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Approval templates & routes" })).toBeVisible();
  await expect(page.getByText("Standard two-step", { exact: true })).toBeVisible();

  await page.getByLabel("Template name").fill(tplName);
  await page.getByRole("button", { name: "Create template" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Approval template created." })).toBeVisible();
  await expect(page.getByText(tplName, { exact: true })).toBeVisible();

  // Assign new template to a category
  await page.getByPlaceholder("e.g. Safety, Electrical, SOP").fill(catName);
  await page.getByRole("button", { name: "Assign category route" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Approval route saved." })).toBeVisible();
  await expect(page.getByRole("cell", { name: catName })).toBeVisible();
});
