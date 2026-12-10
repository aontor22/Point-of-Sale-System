import { test, expect } from "@playwright/test";
import { PUBLIC_SMOKE_ROUTES } from "./route-catalog.js";
import { attachPageDiagnostics, waitForAppToSettle } from "./support/diagnostics.js";

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.describe("public route smoke", () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await page.addInitScript(() => {
      window.localStorage.removeItem("zensoft_pos_user");
      window.localStorage.removeItem("zensoft_pos_token");
      window.sessionStorage.removeItem("zensoft:subscription-block");
      window.sessionStorage.removeItem("zensoft:maintenance");
    });
  });
  for (const route of PUBLIC_SMOKE_ROUTES) {
    test(route.name, async ({ page }) => {
      const diagnostics = attachPageDiagnostics(page);
      try {
        const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
        expect(response?.status() || 200).toBeLessThan(500);
        await waitForAppToSettle(page);
        await expect(page).toHaveURL(
          new RegExp(`${escapeRegex(route.path)}(?:$|[?#])`)
        );
        await expect(page.locator("body")).not.toContainText("Something went wrong");
        await expect(page.locator("body")).not.toContainText("Internal Server Error");
        expect(diagnostics.serverErrors, diagnostics.serverErrors.join("\n")).toEqual([]);
        if (!route.allowConsoleErrors) {
          expect(diagnostics.clientErrors, diagnostics.clientErrors.join("\n")).toEqual([]);
          expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
        }
      } finally {
        diagnostics.detach();
      }
    });
  }
});

// Verify content and discoverability, not just the HTTP status of SPA fallback.
test("Legal pages: public content, direct links and homepage navigation", async ({ page }) => {
  // Local preview uses a synthetic public settings response, never production data.
  if (process.env.E2E_LEGAL_FIXTURE === "1") {
    await page.route("**/settings/public/website*", (route) => route.fulfill({ json: { success: true, data: { pages: {}, integrations: {} } } }));
  }
  await page.goto("/privacy-policy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Google Gmail API access" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage Google third-party connections" })).toBeVisible();
  await page.getByRole("link", { name: "Terms of Service", exact: true }).click();
  await expect(page).toHaveURL(/\/terms-of-service$/);
  await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Privacy Policy", exact: true })).toHaveAttribute("href", "/privacy-policy");
  await expect(footer.getByRole("link", { name: "Terms of Service", exact: true })).toHaveAttribute("href", "/terms-of-service");
  await footer.getByRole("link", { name: "Privacy Policy", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
});
