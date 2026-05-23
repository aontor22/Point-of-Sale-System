const permission = (requiredPermission) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. User not found in request",
        });
      }

      if (req.user.roleType === "SUPER_ADMIN") {
        return next();
      }

      const userPermissions =
        req.user.role?.permissions?.map((item) => item.permission.key) || [];

      if (!userPermissions.includes(requiredPermission)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden. You do not have permission to perform this action",
          requiredPermission,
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
};