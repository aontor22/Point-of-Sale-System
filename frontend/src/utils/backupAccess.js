import { getStoredUser, hasPermission, isSuperAdmin } from "./permissions.js";

export function createBackupGuard(getUser = getStoredUser) {
  const owner = getUser();
  return action => {
    const user = getUser();
    if (!owner?.id || !(owner.companyId || isSuperAdmin(owner)) || user?.id !== owner.id || user.companyId !== owner.companyId || user.authVersion !== owner.authVersion || !hasPermission("settings.backup.view", user)) return false;
    if (action === "companies") return ["history", "export"].some(a => hasPermission(`settings.backup.${a}`, user));
    if (!["history", "export", "download", "verify", "preview"].includes(action)) return false;
    if (action === "download" && !hasPermission("settings.backup.history", user)) return false;
    return hasPermission(`settings.backup.${action}`, user);
  };
}
