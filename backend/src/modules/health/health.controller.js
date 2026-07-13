const prisma = require("../../config/prisma");

const getBasicHealth = async (_req, res) => {
  return res.status(200).json({
    success: true,
    message: "API health check passed",
    data: {
      service: "zensoft-pos-api",
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
};

const getDetailedHealth = async (_req, res) => {
  const startedAt = Date.now();
  const checks = {
    api: {
      status: "ok",
      uptime: Math.round(process.uptime()),
    },
    database: {
      status: "unknown",
      latencyMs: null,
    },
    environment: {
      nodeEnv: process.env.NODE_ENV || "development",
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
      hasJwtSecret: Boolean(process.env.JWT_SECRET),
      hasFrontendUrl: Boolean(process.env.FRONTEND_URL),
    },
  };

  try {
    const dbStartedAt = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    checks.database = {
      status: "ok",
      latencyMs: Date.now() - dbStartedAt,
    };
  } catch (error) {
    checks.database = {
      status: "error",
      latencyMs: null,
      message: error?.code || error?.message || "Database check failed",
    };
  }

  const healthy = checks.database.status === "ok";

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    message: healthy ? "System health check passed" : "System health check failed",
    data: {
      status: healthy ? "ok" : "degraded",
      responseTimeMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      checks,
    },
  });
};

module.exports = {
  getBasicHealth,
  getDetailedHealth,
};
