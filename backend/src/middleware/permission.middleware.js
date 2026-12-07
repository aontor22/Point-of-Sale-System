const normalizePermission = (permission) => String(permission || "").trim();

const getUserPermissionKeys = (user) => {
  if (!user?.role?.permissions || user.role.status === false) return [];
  if (user.role.companyId != null && user.role.companyId !== user.companyId) return [];

  return user.role.permissions
    .map((item) => item?.permission?.key)
    .filter(Boolean);
};

const splitPermission = (permission = "") => {
  const [moduleName = "", actionName = ""] = normalizePermission(permission).split(".");
  return { moduleName, actionName };
};

const permissionMatches = (userPermissions = [], requiredPermission = "") => {
  const permissionKey = normalizePermission(requiredPermission);
  if (!permissionKey) return true;
  if (userPermissions.includes(permissionKey) || userPermissions.includes("*")) return true;

  // Stock export was previously a separate reports.export capability.
  if (["stock.manage.export", "stock.transfers.export"].includes(permissionKey)) return false;

  if (/^finance\.(expenses|income|bank|transfer|balance-sheet|trial-balance|cash-flow|account-statement)\.export$/.test(permissionKey)) return false;

  // Explicit financial mutation grants: legacy ledger wildcards alone never implied finance.create.
  if (/^ledgers\.(customer\.(receipt|refund|adjust)|supplier\.(payment|refund|adjust))$/.test(permissionKey)) return false;

  const { moduleName, actionName } = splitPermission(permissionKey);
  if (!moduleName || !actionName) return false;

  // Module wildcard support: products.*, sales.*, settings.* etc.
  if (userPermissions.includes(`${moduleName}.*`)) return true;

  // Existing routes often use granular keys while role screens use manage keys.
  // module.manage should safely imply view/create/update/delete/manage for that module.
  if (actionName !== "manage" && userPermissions.includes(`${moduleName}.manage`)) return true;

  return false;
};

const hasPermission = (user, requiredPermission) => {
  const permissionKey = normalizePermission(requiredPermission);

  if (!permissionKey) return true;

  if (!user) return false;

  if (user.roleType === "SUPER_ADMIN") return true;
  // Platform identity is not a delegable permission, even under wildcards.
  if (permissionKey.startsWith("superadmin.")) return false;

  const userPermissions = getUserPermissionKeys(user);

  return permissionMatches(userPermissions, permissionKey);
};

const permission = (requiredPermission) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. User not found in request",
        });
      }

      const permissionKey = normalizePermission(requiredPermission);

      if (!hasPermission(req.user, permissionKey)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden. You do not have permission to perform this action",
          requiredPermission: permissionKey,
        });
      }

      req.requiredPermission = permissionKey;
      next();
    } catch (error) {
      next(error);
    }
  };
};

const anyPermission = (permissions = []) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. User not found in request",
        });
      }

      const permissionKeys = permissions.map(normalizePermission).filter(Boolean);

      if (req.user.roleType === "SUPER_ADMIN") return next();

      const allowed = permissionKeys.some((item) => hasPermission(req.user, item));

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: "Forbidden. You do not have permission to perform this action",
          requiredPermissions: permissionKeys,
        });
      }

      req.requiredPermissions = permissionKeys;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  permission,
  anyPermission,
  hasPermission,
  getUserPermissionKeys,
};
