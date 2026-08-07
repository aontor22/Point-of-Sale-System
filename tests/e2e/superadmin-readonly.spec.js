import { test, expect } from "@playwright/test";
import { attachPageDiagnostics, waitForAppToSettle } from "./support/diagnostics.js";

const superAdminPages = [
  ["Dashboard", "/super-admin/dashboard"],
  ["Companies", "/super-admin/companies"],
  ["Subscriptions", "/super-admin/subscriptions"],
  ["Packages", "/super-admin/packages"],
  ["Domains", "/super-admin/domain"],
  ["Transactions", "/super-admin/transactions"],
  ["System Overview", "/super-admin/overview"],
  ["Activity Log", "/super-admin/activity-log"],
  ["Analytics & Reports", "/super-admin/reports"],
];

test.describe("Super Admin read-only UAT", () => {
  for (const [name, path] of superAdminPages) {
    test(`${name} page has usable content and no server errors`, async ({ page }) => {
      const diagnostics = attachPageDiagnostics(page);
      try {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await waitForAppToSettle(page);
        await expect(page.locator("main, body").first()).toBeVisible();
        await expect(page.locator("body")).not.toContainText("Something went wrong");
        await expect(page.locator("body")).not.toContainText("Internal Server Error");
        expect(diagnostics.serverErrors, diagnostics.serverErrors.join("\n")).toEqual([]);
      } finally {
        diagnostics.detach();
      }
    });
  }


  test("Direct navigation, browser back and forward keep authenticated routing stable", async ({ page }) => {
    await page.goto("/super-admin/dashboard", { waitUntil: "domcontentloaded" });
    await waitForAppToSettle(page);
    await page.goto("/super-admin/companies", { waitUntil: "domcontentloaded" });
    await waitForAppToSettle(page);

    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/super-admin\/dashboard(?:$|[?#])/);
    await expect(page.locator("body")).not.toContainText("Something went wrong");

    await page.goForward({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/super-admin\/companies(?:$|[?#])/);
    await expect(page.locator("body")).not.toContainText("Something went wrong");
  });

  test("Companies CSV export works when filtered rows exist", async ({ page }) => {
    await page.goto("/super-admin/companies", { waitUntil: "domcontentloaded" });
    await waitForAppToSettle(page);

    const noRows = await page.getByText("No companies found", { exact: true }).isVisible().catch(() => false);
    if (noRows) return;

    await page.getByRole("button", { name: /^Export/ }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "CSV", exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename().toLowerCase()).toContain("compan");
  });

  test("Companies search/filter controls work without mutation", async ({ page }) => {
    await page.goto("/super-admin/companies", { waitUntil: "domcontentloaded" });
    await waitForAppToSettle(page);

    const search = page.getByPlaceholder("Search company, owner, email or domain");
    await expect(search).toBeVisible();
    await search.fill(`e2e-no-match-${Date.now()}`);
    await expect(page.getByText("No companies found", { exact: true })).toBeVisible({ timeout: 15000 });
    await search.fill("");

    await page.getByRole("button", { name: /Filters/i }).click();
    await expect(page.getByText(/Search, status, plan and registration-date filters/i)).toBeVisible();
  });

  test("Company form validation is wired before any create request", async ({ page }) => {
    await page.goto("/super-admin/companies", { waitUntil: "domcontentloaded" });
    await waitForAppToSettle(page);

    let createRequests = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/super-admin\/companies(?:\?|$)/.test(request.url())) {
        createRequests += 1;
      }
    });

    await page.getByRole("button", { name: "Add Company", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Company Name")).toBeVisible();
    await expect(page.getByLabel("Owner / Admin Full Name")).toBeVisible();
    await expect(page.getByLabel("Owner Login Email")).toBeVisible();

    await page.getByRole("button", { name: "Create Company", exact: true }).click();
    await expect(page.getByText("Company name is required", { exact: true })).toBeVisible();
    expect(createRequests).toBe(0);
  });
});
