"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const modulesRoot = path.join(backendRoot, "src/modules");

const PUBLIC_ROUTES = new Set([
  "auth/auth.routes.js:GET:/login-preview",
  "auth/auth.routes.js:POST:/login",
  "auth/auth.routes.js:POST:/logout",
  "health/health.routes.js:GET:/",
  "health/health.routes.js:GET:/live",
  "health/health.routes.js:GET:/ready",
  "pos/pos.routes.js:POST:/scan-sessions/:sessionId/scans",
  "settings/settings.routes.js:GET:/public/website",
]);

const walk = (directory) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });

const getRouteOperations = () => {
  const operations = [];
  const routeRegex = /router\.(get|post|put|patch|delete)\s*\(([\s\S]*?)\);/g;
  const pathRegex = /^\s*["'`]([^"'`]+)["'`]/;

  for (const filePath of walk(modulesRoot).filter((file) => file.endsWith(".routes.js"))) {
    const source = fs.readFileSync(filePath, "utf8");
    const relativeFile = path.relative(modulesRoot, filePath).replaceAll(path.sep, "/");

    for (const match of source.matchAll(routeRegex)) {
      const method = match[1].toUpperCase();
      const args = match[2];
      const routePath = args.match(pathRegex)?.[1];
      if (!routePath) continue;

      operations.push({
        key: `${relativeFile}:${method}:${routePath}`,
        method,
        routePath,
        args,
        relativeFile,
      });
    }
  }

  return operations;
};

test("every non-public API route requires authentication", () => {
  const operations = getRouteOperations();
  const unauthenticated = operations
    .filter((operation) => !PUBLIC_ROUTES.has(operation.key))
    .filter((operation) => !/\bauth\b/.test(operation.args))
    .map((operation) => operation.key);

  assert.deepEqual(unauthenticated, []);
});

test("the public API surface is limited to the reviewed whitelist", () => {
  const operations = getRouteOperations();
  const actualPublic = new Set(
    operations
      .filter((operation) => !/\bauth\b/.test(operation.args))
      .map((operation) => operation.key)
  );

  assert.deepEqual([...actualPublic].sort(), [...PUBLIC_ROUTES].sort());
});

test("company backup APIs require distinct backup permissions", () => {
  const operations = getRouteOperations().filter(
    (operation) => operation.relativeFile === "backup/backup.routes.js"
  );

  assert.equal(operations.length, 7);
  for (const operation of operations) {
    if (operation.routePath === "/companies") assert.match(operation.args, /anyPermission\(\["settings\.backup\.history"/);
    else {
      const action = {"/history":"history", "/recovery-status":"history", "/history/:backupId/verify":"verify", "/history/:backupId/download":"download", "/restore/preview":"preview", "/export":"export"}[operation.routePath];
      assert.ok(action); assert.ok(operation.args.includes(`permission("settings.backup.${action}")`));
    }
  }
});

test("currency rate mutations require settings.financial.update", () => {
  const operations = getRouteOperations().filter(
    (operation) =>
      operation.relativeFile === "currency/currency.routes.js" &&
      ["/rates", "/rates/reset"].includes(operation.routePath)
  );

  assert.equal(operations.length, 2);
  for (const operation of operations) {
    assert.match(operation.args, /permission\(["']settings\.financial\.update["']\)/);
  }
});


test("public authentication endpoints are rate limited", () => {
  const operations = getRouteOperations().filter(
    (operation) =>
      operation.relativeFile === "auth/auth.routes.js" &&
      ["/login", "/login-preview"].includes(operation.routePath)
  );

  assert.equal(operations.length, 2);

  const login = operations.find((operation) => operation.routePath === "/login");
  const preview = operations.find(
    (operation) => operation.routePath === "/login-preview"
  );

  assert.match(login.args, /\bloginRateLimit\b/);
  assert.match(preview.args, /\bloginPreviewRateLimit\b/);
});

test("public POS scanner submissions are rate limited", () => {
  const operations = getRouteOperations().filter(
    (operation) =>
      operation.relativeFile === "pos/pos.routes.js" &&
      operation.routePath === "/scan-sessions/:sessionId/scans"
  );

  assert.equal(operations.length, 1);
  assert.match(operations[0].args, /\bposRemoteScanRateLimit\b/);
});
