import { getStoredUser, hasPermission, isSuperAdmin } from "./permissions.js";

// A pending form belongs to its original authenticated actor and tenant.
export const isScopedSettingsSection = section => ["financial", "general", "website", "app"].includes(section);
export const settingsSectionPermission = (section, action) => isScopedSettingsSection(section) ? `settings.${section}.${action}` : `settings.${action}`;
export function createScopedSettingsGuard(section, getUser = getStoredUser) {
  const original = getUser();
  return action => {
    const user = getUser();
    return Boolean(["view", "update"].includes(action) && original?.id &&
      (original.companyId || isSuperAdmin(original)) && user?.id === original.id &&
      user.companyId === original.companyId && user.authVersion === original.authVersion &&
      hasPermission(settingsSectionPermission(section, "view"), user) &&
      hasPermission(settingsSectionPermission(section, action), user));
  };
}

export function createFinancialSettingsGuard(getUser = getStoredUser) {
  return createScopedSettingsGuard("financial", getUser);
}
