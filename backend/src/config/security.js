"use strict";

const TRUTHY_VALUES = new Set(["1", "true", "yes", "on"]);
const WEAK_SECRET_VALUES = new Set([
  "secret",
  "changeme",
  "change-me",
  "password",
  "jwt-secret",
  "ci-only-placeholder-secret",
]);

const toBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return fallback;
  }
  return TRUTHY_VALUES.has(String(value).trim().toLowerCase());
};

const normalizeOrigin = (value) => {
  try {
    return new URL(String(value || "").trim()).origin;
  } catch (_error) {
    return "";
  }
};

const getConfiguredFrontendOrigins = () => {
  const origins = [process.env.FRONTEND_URL, process.env.FRONTEND_URLS]
    .filter(Boolean)
    .flatMap((value) => String(value).split(","))
    .map(normalizeOrigin)
    .filter(Boolean);

  return [...new Set(origins)];
};

const getTrustedOrigins = () => {
  const origins = getConfiguredFrontendOrigins();

  if (process.env.NODE_ENV !== "production") {
    origins.push("http://localhost:5173");
  }

  return new Set(origins);
};

const isLoginPreviewEnabled = () =>
  process.env.NODE_ENV !== "production" ||
  toBoolean(process.env.ENABLE_LOGIN_PREVIEW, false);

const getProductionSecurityReport = () => {
  const errors = [];
  const warnings = [];
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) return { errors, warnings };

  const jwtSecret = String(process.env.JWT_SECRET || "").trim();
  if (!jwtSecret) {
    errors.push("JWT_SECRET is required in production.");
  } else if (WEAK_SECRET_VALUES.has(jwtSecret.toLowerCase())) {
    errors.push("JWT_SECRET must not use a known placeholder or default value in production.");
  } else if (jwtSecret.length < 32) {
    warnings.push("JWT_SECRET is shorter than 32 characters. Rotate it to a strong, unique secret of at least 32 characters.");
  }

  const frontendOrigins = getConfiguredFrontendOrigins();
  if (!frontendOrigins.length) {
    errors.push("FRONTEND_URL or FRONTEND_URLS must contain at least one trusted frontend origin in production.");
  }

  const insecureOrigins = frontendOrigins.filter(
    (origin) => !origin.startsWith("https://")
  );
  if (insecureOrigins.length) {
    errors.push(
      `Production frontend origins must use HTTPS: ${insecureOrigins.join(", ")}`
    );
  }

  if (!String(process.env.DIRECT_URL || "").trim()) {
    warnings.push(
      "DIRECT_URL is not configured. Prisma migrations will fall back to DATABASE_URL; a direct database URL is recommended for deployment migrations."
    );
  }

  if (!String(process.env.SETTINGS_ENCRYPTION_KEY || "").trim()) {
    warnings.push(
      "SETTINGS_ENCRYPTION_KEY is not configured. Encrypted settings will fall back to JWT_SECRET; use a separate secret when possible."
    );
  }

  if (isLoginPreviewEnabled()) {
    warnings.push(
      "ENABLE_LOGIN_PREVIEW is enabled in production. This can reveal limited account profile information before authentication."
    );
  }

  if (toBoolean(process.env.ENABLE_API_DOCS, false)) {
    warnings.push("ENABLE_API_DOCS is enabled in production.");
  }

  const isRender = Boolean(process.env.RENDER || process.env.RENDER_SERVICE_ID);
  const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || "0", 10);
  if (isRender && (!Number.isFinite(trustProxyHops) || trustProxyHops < 1)) {
    warnings.push(
      "TRUST_PROXY_HOPS should normally be 1 on Render so client-IP rate limits use the trusted proxy chain correctly."
    );
  }

  return { errors, warnings };
};

const assertProductionSecurityConfig = () => {
  const report = getProductionSecurityReport();
  if (report.errors.length) {
    const error = new Error(
      `Production security configuration is invalid: ${report.errors.join(" ")}`
    );
    error.code = "PRODUCTION_SECURITY_CONFIG_INVALID";
    throw error;
  }
  return report;
};

module.exports = {
  assertProductionSecurityConfig,
  getConfiguredFrontendOrigins,
  getProductionSecurityReport,
  getTrustedOrigins,
  isLoginPreviewEnabled,
  normalizeOrigin,
  toBoolean,
};
