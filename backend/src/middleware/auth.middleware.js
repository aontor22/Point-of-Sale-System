const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const {
  getCompanySubscriptionAccess,
  getLimitCheck,
  getRequiredFeatureForRequest,
  isFeatureAllowed,
} = require("../utils/subscriptionPolicy");
const {
  getSettingsValues,
  isMaintenanceRecoveryRequest,
  toBoolean,
} = require("../utils/settingsPolicy");

const AUTH_COOKIE_NAME =
  process.env.AUTH_COOKIE_NAME || "zensoft_pos_token";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const normalizeOrigin = (value) => {
  try {
    return new URL(String(value || "").trim()).origin;
  } catch (_error) {
    return "";
  }
};

const getTrustedOrigins = () => {
  const configuredOrigins = [
    process.env.FRONTEND_URL,
    process.env.FRONTEND_URLS,
  ]
    .filter(Boolean)
    .flatMap((value) => String(value).split(","))
    .map(normalizeOrigin)
    .filter(Boolean);

  if (process.env.NODE_ENV !== "production") {
    configuredOrigins.push("http://localhost:5173");
  }

  return new Set(configuredOrigins);
};

// HttpOnly cookies are sent by browsers automatically. For state-changing
// cookie-authenticated requests, require the browser Origin to match the
// configured frontend so a third-party site cannot submit a CSRF request.
const requireTrustedOrigin = (req, res, next) => {
  if (!MUTATION_METHODS.has(String(req.method || "").toUpperCase())) {
    return next();
  }

  if (!req.cookies?.[AUTH_COOKIE_NAME]) {
    return next();
  }

  const requestOrigin = normalizeOrigin(
    req.get?.("origin") || req.headers?.origin
  );

  if (!requestOrigin || !getTrustedOrigins().has(requestOrigin)) {
    return res.status(403).json({
      success: false,
      message: "Forbidden request origin",
    });
  }

  return next();
};

const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : "";
    const token = req.cookies?.[AUTH_COOKIE_NAME] || bearerToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. Token is missing",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    const user = await prisma.user.findUnique({
      where: {
        id: decoded.id,
      },
      include: {
        company: true,
        department: true,
        employee: true,
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. User not found",
      });
    }

    const tokenAuthVersion = Number.isInteger(decoded.authVersion)
      ? decoded.authVersion
      : 0;
    const userAuthVersion = Number(user.authVersion || 0);
    const tokenCompanyId = decoded.companyId || null;
    const currentCompanyId = user.companyId || null;

    if (tokenAuthVersion !== userAuthVersion) {
      return res.status(401).json({
        success: false,
        code: "SESSION_REVOKED",
        message: "Your session has been revoked. Please sign in again.",
      });
    }

    if (tokenCompanyId !== currentCompanyId) {
      return res.status(401).json({
        success: false,
        code: "SESSION_CONTEXT_CHANGED",
        message: "Your account context changed. Please sign in again.",
      });
    }

    if (decoded.roleId !== undefined && (decoded.roleId || null) !== (user.roleId || null)) {
      return res.status(401).json({
        success: false,
        code: "SESSION_CONTEXT_CHANGED",
        message: "Your account role changed. Please sign in again.",
      });
    }

    if (decoded.roleType && String(decoded.roleType) !== String(user.roleType)) {
      return res.status(401).json({
        success: false,
        code: "SESSION_CONTEXT_CHANGED",
        message: "Your account role changed. Please sign in again.",
      });
    }

    if (user.companyId && !user.company) {
      return res.status(403).json({
        success: false,
        message: "Your company account is unavailable",
      });
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}`,
      });
    }

    if (user.company && user.company.status === false) {
      return res.status(403).json({
        success: false,
        code: "COMPANY_INACTIVE",
        message: "Your company account is inactive",
      });
    }

    req.user = user;

    if (user.companyId && String(user.roleType || "").toUpperCase() !== "SUPER_ADMIN") {
      const subscription = await getCompanySubscriptionAccess(user.companyId);
      req.subscription = subscription;

      if (!subscription.allowed) {
        return res.status(402).json({
          success: false,
          code: subscription.code,
          message: subscription.message,
          data: { subscription },
        });
      }

      const requiredFeature = getRequiredFeatureForRequest(req);
      if (!isFeatureAllowed(subscription, requiredFeature)) {
        return res.status(403).json({
          success: false,
          code: "PLAN_FEATURE_UNAVAILABLE",
          message: `${requiredFeature} is not included in the current subscription plan.`,
          data: {
            requiredFeature,
            subscription,
          },
        });
      }

      const limitCheck = getLimitCheck(req);
      if (limitCheck) {
        const limit = Number(subscription.entitlements?.[limitCheck.field] || 1);
        const currentCount = await prisma[limitCheck.model].count({
          where: { companyId: user.companyId, ...limitCheck.activeWhere },
        });
        if (currentCount >= limit) {
          return res.status(403).json({
            success: false,
            code: "PLAN_LIMIT_REACHED",
            message: `The current plan allows up to ${limit} ${limitCheck.type}.`,
            data: {
              resource: limitCheck.type,
              limit,
              currentCount,
              subscription,
            },
          });
        }
      }
      const maintenance = await getSettingsValues({
        companyId: user.companyId,
        section: "system",
        page: "maintenance",
        defaults: {
          maintenanceMode: false,
          maintenanceMessage: "System is under maintenance",
          allowedAdminOnly: true,
          maintenanceEndTime: "",
        },
      });
      const maintenanceMode = toBoolean(maintenance.maintenanceMode, false);
      const allowedAdminOnly = toBoolean(maintenance.allowedAdminOnly, true);
      const isAdmin = String(user.roleType || "").toUpperCase() === "ADMIN";
      const canRecoverMaintenance = isMaintenanceRecoveryRequest(
        req,
        user.roleType
      );

      if (
        maintenanceMode &&
        !(allowedAdminOnly && isAdmin) &&
        !canRecoverMaintenance
      ) {
        return res.status(503).json({
          success: false,
          code: "MAINTENANCE_MODE",
          message:
            String(maintenance.maintenanceMessage || "").trim() ||
            "System is under maintenance",
          data: {
            maintenanceEndTime:
              String(maintenance.maintenanceEndTime || "").trim() || null,
          },
        });
      }
    }

    next();
  } catch (error) {
    if (["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error?.name)) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. Invalid or expired token",
      });
    }
    return next(error);
  }
};

module.exports = {
  AUTH_COOKIE_NAME,
  auth,
  requireTrustedOrigin,
};
