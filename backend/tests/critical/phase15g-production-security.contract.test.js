"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const projectRoot = path.resolve(backendRoot, "..");
const readBackend = (relative) =>
  fs.readFileSync(path.join(backendRoot, relative), "utf8");
const readProject = (relative) =>
  fs.readFileSync(path.join(projectRoot, relative), "utf8");

const walk = (directory) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });

test("production security configuration flags short JWT secrets and rejects insecure frontend origins", () => {
  const securityPath = path.join(backendRoot, "src/config/security.js");
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    JWT_SECRET: process.env.JWT_SECRET,
    FRONTEND_URL: process.env.FRONTEND_URL,
    FRONTEND_URLS: process.env.FRONTEND_URLS,
  };

  try {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "short-secret";
    process.env.FRONTEND_URL = "http://pos.example.com";
    delete process.env.FRONTEND_URLS;
    delete require.cache[securityPath];
    const { getProductionSecurityReport } = require(securityPath);
    const report = getProductionSecurityReport();

    assert.ok(report.warnings.some((item) => /JWT_SECRET/.test(item)));
    assert.ok(report.errors.some((item) => /HTTPS/.test(item)));
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    delete require.cache[securityPath];
  }
});

test("CORS and CSRF origin checks share the same trusted-origin configuration", () => {
  const app = readBackend("src/app.js");
  const auth = readBackend("src/middleware/auth.middleware.js");

  assert.match(app, /getTrustedOrigins/);
  assert.match(app, /normalizeOrigin/);
  assert.match(app, /credentials:\s*true/);
  assert.match(auth, /getTrustedOrigins/);
  assert.match(auth, /Forbidden request origin/);
});

test("access logs drop URL query strings and production errors use correlation IDs", () => {
  const app = readBackend("src/app.js");
  const errors = readBackend("src/middleware/error.middleware.js");

  assert.match(app, /safe-url/);
  assert.match(app, /split\("\?"\)\[0\]/);
  assert.doesNotMatch(app, /morgan\(\s*["']dev["']/);
  assert.match(errors, /randomUUID/);
  assert.match(errors, /errorId/);
  assert.match(errors, /Unhandled request error/);
});

test("audit logging redacts compound secret field names", () => {
  const audit = readBackend("src/utils/auditLog.js");

  for (const key of [
    "ownerpassword",
    "temporarypassword",
    "apikey",
    "apisecret",
    "databaseurl",
    "directurl",
  ]) {
    assert.match(audit, new RegExp(`"${key}"`));
  }
  assert.match(audit, /endsWith\(suffix\)/);
});

test("login preview is opt-in in production on both backend and frontend", () => {
  const controller = readBackend("src/modules/auth/auth.controller.js");
  const security = readBackend("src/config/security.js");
  const loginPage = readProject("frontend/src/pages/UserLogin.jsx");

  assert.match(controller, /isLoginPreviewEnabled/);
  assert.match(controller, /Login user preview is disabled/);
  assert.match(security, /ENABLE_LOGIN_PREVIEW/);
  assert.match(loginPage, /VITE_ENABLE_LOGIN_PREVIEW/);
});

test("public POS scanner is rate limited and stores new session tokens as digests", () => {
  const routes = readBackend("src/modules/pos/pos.routes.js");
  const controller = readBackend("src/modules/pos/pos.controller.js");
  const limiter = readBackend("src/middleware/rateLimit.middleware.js");

  assert.match(routes, /posRemoteScanRateLimit/);
  assert.match(limiter, /pos-remote-scan/);
  assert.match(controller, /hashScanSessionToken/);
  assert.match(controller, /timingSafeEqual/);
  assert.match(controller, /MAX_REMOTE_SCAN_CODE_LENGTH/);
});

test("runtime application code does not create database tables", () => {
  const files = walk(path.join(backendRoot, "src")).filter((file) => file.endsWith(".js"));
  const offenders = files
    .filter((file) => /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(backendRoot, file));

  assert.deepEqual(offenders, []);
});

test("server validates production security config and shuts down gracefully", () => {
  const server = readBackend("src/server.js");

  assert.match(server, /assertProductionSecurityConfig/);
  assert.match(server, /SIGTERM/);
  assert.match(server, /SIGINT/);
  assert.match(server, /prisma\.\$disconnect/);
  assert.match(server, /headersTimeout/);
});

test("Vercel release config includes baseline browser security headers", () => {
  const vercel = readProject("vercel.json");
  for (const header of [
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Content-Security-Policy",
    "Strict-Transport-Security",
  ]) {
    assert.match(vercel, new RegExp(header));
  }
  assert.match(vercel, /"rewrites"/);
  assert.match(vercel, /"destination"\s*:\s*"\/index\.html"/);
});
