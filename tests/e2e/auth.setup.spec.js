import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test as setup, expect } from "@playwright/test";
import { loginAsSuperAdmin } from "./support/auth.js";

const authFile = resolve("tests/e2e/.auth/superadmin.json");

setup("authenticate Super Admin", async ({ page }) => {
  await mkdir(dirname(authFile), { recursive: true });
  await loginAsSuperAdmin(page);
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  await page.context().storageState({ path: authFile });
});
