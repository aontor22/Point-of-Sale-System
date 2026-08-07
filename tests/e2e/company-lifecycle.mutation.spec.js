import { test, expect } from "@playwright/test";
import { waitForAppToSettle } from "./support/diagnostics.js";

const mutationEnabled = /^(1|true|yes)$/i.test(String(process.env.E2E_MUTATIONS || ""));

test.describe("Super Admin company lifecycle mutation UAT", () => {
  test.skip(!mutationEnabled, "Set E2E_MUTATIONS=1 only against an approved QA/UAT environment.");
  test.describe.configure({ mode: "serial" });

  test("create → suspend → reactivate → archive temporary company", async ({ page }) => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const companyName = `E2E QA ${suffix}`;
    const ownerEmail = `e2e-owner-${suffix}@example.test`;
    let createdCompanyId = null;
    let companyApiBase = null;
    let archived = false;

    try {
      await page.goto("/super-admin/companies", { waitUntil: "domcontentloaded" });
      await waitForAppToSettle(page);

      await page.getByRole("button", { name: "Add Company", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Company Name").fill(companyName);
      await dialog.getByLabel("Owner / Admin Full Name").fill("E2E QA Owner");
      await dialog.getByLabel("Owner Login Email").fill(ownerEmail);

      const createResponsePromise = page.waitForResponse(
        (response) => response.request().method() === "POST" && /\/super-admin\/companies(?:\?|$)/.test(response.url())
      );
      await dialog.getByRole("button", { name: "Create Company", exact: true }).click();
      const createResponse = await createResponsePromise;
      expect(createResponse.ok()).toBeTruthy();
      const createBody = await createResponse.json();
      createdCompanyId = createBody?.data?.item?.id || createBody?.data?.company?.id || null;
      companyApiBase = new URL(createResponse.url()).origin;

      await expect(page.getByText("Tenant admin ready", { exact: true })).toBeVisible({ timeout: 20000 });
      await page.getByRole("button", { name: "Done", exact: true }).click();

      const search = page.getByPlaceholder("Search company, owner, email or domain");
      await search.fill(companyName);
      const row = page.getByRole("row").filter({ hasText: companyName }).first();
      await expect(row).toBeVisible({ timeout: 15000 });

      await row.getByRole("button").last().click();
      await page.getByRole("menuitem", { name: "Suspend Company", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Suspend Company", exact: true }).click();
      await expect(row).toContainText("Suspended", { timeout: 15000 });

      await row.getByRole("button").last().click();
      await page.getByRole("menuitem", { name: "Reactivate Company", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Reactivate Company", exact: true }).click();
      await expect(row).toContainText("Active", { timeout: 15000 });

      await row.getByRole("button").last().click();
      await page.getByRole("menuitem", { name: "Archive Company", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Archive Company", exact: true }).click();
      await expect(page.getByText("No companies found", { exact: true })).toBeVisible({ timeout: 15000 });
      archived = true;
    } finally {
      if (createdCompanyId && companyApiBase && !archived) {
        const cleanupUrl = `${companyApiBase}/api/super-admin/companies/${encodeURIComponent(createdCompanyId)}`;
        const cleanup = await page.request.delete(cleanupUrl).catch(() => null);
        if (cleanup && !cleanup.ok() && cleanup.status() !== 404) {
          console.warn(`E2E cleanup failed: ${cleanup.status()} ${cleanupUrl}`);
        }
      }
    }
  });
});
