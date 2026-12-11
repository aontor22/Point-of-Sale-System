import { test, expect } from "@playwright/test";
import { waitForAppToSettle } from "./support/diagnostics.js";

const representativeRoutes = [
  "/dashboard/admin",
  "/super-admin/companies",
  "/products",
  "/finance/operations",
  "/sales/pos/pos-1",
  "/sales/pos/pos-2",
  "/sales/pos/pos-3",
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
      const viewportWidth = viewport?.width || 390;
      const main = page.getByTestId("app-main-content");
      await expect(main).toBeVisible();
      const mainGeometry = await main.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, right: rect.right, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth };
      });
      expect(mainGeometry.width).toBeGreaterThan(0);
      expect(mainGeometry.width).toBeLessThanOrEqual(viewportWidth + 2);
      expect(mainGeometry.right).toBeLessThanOrEqual(viewportWidth + 2);
      expect(mainGeometry.clientWidth).toBeGreaterThan(0);
      expect(mainGeometry.scrollWidth).toBeLessThanOrEqual(mainGeometry.clientWidth + 2);

      if (path === "/sales/pos/pos-2") {
        const controls = page.getByTestId("pos2-order-type-controls");
        await expect(controls).toBeVisible();
        await expect(controls.getByRole("button", { name: "Sale", exact: true })).toBeVisible();
        await expect(controls.getByRole("button", { name: "Return", exact: true })).toBeVisible();
        await expect(controls.getByRole("button", { name: "Quotation", exact: true })).toBeVisible();
        const geometry = await controls.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          return { left: bounds.left, right: bounds.right, width: bounds.width,
            clientWidth: element.clientWidth, scrollWidth: element.scrollWidth,
            wrap: getComputedStyle(element).flexWrap,
            buttons: [...element.querySelectorAll("button")].map((button) => {
              const rect = button.getBoundingClientRect();
              return { left: rect.left, right: rect.right, width: rect.width };
            }) };
        });
        expect(geometry.wrap).toBe("wrap");
        expect(geometry.width).toBeGreaterThan(0);
        expect(geometry.right).toBeLessThanOrEqual(viewportWidth + 2);
        expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 2);
        for (const button of geometry.buttons) {
          expect(button.width).toBeGreaterThan(0);
          expect(button.left).toBeGreaterThanOrEqual(geometry.left - 2);
          expect(button.right).toBeLessThanOrEqual(geometry.right + 2);
        }
      }

      const bodyWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 2);
    });
  }
});
