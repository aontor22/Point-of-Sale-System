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
