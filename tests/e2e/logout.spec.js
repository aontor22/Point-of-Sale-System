import { test, expect } from "@playwright/test";

test("logout clears the browser session and returns to login", async ({ page }) => {
  await page.goto("/dashboard/admin", { waitUntil: "domcontentloaded" });
  await page.goto("/logout", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/login(?:$|[?#])/, { timeout: 15000 });
  await expect(page.getByPlaceholder("Enter your email")).toBeVisible();

  const cachedUser = await page.evaluate(() => localStorage.getItem("zensoft_pos_user"));
  expect(cachedUser).toBeNull();
});
