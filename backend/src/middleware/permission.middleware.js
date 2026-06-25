const normalizePermission = (permission) => String(permission || "").trim();

const getUserPermissionKeys = (user) => {
  if (!user?.role?.permissions) return [];

  return user.role.permissions
    .map((item) => item?.permission?.key)
    .filter(Boolean);
};

const hasPermission = (user, requiredPermission) => {
  const permissionKey = normalizePermission(requiredPermission);

  if (!permissionKey) return true;

  if (!user) return false;

  if (user.roleType === "SUPER_ADMIN") return true;

  const userPermissions = getUserPermissionKeys(user);

  return userPermissions.includes(permissionKey);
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
