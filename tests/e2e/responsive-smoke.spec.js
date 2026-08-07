import { test, expect } from "@playwright/test";
import { waitForAppToSettle } from "./support/diagnostics.js";

const representativeRoutes = [
  "/dashboard/admin",
  "/super-admin/companies",
  "/products",
  "/finance/operations",
  "/sales/pos/pos-1",
  "/settings/general/company-profile",
];

test.describe("mobile responsive smoke", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of representativeRoutes) {
    test(`${path} renders at phone width without application crash`, async ({ page }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await waitForAppToSettle(page);
      await expect(page.locator("body")).not.toContainText("Something went wrong");
      await expect(page.locator("body")).not.toContainText("Internal Server Error");
      await expect(page.locator("body")).not.toContainText("Access denied");

      const viewport = page.viewportSize();
      const bodyWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual((viewport?.width || 390) + 2);
    });
  }
});
