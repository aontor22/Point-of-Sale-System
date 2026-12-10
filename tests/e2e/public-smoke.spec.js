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
  const verifyPrivacy = async () => {
    await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Google Gmail API access" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manage Google third-party connections" })).toBeVisible();
  };
  const verifyTerms = async () => {
    await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  };

  // Client-side navigation from the existing React landing page must still work.
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Privacy Policy", exact: true })).toHaveAttribute("href", "/privacy-policy");
  await expect(footer.getByRole("link", { name: "Terms of Service", exact: true })).toHaveAttribute("href", "/terms-of-service");
  await footer.getByRole("link", { name: "Privacy Policy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy-policy$/);
  await verifyPrivacy();
  const legalNav = page.getByRole("navigation", { name: "Legal navigation", exact: true });
  await legalNav.getByRole("link", { name: "Terms of Service", exact: true }).click();
  await expect(page).toHaveURL(/\/terms-of-service$/);
  await verifyTerms();
  await legalNav.getByRole("link", { name: "Home", exact: true }).click();
  await expect(footer.getByRole("link", { name: "Privacy Policy", exact: true })).toBeVisible();
  await footer.getByRole("link", { name: "Terms of Service", exact: true }).click();
  await expect(page).toHaveURL(/\/terms-of-service$/);
  await verifyTerms();
  await page.reload();
  await verifyTerms();

  // Direct extensionless requests may serve static HTML (Vite preview) or the
  // React route (SPA fallback). Check content and the exact link for each form.
  const response = await page.goto("/privacy-policy");
  expect(response?.status()).toBe(200);
  await verifyPrivacy();
  const nav = page.getByRole("navigation", { name: /^(Legal|Public) navigation$/ });
  await expect(nav).toHaveCount(1);
  const termsLink = nav.getByRole("link", { name: "Terms of Service", exact: true });
  const expectedHref = (await nav.getAttribute("aria-label")) === "Public navigation"
    ? "/terms-of-service.html" : "/terms-of-service";
  await expect(termsLink).toHaveAttribute("href", expectedHref);
  await termsLink.click();
  await expect(page).toHaveURL(new RegExp(`${escapeRegex(expectedHref)}$`));
  await verifyTerms();
  await page.reload();
  await verifyTerms();
  const directTerms = await page.goto("/terms-of-service");
  expect(directTerms?.status()).toBe(200);
  await verifyTerms();
});

// Ordinary visitors and non-JavaScript clients receive identical public documents.
test.describe("Static compliance pages", () => {
  test.use({ javaScriptEnabled: false });
  test("Static compliance: public identity, policy and terms without JavaScript", async ({ page }) => {
    const response = await page.goto("/about.html");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Zensoft POS", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What the application does" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Google Gmail API integration" })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Privacy Policy" }).click();
    await expect(page).toHaveURL(/\/privacy-policy\.html$/);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Retention and deletion" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manage Google third-party connections" })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Terms of Service" }).click();
    await expect(page).toHaveURL(/\/terms-of-service\.html$/);
    await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  });
});
