import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { COOKIE, signIn, sql } from "./helpers";

test("F01-A01: a member signs in, sees only their workspaces, and an unknown workspace is concealed", async ({ page }) => {
  await signIn(page, "reader");
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Plant North/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Plant South/ })).toHaveCount(0);
  const res = await page.goto("/w/00000000-0000-4000-8000-000000000000");
  expect(res?.status()).toBe(404);
});

test("F01-A02: wrong password and disabled account get the same neutral error", async ({ page }) => {
  await signIn(page, "engineer", "not-the-right-password");
  await expect(page.getByRole("alert").filter({ hasText: "Invalid credentials" })).toBeVisible();
  await signIn(page, "disabled");
  await expect(page.getByRole("alert").filter({ hasText: "Invalid credentials" })).toBeVisible();
});

test("a member with no workspaces sees an empty state", async ({ page }) => {
  await signIn(page, "outsider");
  await expect(page.getByText("not a member of any workspace")).toBeVisible();
});

test("F01-A09: session cookie is HttpOnly and cross-origin or tokenless writes are refused", async ({ page }) => {
  await signIn(page, "admin");
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).not.toContain(COOKIE);
  const cookie = (await page.context().cookies()).find((c) => c.name === COOKIE);
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");

  const me = await (await page.request.get("/api/v1/me")).json();
  const north = me.memberships.find((m: { workspaceName: string }) => m.workspaceName === "Plant North").workspaceId;
  const url = `/api/v1/workspaces/${north}/members/${me.principal.id}`;
  const csrf = await page.locator('input[name="csrf"]').inputValue();

  const foreign = await page.request.put(url, { data: { role: "admin" }, headers: { origin: "https://evil.example", "x-csrf-token": csrf } });
  expect(foreign.status()).toBe(403);
  const tokenless = await page.request.put(url, { data: { role: "admin" }, headers: { origin: "http://localhost:3000" } });
  expect(tokenless.status()).toBe(403);
  // Same request with origin and token reaches Library (identical role: no change, 200).
  const ok = await page.request.put(url, { data: { role: "admin" }, headers: { origin: "http://localhost:3000", "x-csrf-token": csrf } });
  expect(ok.status()).toBe(200);
  // Internal routes are not reachable through the browser edge.
  expect((await page.request.get("/api/v1/../internal/v1/auth/login")).status()).toBe(404);
});

test("F01-A10: a planted pre-login ID is replaced and a logged-out ID cannot be reused", async ({ page, context }) => {
  await context.addCookies([{ name: COOKIE, value: "attacker-chosen-session-id", url: "http://localhost:3000" }]);
  await signIn(page, "engineer");
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
  const issued = (await context.cookies()).find((c) => c.name === COOKIE)!;
  expect(issued.value).not.toBe("attacker-chosen-session-id");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await context.addCookies([{ ...issued }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});

test("F01-A07: an expired session requires signing in again and cannot reach the API", async ({ page, context }) => {
  await signIn(page, "reader");
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
  const id = (await context.cookies()).find((c) => c.name === COOKIE)!.value;
  // Age the session past its idle limit, as if the employee walked away.
  await sql("web", "UPDATE sessions SET last_seen_at = now() - interval '2 hours' WHERE id_sha256 = $1", [
    createHash("sha256").update(id).digest(),
  ]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});
