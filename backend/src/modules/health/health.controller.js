"use strict";

const prisma = require("../../config/prisma");
const { isCloudinaryConfigured } = require("../../config/cloudinary");
const backendPackage = require("../../../package.json");

const DEFAULT_HEALTH_CHECK_TIMEOUT_MS = 5_000;
const SERVICE_STARTED_AT = Date.now();

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const toBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(
    String(value).trim().toLowerCase()
  );
};

const getHealthCheckTimeoutMs = () =>
  toPositiveInt(
    process.env.HEALTH_CHECK_TIMEOUT_MS,
    DEFAULT_HEALTH_CHECK_TIMEOUT_MS
  );

const setHealthResponseHeaders = (res) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
};

const getReleaseInfo = () => {
  const commit = String(
    process.env.RENDER_GIT_COMMIT ||
      process.env.GIT_COMMIT ||
      process.env.COMMIT_SHA ||
      ""
  ).trim();

  return {
    service: String(process.env.SERVICE_NAME || "zensoft-pos-api").trim(),
    version: String(process.env.APP_VERSION || backendPackage.version || "unknown"),
    release: commit ? commit.slice(0, 12) : null,
    environment: process.env.NODE_ENV || "development",
  };
};

const withTimeout = async (promise, timeoutMs, label) => {
  let timer;

  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error(`${label} timed out`);
          error.code = "HEALTH_CHECK_TIMEOUT";
          reject(error);
        }, timeoutMs);
        timer.unref?.();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const checkDatabase = async () => {
  const startedAt = Date.now();

  try {
    await withTimeout(
      prisma.$queryRaw`SELECT 1`,
      getHealthCheckTimeoutMs(),
      "Database health check"
    );

    return {
      status: "ok",
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      status: "error",
      latencyMs: Date.now() - startedAt,
      code: error?.code || "DATABASE_HEALTH_CHECK_FAILED",
    };
  }
};

const checkMediaStorage = () => {
  const required = toBoolean(process.env.CLOUDINARY_REQUIRED, false);
  const configured = isCloudinaryConfigured();

  return {
    status: configured ? "ok" : required ? "error" : "optional",
    required,
    configured,
  };
};

const runReadinessChecks = async () => {
  const [database] = await Promise.all([checkDatabase()]);
  const mediaStorage = checkMediaStorage();
  const ready =
    database.status === "ok" &&
    (mediaStorage.status === "ok" || mediaStorage.status === "optional");

  return {
    ready,
    checks: {
      database,
      mediaStorage,
    },
  };
};

const getLivenessPayload = () => ({
  ...getReleaseInfo(),
  status: "ok",
  uptimeSeconds: Math.round(process.uptime()),
  startedAt: new Date(SERVICE_STARTED_AT).toISOString(),
  timestamp: new Date().toISOString(),
});

const getBasicHealth = async (_req, res) => {
  setHealthResponseHeaders(res);

  return res.status(200).json({
    success: true,
    message: "API health check passed",
    data: getLivenessPayload(),
  });
};

const getLiveness = async (_req, res) => {
  setHealthResponseHeaders(res);

  return res.status(200).json({
    success: true,
    message: "Liveness check passed",
    data: getLivenessPayload(),
  });
};

const getReadiness = async (_req, res) => {
  const startedAt = Date.now();
  setHealthResponseHeaders(res);

  const readiness = await runReadinessChecks();

  return res.status(readiness.ready ? 200 : 503).json({
    success: readiness.ready,
    message: readiness.ready
      ? "Service is ready to receive traffic"
      : "Service is not ready to receive traffic",
    data: {
      ...getReleaseInfo(),
      status: readiness.ready ? "ready" : "not-ready",
      responseTimeMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      checks: readiness.checks,
    },
  });
};

const getDetailedHealth = async (_req, res) => {
  const startedAt = Date.now();
  setHealthResponseHeaders(res);

  const readiness = await runReadinessChecks();
  const memoryUsage = process.memoryUsage();
  const toMegabytes = (bytes) => Math.round((bytes / 1024 / 1024) * 100) / 100;

  return res.status(readiness.ready ? 200 : 503).json({
    success: readiness.ready,
    message: readiness.ready
      ? "System health check passed"
      : "System health check failed",
    data: {
      ...getReleaseInfo(),
      status: readiness.ready ? "ok" : "degraded",
      responseTimeMs: Date.now() - startedAt,
      uptimeSeconds: Math.round(process.uptime()),
      startedAt: new Date(SERVICE_STARTED_AT).toISOString(),
      timestamp: new Date().toISOString(),
      checks: {
        api: {
          status: "ok",
          nodeVersion: process.version,
          pid: process.pid,
        },
        ...readiness.checks,
        environment: {
          hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
          hasJwtSecret: Boolean(process.env.JWT_SECRET),
          hasFrontendUrl: Boolean(process.env.FRONTEND_URL),
          apiDocsEnabled:
            process.env.NODE_ENV !== "production" ||
            toBoolean(process.env.ENABLE_API_DOCS, false),
        },
        memory: {
          rssMb: toMegabytes(memoryUsage.rss),
          heapUsedMb: toMegabytes(memoryUsage.heapUsed),
          heapTotalMb: toMegabytes(memoryUsage.heapTotal),
        },
      },
    },
  });
};

module.exports = {
  checkDatabase,
  checkMediaStorage,
  getBasicHealth,
  getDetailedHealth,
  getLiveness,
  getReadiness,
  runReadinessChecks,
  setHealthResponseHeaders,
};
