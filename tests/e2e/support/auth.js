import { expect } from "@playwright/test";

export const requireSuperAdminCredentials = () => {
  const email = String(process.env.E2E_SUPERADMIN_EMAIL || "").trim();
  const password = String(process.env.E2E_SUPERADMIN_PASSWORD || "");

  if (!email || !password) {
    throw new Error(
      "E2E_SUPERADMIN_EMAIL and E2E_SUPERADMIN_PASSWORD are required for authenticated E2E tests."
    );
  }

  return { email, password };
};

export const loginAsSuperAdmin = async (page) => {
  const { email, password } = requireSuperAdminCredentials();

  await page.goto("/login", { waitUntil: "domcontentloaded" });

  if (!/\/login(?:$|[?#])/.test(page.url())) {
    return;
  }

  await page.getByPlaceholder("Enter your email").fill(email);
  await page.getByPlaceholder("Enter your password").fill(password);
  await page.getByRole("button", { name: "Log In", exact: true }).click();

  await expect(page).not.toHaveURL(/\/login(?:$|[?#])/, { timeout: 25000 });
  await expect(page.locator("body")).not.toContainText("Invalid email or password");
};
