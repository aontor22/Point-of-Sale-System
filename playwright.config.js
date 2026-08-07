import { defineConfig, devices } from "@playwright/test";

const baseURL = String(process.env.E2E_BASE_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "test-results/e2e",
  timeout: 35_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  forbidOnly: isCI,
  reporter: isCI
    ? [["line"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 12_000,
    navigationTimeout: 25_000,
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.spec\.js/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "public-chromium",
      testMatch: /public-smoke\.spec\.js/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      dependencies: ["setup"],
      testIgnore: /(?:auth\.setup|public-smoke)\.spec\.js/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "tests/e2e/.auth/superadmin.json",
      },
    },
  ],
});
