require("dotenv").config();

const prisma = require("./config/prisma");
const { assertProductionSecurityConfig } = require("./config/security");

const securityReport = assertProductionSecurityConfig();
for (const warning of securityReport.warnings) {
  console.warn(`[security] ${warning}`);
}

const app = require("./app");

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";
const SHUTDOWN_TIMEOUT_MS = Math.max(
  1_000,
  Number.parseInt(process.env.SHUTDOWN_TIMEOUT_MS || "10000", 10) || 10_000
);

const server = app.listen(PORT, HOST, () => {
  console.log(`Zensoft POS Backend running on ${HOST}:${PORT}`);
});

// Keep header parsing bounded against slow/incomplete clients while leaving
// business-request duration controlled by endpoint/database timeouts.
server.headersTimeout = Math.max(
  5_000,
  Number.parseInt(process.env.HTTP_HEADERS_TIMEOUT_MS || "15000", 10) || 15_000
);
server.keepAliveTimeout = Math.max(
  1_000,
  Number.parseInt(process.env.HTTP_KEEP_ALIVE_TIMEOUT_MS || "5000", 10) || 5_000
);

let shuttingDown = false;
const shutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out; forcing process exit.");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();

  server.close(async (serverError) => {
    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      console.error("Database disconnect failed during shutdown:", disconnectError?.message);
      exitCode = 1;
    }

    clearTimeout(forceTimer);
    if (serverError) {
      console.error("HTTP server close failed:", serverError.message);
      process.exit(1);
    }
    process.exit(exitCode);
  });
};

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  console.error(
    "Unhandled promise rejection:",
    reason instanceof Error ? reason.message : String(reason)
  );
  void shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error?.message || String(error));
  void shutdown("uncaughtException", 1);
});
