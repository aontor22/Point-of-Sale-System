const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/prisma");
const { getUserPermissionKeys } = require("../../middleware/permission.middleware");
const { createAuditLog } = require("../../utils/auditLog");
const { AUTH_COOKIE_NAME } = require("../../middleware/auth.middleware");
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

const formatUserResponse = (user) => {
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
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    joinedAt: user.joinedAt,
    permissions,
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

const DEFAULT_SECURITY_POLICY = Object.freeze({
  maxLoginAttempts: 5,
  loginLockoutMinutes: 15,
});

const normalizeSettingKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const parseStoredSetting = (value) => {
  if (value === null || value === undefined || value === "") return value;

  try {
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
};

const clampInteger = (value, fallback, min, max) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const getSecurityPolicy = async (companyId) => {
  if (!companyId) return DEFAULT_SECURITY_POLICY;

  try {
    const rows = await prisma.appSetting.findMany({
      where: {
        companyId,
        section: "system",
        page: "security",
      },
      select: {
        key: true,
        value: true,
      },
    });

    const values = rows.reduce((acc, row) => {
      acc[normalizeSettingKey(row.key)] = parseStoredSetting(row.value);
      return acc;
    }, {});

    return {
      maxLoginAttempts: clampInteger(
        values.maxloginattempts,
        DEFAULT_SECURITY_POLICY.maxLoginAttempts,
        3,
        20
      ),
      loginLockoutMinutes: clampInteger(
        values.loginlockoutminutes,
        DEFAULT_SECURITY_POLICY.loginLockoutMinutes,
        1,
        1440
      ),
    };
  } catch (_error) {
    return DEFAULT_SECURITY_POLICY;
  }
};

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
        message: "Your company account is inactive",
      });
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
        user: formatUserResponse(updatedUser),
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
        user: formatUserResponse(user || req.user),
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
