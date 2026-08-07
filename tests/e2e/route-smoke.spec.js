import { test, expect } from "@playwright/test";
import { PROTECTED_ROUTE_GROUPS } from "./route-catalog.js";
import { attachPageDiagnostics, waitForAppToSettle } from "./support/diagnostics.js";

test.describe.configure({ mode: "serial" });

for (const group of PROTECTED_ROUTE_GROUPS) {
  test(`${group.name}: every registered page loads without a 5xx/render crash`, async ({ page }) => {
    // Each group is one serial test. Large groups (notably Settings) need a
    // proportional test-level budget while every individual navigation still
    // keeps the normal navigation/app-settle timeout.
    test.setTimeout(Math.max(35_000, group.paths.length * 6_000));

    for (const path of group.paths) {
      await test.step(path, async () => {
        const diagnostics = attachPageDiagnostics(page);
        try {
          const response = await page.goto(path, { waitUntil: "domcontentloaded" });
          expect(response?.status() || 200, `document status for ${path}`).toBeLessThan(500);
          await waitForAppToSettle(page);

          expect(page.url(), `${path} redirected to login`).not.toMatch(/\/login(?:$|[?#])/);
          expect(page.url(), `${path} redirected to subscription-required`).not.toMatch(/\/subscription-required(?:$|[?#])/);
          await expect(page.locator("body"), `${path} hit render error boundary`).not.toContainText("Something went wrong");
          await expect(page.locator("body"), `${path} displayed server error`).not.toContainText("Internal Server Error");
          await expect(page.locator("body"), `${path} denied Super Admin access`).not.toContainText("Access denied");

          expect(diagnostics.serverErrors, `${path}\n${diagnostics.serverErrors.join("\n")}`).toEqual([]);
          expect(diagnostics.errors, `${path}\n${diagnostics.errors.join("\n")}`).toEqual([]);
        } finally {
          diagnostics.detach();
        }
      });
    }
  });
}
