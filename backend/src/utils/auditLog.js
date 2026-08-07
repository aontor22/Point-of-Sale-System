const prisma = require("../config/prisma");
const { getSettingsValues, toBoolean } = require("./settingsPolicy");

const SENSITIVE_KEYS = new Set([
  "password",
  "oldpassword",
  "newpassword",
  "confirmpassword",
  "smtppassword",
  "ownerpassword",
  "temporarypassword",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "secret",
  "jwt",
  "apikey",
  "apisecret",
  "privatekey",
  "databaseurl",
  "directurl",
  "connectionstring",
]);

const isSensitiveKey = (key) => {
  const normalized = String(key || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

  if (SENSITIVE_KEYS.has(normalized)) return true;

  return [
    "password",
    "token",
    "secret",
    "apikey",
    "privatekey",
    "authorization",
    "connectionstring",
  ].some((suffix) => normalized.endsWith(suffix));
};

const safeString = (value = "") => String(value || "").trim();

const getClientIp = (req = {}) => {
  return req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress || "";
};

const sanitizeValue = (value, depth = 0) => {
  if (depth > 3) return "[MaxDepth]";
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  if (typeof value === "object") {
    return Object.entries(value).reduce((acc, [key, item]) => {
      if (isSensitiveKey(key)) {
        acc[key] = "[Redacted]";
      } else {
        acc[key] = sanitizeValue(item, depth + 1);
      }
      return acc;
    }, {});
  }
  if (typeof value === "string" && value.length > 500) return `${value.slice(0, 500)}...`;
  return value;
};

const inferModuleFromPath = (path = "") => {
  const clean = String(path || "").split("?")[0].replace(/^\/api\/?/, "");
  const segment = clean.split("/").filter(Boolean)[0] || "system";
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const inferActionFromMethod = (method = "") => {
  const value = String(method || "").toUpperCase();
  if (value === "POST") return "Create";
  if (value === "PUT" || value === "PATCH") return "Update";
  if (value === "DELETE") return "Delete";
  return "View";
};

const getActor = (req = {}, overrideUser = null) => {
  const user = overrideUser || req.user || null;
  return {
    companyId: user?.companyId || null,
    userId: user?.id || null,
    userName: user?.fullName || user?.email || null,
    roleName: user?.role?.name || user?.roleType || null,
  };
};

const createAuditLog = async ({
  req = null,
  user = null,
  companyId,
  module,
  action,
  status = "SUCCESS",
  statusCode,
  entityType,
  entityId,
  description,
  metadata = {},
  trackingKind = "user",
  requiredForSecurity = false,
} = {}) => {
  try {
    const actor = getActor(req || {}, user);
    const finalCompanyId = companyId || actor.companyId || null;

    if (finalCompanyId && !requiredForSecurity) {
      const auditSettings = await getSettingsValues({
        companyId: finalCompanyId,
        section: "system",
        page: "audit-log",
        defaults: {
          enableAuditLog: true,
          trackUserActions: true,
          trackDataChanges: true,
        },
      });
      const enabled = toBoolean(auditSettings.enableAuditLog, true);
      const shouldTrack =
        trackingKind === "data"
          ? toBoolean(auditSettings.trackDataChanges, true)
          : toBoolean(auditSettings.trackUserActions, true);

      if (!enabled || !shouldTrack) return null;
    }

    const requestPath = req?.originalUrl || req?.url || "";
    const finalModule = safeString(module) || inferModuleFromPath(requestPath);
    const finalAction = safeString(action) || inferActionFromMethod(req?.method);

    return await prisma.auditLog.create({
      data: {
        companyId: finalCompanyId,
        userId: actor.userId || null,
        userName: actor.userName || null,
        roleName: actor.roleName || null,
        module: finalModule,
        action: finalAction,
        method: req?.method || null,
        path: requestPath || null,
        status: safeString(status).toUpperCase() || "SUCCESS",
        statusCode: statusCode ? Number(statusCode) : null,
        entityType: entityType || null,
        entityId: entityId ? String(entityId) : null,
        description: description || `${finalAction} ${finalModule}`,
        ipAddress: req ? getClientIp(req) : null,
        userAgent: req?.headers?.["user-agent"] || null,
        metadata: sanitizeValue(metadata || {}),
      },
    });
  } catch (_error) {
    // Audit logging must never break the main business flow.
    return null;
  }
};

module.exports = {
  createAuditLog,
  sanitizeValue,
  inferModuleFromPath,
  inferActionFromMethod,
  getClientIp,
};
