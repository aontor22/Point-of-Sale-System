const {
  createAuditLog,
  inferModuleFromPath,
  inferActionFromMethod,
  sanitizeValue,
} = require("../utils/auditLog");

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SKIP_PREFIXES = [
  "/api/docs",
  "/api/docs.json",
  "/api/health",
  "/api/audit-logs",
  "/uploads",
];

const shouldSkip = (req) => {
  const path = req.originalUrl || req.url || "";
  if (SKIP_PREFIXES.some((prefix) => path.startsWith(prefix))) return true;
  if (path.includes("/login-preview")) return true;
  // This POST uses the same exact-Origin guard as other passkey endpoints but
  // only reads the caller's own status; avoid generating mutation audit rows.
  if (String(req.method || "").toUpperCase() === "POST" &&
      /^\/api\/hrm\/attendance\/passkeys\/self\/status\/?$/i.test(path.split("?")[0])) return true;
  return !MUTATION_METHODS.has(String(req.method || "").toUpperCase());
};

const getEntityInfo = (req) => {
  const path = String(req.originalUrl || req.url || "").split("?")[0];
  const parts = path.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  return {
    entityType: parts[0] || null,
    entityId: req.params?.id || parts[1] || null,
  };
};

const auditLogMiddleware = (req, res, next) => {
  if (shouldSkip(req)) return next();

  const startedAt = Date.now();

  res.on("finish", () => {
    const privatePasskeyRequest = /^\/api\/hrm\/attendance\/passkeys(?:\/|$)/i.test(String(req.originalUrl || req.url || "").split("?")[0]);
    const privateEmailTest = /^\/api\/settings\/system\/email\/test\/?$/i.test(String(req.originalUrl || req.url || "").split("?")[0]);
    const redactInput = privatePasskeyRequest || privateEmailTest;
    const statusCode = Number(res.statusCode || 0);
    const { entityType, entityId } = getEntityInfo(req);
    const module = inferModuleFromPath(req.originalUrl || req.url || "");
    const action = inferActionFromMethod(req.method);
    const status = statusCode >= 200 && statusCode < 400 ? "SUCCESS" : "FAILED";

    createAuditLog({
      req: redactInput ? {
        user: req.user, method: req.method, headers: req.headers, ip: req.ip,
        originalUrl: String(req.originalUrl || req.url || "").split("?")[0],
      } : req,
      module,
      action,
      status,
      statusCode,
      entityType,
      entityId,
      description: `${action} ${module} ${status.toLowerCase()}`,
      trackingKind: "data",
      metadata: {
        durationMs: Date.now() - startedAt,
        params: sanitizeValue(req.params || {}),
        query: redactInput ? {} : sanitizeValue(req.query || {}),
        body: redactInput ? { redacted: true } : sanitizeValue(req.body || {}),
      },
    });
  });

  next();
};

module.exports = {
  auditLogMiddleware,
};
