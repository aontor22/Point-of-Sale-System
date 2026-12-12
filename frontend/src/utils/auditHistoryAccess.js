import { getStoredUser, hasPermission, isSuperAdmin, AUDIT_HISTORY_VIEW_PERMISSIONS, AUDIT_HISTORY_DELETE_PERMISSIONS, AUDIT_HISTORY_PRUNE_PERMISSIONS } from "./permissions.js";

// Bind pending reads and destructive actions to the original actor and tenant.
export function createAuditHistoryGuard(getUser = getStoredUser) {
  const original = getUser();
  return action => {
    const current = getUser();
    return Boolean(["view", "delete", "prune"].includes(action) && original?.id &&
      (original.companyId || isSuperAdmin(original)) && current?.id === original.id &&
      current.companyId === original.companyId && current.authVersion === original.authVersion &&
      hasPermission(AUDIT_HISTORY_VIEW_PERMISSIONS, current) &&
      (action === "view" || hasPermission(action === "prune" ? AUDIT_HISTORY_PRUNE_PERMISSIONS : AUDIT_HISTORY_DELETE_PERMISSIONS, current)));
  };
}
