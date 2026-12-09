import { getStoredUser, hasPermission, isSuperAdmin } from "./permissions.js";

import { settingsSectionPermission } from "./settingsScope.js";
export { isScopedSettingsSection, settingsSectionPermission } from "./settingsScope.js";

// A pending form belongs to its original authenticated actor and tenant.
export function createScopedSettingsGuard(section, getUser = getStoredUser, page) {
  const original = getUser();
  return action => {
    const user = getUser();
    return Boolean((["view", "update"].includes(action) || (section === "system" && page === "email" && action === "test")) && original?.id &&
      (original.companyId || isSuperAdmin(original)) && user?.id === original.id &&
      user.companyId === original.companyId && user.authVersion === original.authVersion &&
      hasPermission(settingsSectionPermission(section, "view", page), user) &&
      hasPermission(settingsSectionPermission(section, action, page), user));
  };
}

export function createFinancialSettingsGuard(getUser = getStoredUser) {
  return createScopedSettingsGuard("financial", getUser);
}
