import { defineConfig, devices } from "@playwright/test";

// Needs the backend dev stack seeded (plantdocket-backend: make dev-up migrate-dev seed-dev library).
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: false,
  workers: 1, // journeys share seeded data (memberships, folders)
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["json", { outputFile: "test-results/browser.json" }]],
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  // The docs require at least two supported desktop browsers.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
  webServer: { command: "pnpm dev", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 120_000 },
});
