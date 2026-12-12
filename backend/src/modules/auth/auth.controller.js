const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/prisma");
const { getUserPermissionKeys } = require("../../middleware/permission.middleware");
const { createAuditLog } = require("../../utils/auditLog");
const {
  getPosRuntimePolicy,
  getSecurityPolicy,
} = require("../../utils/settingsPolicy");
const { AUTH_COOKIE_NAME } = require("../../middleware/auth.middleware");
const { getCompanySubscriptionAccess } = require("../../utils/subscriptionPolicy");
const { isLoginPreviewEnabled } = require("../../config/security");
const {
  loginSchema,
  loginPreviewSchema,
  firstValidationMessage,
} = require("../../validators/auth.validator");

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      companyId: user.companyId,
      roleId: user.roleId,
      roleType: user.roleType,
      authVersion: Number(user.authVersion || 0),
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const getAuthCookieOptions = ({ clear = false } = {}) => {
  const isProduction = process.env.NODE_ENV === "production";
  const configuredSameSite = String(
    process.env.AUTH_COOKIE_SAME_SITE || (isProduction ? "none" : "lax")
  ).toLowerCase();
  const sameSite = ["lax", "strict", "none"].includes(configuredSameSite)
    ? configuredSameSite
    : isProduction
      ? "none"
      : "lax";
  const secure =
    sameSite === "none" ||
    isProduction ||
    ["1", "true", "yes", "on"].includes(
      String(process.env.AUTH_COOKIE_SECURE || "").toLowerCase()
    );
  const options = {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
  };

  if (process.env.AUTH_COOKIE_DOMAIN) {
    options.domain = process.env.AUTH_COOKIE_DOMAIN;
  }

  if (!clear) {
    options.maxAge = toPositiveInt(
      process.env.AUTH_COOKIE_MAX_AGE_MS,
      7 * 24 * 60 * 60 * 1000
    );
  }

  return options;
};

const formatUserResponse = (user, subscription = null) => {
  const permissions = getUserPermissionKeys(user);

  return {
    id: user.id,
    companyId: user.companyId,
    userNo: user.userNo,
    employeeId: user.employeeId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    roleId: user.roleId,
    roleType: user.roleType,
    authVersion: Number(user.authVersion || 0),
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    joinedAt: user.joinedAt,
    permissions,
    subscription,
    company: user.company
      ? {
          id: user.company.id,
          name: user.company.name,
          email: user.company.email,
          phone: user.company.phone,
          domain: user.company.domain,
        }
      : null,
    role: user.role
      ? {
          id: user.role.id,
          name: user.role.name,
          slug: user.role.slug,
          permissions,
        }
      : null,
    department: user.department
      ? {
          id: user.department.id,
          name: user.department.name,
        }
      : null,
  };
};

const getUserInclude = {
  company: true,
  department: true,
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
};

const DUMMY_PASSWORD_HASH = bcrypt.hashSync("zensoft-invalid-login", 10);
const isMobileUserAgent = (value = "") =>
  /android|iphone|ipad|ipod|mobile|opera mini|iemobile/i.test(
    String(value || "")
  );

const getLoginLockoutState = async (user, policy, now = new Date()) => {
  const lockoutMs = policy.loginLockoutMinutes * 60 * 1000;
  const windowStart = new Date(now.getTime() - lockoutMs);
  const lastLoginAt = user?.lastLoginAt ? new Date(user.lastLoginAt) : null;
  const failedSince =
    lastLoginAt && !Number.isNaN(lastLoginAt.getTime()) && lastLoginAt > windowStart
      ? lastLoginAt
      : windowStart;

  const failedAttempts = await prisma.auditLog.findMany({
    where: {
      companyId: user.companyId || null,
      userId: user.id,
      module: "Auth",
      action: "Login Failed",
      status: "FAILED",
      createdAt: {
        gte: failedSince,
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: policy.maxLoginAttempts,
    select: {
      createdAt: true,
    },
  });

  const latestFailureAt = failedAttempts[0]?.createdAt
    ? new Date(failedAttempts[0].createdAt)
    : null;
  const lockedUntil = latestFailureAt
    ? new Date(latestFailureAt.getTime() + lockoutMs)
    : null;
  const locked =
    failedAttempts.length >= policy.maxLoginAttempts &&
    lockedUntil &&
    lockedUntil > now;

  return {
    locked: Boolean(locked),
    failedCount: failedAttempts.length,
    lockedUntil,
    retryAfterSeconds: locked
      ? Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000))
      : 0,
  };
};

const sendLoginLockoutResponse = (res, retryAfterSeconds) => {
  res.setHeader("Retry-After", String(Math.max(1, retryAfterSeconds)));

  return res.status(429).json({
    success: false,
    message: "Too many failed login attempts. Please try again later.",
    retryAfterSeconds: Math.max(1, retryAfterSeconds),
  });
};

const login = async (req, res, next) => {
  try {
    const validation = loginSchema.safeParse(req.body || {});

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: firstValidationMessage(validation.error),
      });
    }

    const { email, password } = validation.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: getUserInclude,
    });

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const securityPolicy = await getSecurityPolicy(user.companyId);
    const lockoutState = await getLoginLockoutState(user, securityPolicy);

    if (lockoutState.locked) {
      return sendLoginLockoutResponse(res, lockoutState.retryAfterSeconds);
    }

    const isPasswordMatched = await bcrypt.compare(password, user.password);

    if (!isPasswordMatched) {
      await createAuditLog({
        req,
        user,
        module: "Auth",
        action: "Login Failed",
        status: "FAILED",
        statusCode: 401,
        entityType: "user",
        entityId: user.id,
        description: "Invalid login attempt",
        requiredForSecurity: true,
        metadata: {
          email: user.email,
          failedAttempt: lockoutState.failedCount + 1,
          maxLoginAttempts: securityPolicy.maxLoginAttempts,
        },
      });

      if (lockoutState.failedCount + 1 >= securityPolicy.maxLoginAttempts) {
        return sendLoginLockoutResponse(
          res,
          securityPolicy.loginLockoutMinutes * 60
        );
      }

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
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

    const subscription = user.companyId && String(user.roleType || "").toUpperCase() !== "SUPER_ADMIN"
      ? await getCompanySubscriptionAccess(user.companyId)
      : null;

    if (subscription && !subscription.allowed) {
      return res.status(402).json({
        success: false,
        code: subscription.code,
        message: subscription.message,
        data: { subscription },
      });
    }

    if (isMobileUserAgent(req.get?.("user-agent"))) {
      const runtimePolicy = await getPosRuntimePolicy(user.companyId);
      if (!runtimePolicy.mobile.mobileLogin) {
        return res.status(403).json({
          success: false,
          code: "MOBILE_LOGIN_DISABLED",
          message: "Mobile login is disabled for this company",
        });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: getUserInclude,
    });

    const token = createToken(updatedUser);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    await createAuditLog({
      req,
      user: updatedUser,
      module: "Auth",
      action: "Login",
      status: "SUCCESS",
      statusCode: 200,
      entityType: "user",
      entityId: updatedUser.id,
      description: `Login successful for ${updatedUser.email}`,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: formatUserResponse(updatedUser, subscription),
      },
    });
  } catch (error) {
    next(error);
  }
};

const logout = async (_req, res) => {
  res.clearCookie(
    AUTH_COOKIE_NAME,
    getAuthCookieOptions({ clear: true })
  );

  return res.status(200).json({
    success: true,
    message: "Logout successful",
  });
};

const loginPreview = async (req, res, next) => {
  try {
    res.setHeader("Cache-Control", "no-store, max-age=0");

    // Pre-auth profile lookup is disabled by default in production to avoid
    // turning the login form into an account-enumeration endpoint. It can be
    // explicitly enabled for controlled deployments that require this UX.
    if (!isLoginPreviewEnabled()) {
      return res.status(200).json({
        success: true,
        message: "Login user preview is disabled",
        data: { user: null },
      });
    }

    const rawEmail = String(req.query?.email || "").trim();

    if (!rawEmail) {
      return res.status(200).json({
        success: true,
        message: "Login user preview fetched successfully",
        data: { user: null },
      });
    }

    const validation = loginPreviewSchema.safeParse({ email: rawEmail });

    if (!validation.success) {
      return res.status(200).json({
        success: true,
        message: "Login user preview fetched successfully",
        data: { user: null },
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: validation.data.email },
      select: {
        fullName: true,
        avatar: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Login user preview fetched successfully",
      data: {
        user: user
          ? {
              fullName: user.fullName,
              avatar: user.avatar,
            }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: getUserInclude,
    });

    return res.status(200).json({
      success: true,
      message: "Current user fetched successfully",
      data: {
        user: formatUserResponse(user || req.user, req.subscription || null),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  loginPreview,
  logout,
  getMe,
};
