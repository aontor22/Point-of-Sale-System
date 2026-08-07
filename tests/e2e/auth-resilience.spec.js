import { test, expect } from "@playwright/test";

test.describe("authentication resilience", () => {
  test("stale cached session cannot leave /login stuck on Verifying Session", async ({ page }) => {
    await page.route("**/auth/me", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 9000));
      await route.abort("timedout").catch(() => {});
    });

    const startedAt = Date.now();
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    await expect(page.getByPlaceholder("Enter your email")).toBeVisible({ timeout: 9000 });
    expect(Date.now() - startedAt).toBeLessThan(9000);
    await expect(page.getByText("Verifying Session", { exact: false })).toBeHidden();
  });

  test("401 during session validation clears cached auth and renders login", async ({ page }) => {
    await page.route("**/auth/me", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Unauthorized" }),
      });
    });

    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await expect(page.getByPlaceholder("Enter your email")).toBeVisible({ timeout: 5000 });

    const cachedUser = await page.evaluate(() => localStorage.getItem("zensoft_pos_user"));
    expect(cachedUser).toBeNull();
  });
});
