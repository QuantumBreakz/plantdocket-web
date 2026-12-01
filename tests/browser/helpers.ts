import { expect, type Page } from "@playwright/test";
import pg from "pg";

// Seeded by plantdocket-backend scripts/seed-dev.ts (synthetic accounts, dev-only password).
export const PASSWORD = "plantdocket-dev-password";
export const COOKIE = "pd_session";

export async function signIn(page: Page, who: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${who}@plantdocket.test`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signedIn(page: Page, who: string) {
  await signIn(page, who);
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
}

/** Direct DB access for fixtures only (dev/ci databases, synthetic data). */
export async function sql<T extends pg.QueryResultRow>(db: "web" | "library", text: string, params: unknown[] = []) {
  const url =
    db === "web"
      ? (process.env.PD_TEST_WEB_DB_URL ?? "postgres://web_app:dev_web_app@localhost:55432/web")
      : (process.env.PD_TEST_LIBRARY_DB_URL ?? "postgres://library_app:dev_library_app@localhost:55432/library");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<T>(text, params)).rows;
  } finally {
    await client.end();
  }
}

export async function csrfOf(page: Page): Promise<string> {
  return page.locator('input[name="csrf"]').first().inputValue();
}

export async function workspaceId(page: Page, name: string): Promise<string> {
  const me = await (await page.request.get("/api/v1/me")).json();
  return me.memberships.find((m: { workspaceName: string }) => m.workspaceName === name).workspaceId;
}
