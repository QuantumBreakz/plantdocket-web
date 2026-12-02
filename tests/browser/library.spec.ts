import { expect, test, type Page } from "@playwright/test";
import { signIn, signedIn, sql } from "./helpers";

// Phase 2 journeys (F02 folders/browse/search, F08 permissions) on the seeded Plant North catalog.
const run = `${Date.now().toString(36)}`;

async function openNorth(page: Page) {
  await page.getByRole("link", { name: /Plant North/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Plant North" })).toBeVisible();
}

async function folderId(name: string): Promise<{ ws: string; id: string }> {
  const rows = await sql<{ id: string; workspace_id: string }>(
    "library",
    "SELECT n.id, n.workspace_id FROM nodes n JOIN workspaces w ON w.id = n.workspace_id WHERE w.name = 'Plant North' AND n.name = $1",
    [name],
  );
  return { ws: rows[0]!.workspace_id, id: rows[0]!.id };
}

test("F02-A01/A02: a contributor creates and renames a folder; a duplicate name is refused", async ({ page }) => {
  await signedIn(page, "engineer");
  await openNorth(page);
  await page.getByLabel("New folder").fill(`Drawings ${run}`);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Drawings ${run}` })).toBeVisible();

  await page.getByLabel("Rename this folder").fill(`Drawings ${run} rev`);
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Drawings ${run} rev` })).toBeVisible();

  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Plant North" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Plant North" })).toBeVisible();
  await page.getByLabel("New folder").fill(`drawings ${run} REV`);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "already in use" })).toBeVisible();
});

test("F08-A01: a viewer cannot write and never sees the restricted folder, even by URL", async ({ page }) => {
  await signedIn(page, "reader");
  await openNorth(page);
  await expect(page.getByRole("link", { name: /Panel Drawings/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /HR Policies/ })).toHaveCount(0);
  await expect(page.getByLabel("New folder")).toHaveCount(0);
  const hr = await folderId("HR Policies");
  const res = await page.goto(`/w/${hr.ws}/f/${hr.id}`);
  expect(res?.status()).toBe(404);
});

test("F02: search finds approved documents by name, type and approval date", async ({ page }) => {
  await signedIn(page, "reader");
  await openNorth(page);
  await page.getByRole("link", { name: "Search", exact: true }).click();
  await page.getByLabel("Name contains").fill("panel");
  await page.getByRole("button", { name: "Search" }).click();
  const rows = page.getByRole("table", { name: "Search results" }).getByRole("row");
  await expect(rows).toHaveCount(3); // header + 2 panel drawings
  // Restricted HR document never shows for the reader.
  await page.getByLabel("Name contains").fill("leave policy");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No approved documents match.")).toBeVisible();
  // Approved within the last week: only Panel-7 (3 days ago), not Panel-12 (40 days ago).
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Name contains").fill("panel");
  await page.getByLabel("Approved from").fill(weekAgo);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("link", { name: "Panel-7 wiring diagram.pdf" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Panel-12 terminal layout.pdf" })).toHaveCount(0);
  await page.getByRole("link", { name: "Panel-7 wiring diagram.pdf" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel-7 wiring diagram.pdf" })).toBeVisible();
});

test("F02: folders page through 50 items at a time", async ({ page }) => {
  await signedIn(page, "reader");
  await openNorth(page);
  await page.getByRole("link", { name: /Archive 2025/ }).click();
  const body = page.locator("tbody tr");
  await expect(body).toHaveCount(50);
  await expect(body.first()).toContainText("Archived drawing 001.pdf");
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(body).toHaveCount(10);
  await expect(body.last()).toContainText("Archived drawing 060.pdf");
  await expect(page.getByRole("link", { name: "Next page" })).toHaveCount(0);
});

test("F01/F08: an admin adds, re-roles and removes a member; the last admin is protected", async ({ page }) => {
  await signedIn(page, "admin");
  await openNorth(page);
  await page.getByRole("link", { name: "Members" }).click();
  await page.getByLabel("Email of an existing account").fill("outsider@plantdocket.test");
  await page.getByRole("button", { name: "Add member" }).click();
  const row = page.getByRole("row", { name: /Olive Outsider/ });
  await expect(row).toBeVisible();
  await row.getByLabel("Role for Olive Outsider").selectOption("contributor");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Olive Outsider/ }).getByLabel("Role for Olive Outsider")).toHaveValue("contributor");
  await page.getByRole("button", { name: "Remove Olive Outsider" }).click();
  await expect(page.getByRole("row", { name: /Olive Outsider/ })).toHaveCount(0);

  await page.getByRole("row", { name: /Ada Admin/ }).getByLabel("Role for Ada Admin").selectOption("viewer");
  await page.getByRole("row", { name: /Ada Admin/ }).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least one administrator" })).toBeVisible();
  // Unknown email: no partial matching, a clear message.
  await page.getByLabel("Email of an existing account").fill("nobody@plantdocket.test");
  await page.getByRole("button", { name: "Add member" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No active account" })).toBeVisible();
});

test("F08-A01/A05: an admin restricts a folder and grants one viewer; others lose sight of it", async ({ page, browser }) => {
  const name = `Restricted ${run}`;
  await signedIn(page, "admin");
  await openNorth(page);
  await page.getByLabel("New folder").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("link", { name: "Permissions" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Permissions: ${name}` })).toBeVisible();
  await page.getByLabel(/Restrict this folder/).check();
  await page.getByLabel("Grant for Riley Reader").selectOption({ label: "Viewer" });
  await page.getByLabel(/Reason/).fill("journey test");
  await page.getByRole("button", { name: "Save permissions" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await expect(page.getByLabel(/Restrict this folder/)).toBeChecked();

  const reader = await browser.newPage();
  await signIn(reader, "reader");
  await openNorth(reader);
  await expect(reader.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  await reader.close();

  const engineer = await browser.newPage();
  await signIn(engineer, "engineer");
  await openNorth(engineer);
  await expect(engineer.getByRole("link", { name: new RegExp(name) })).toHaveCount(0);
  await engineer.close();
});

test("F08-A04: saving permissions over a stale revision shows a conflict instead of overwriting", async ({ page, browser }) => {
  const floors = await folderId("Floor Plans");
  await signedIn(page, "admin");
  await page.goto(`/w/${floors.ws}/f/${floors.id}/permissions`);
  // Another admin session saves first.
  const other = await browser.newPage();
  await signIn(other, "admin");
  await other.goto(`/w/${floors.ws}/f/${floors.id}/permissions`);
  await other.getByRole("button", { name: "Save permissions" }).click();
  await expect(other.getByRole("status")).toContainText("Saved");
  await other.close();
  await page.getByRole("button", { name: "Save permissions" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Permissions changed since you loaded them" })).toBeVisible();
});
