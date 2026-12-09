"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const controllerSource = fs.readFileSync(
  path.join(backendRoot, "src/modules/health/health.controller.js"),
  "utf8"
);
const routesSource = fs.readFileSync(
  path.join(backendRoot, "src/modules/health/health.routes.js"),
  "utf8"
);
const envExample = fs.readFileSync(
  path.resolve(backendRoot, "../.env.example"),
  "utf8"
);

const routeArgs = (routePath) => {
  const escaped = routePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return routesSource.match(
    new RegExp(`router\\.get\\(\\s*["']${escaped}["']\\s*,([\\s\\S]*?)\\);`)
  )?.[1] || "";
};

test("health module exposes public liveness and readiness probes", () => {
  assert.match(routesSource, /router\.get\(["']\/live["']\s*,\s*getLiveness\s*\)/);
  assert.match(routesSource, /router\.get\(["']\/ready["']\s*,\s*getReadiness\s*\)/);
  assert.doesNotMatch(routeArgs("/live"), /\bauth\b/);
  assert.doesNotMatch(routeArgs("/ready"), /\bauth\b/);
});

test("detailed health remains authenticated and permission protected", () => {
  const args = routeArgs("/details");
  assert.match(args, /\bauth\b/);
  assert.match(args, /permission\(["']settings\.health\.view["']\)/);
});

test("readiness checks database timeout and required Cloudinary configuration", () => {
  assert.match(controllerSource, /HEALTH_CHECK_TIMEOUT_MS/);
  assert.match(controllerSource, /prisma\.\$queryRaw`SELECT 1`/);
  assert.match(controllerSource, /CLOUDINARY_REQUIRED/);
  assert.match(controllerSource, /isCloudinaryConfigured\(\)/);
  assert.match(controllerSource, /status\(readiness\.ready \? 200 : 503\)/);
});

test("health responses disable caching and avoid returning secret values", () => {
  assert.match(controllerSource, /Cache-Control["'], ["']no-store, max-age=0/);
  assert.doesNotMatch(controllerSource, /apiSecret\s*:/);
  assert.doesNotMatch(controllerSource, /jwtSecret\s*:/);
});

test("health timeout is documented in the environment example", () => {
  assert.match(envExample, /^HEALTH_CHECK_TIMEOUT_MS=5000$/m);
  assert.match(envExample, /^SERVICE_NAME=zensoft-pos-api$/m);
});
