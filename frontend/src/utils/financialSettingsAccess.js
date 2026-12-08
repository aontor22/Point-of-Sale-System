import { getStoredUser, hasPermission, isSuperAdmin } from "./permissions.js";

// A pending form belongs to its original authenticated actor and tenant.
export function createFinancialSettingsGuard(getUser = getStoredUser) {
  const original = getUser();
  return action => {
    const user = getUser();
    return Boolean(["view", "update"].includes(action) && original?.id &&
      (original.companyId || isSuperAdmin(original)) && user?.id === original.id &&
      user.companyId === original.companyId && user.authVersion === original.authVersion &&
      hasPermission("settings.financial.view", user) &&
      hasPermission(`settings.financial.${action}`, user));
  };
}
