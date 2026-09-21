"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const appPath = path.join(projectRoot, "frontend/src/App.jsx");
const source = fs.readFileSync(appPath, "utf8");

test("application pages are route-level lazy loaded", () => {
  const eagerPageImports = [
    ...source.matchAll(
      /^import\s+[A-Za-z_$][\w$]*\s+from\s+["']\.\/pages\//gm
    ),
  ];

  assert.equal(eagerPageImports.length, 0);

  const lazyPages = [
    ...source.matchAll(
      /^const\s+[A-Za-z_$][\w$]*\s*=\s*lazyPage\(\(\)\s*=>\s*import\(["']\.\/pages\//gm
    ),
  ];

  assert.ok(
    lazyPages.length >= 80,
    `Expected at least 80 lazy pages, received ${lazyPages.length}`
  );
});

test("route tree has a Suspense loading boundary", () => {
  assert.match(
    source,
    /<React\.Suspense\s+fallback=\{<RouteLoading\s*\/>\}>/
  );
  assert.match(source, /function\s+RouteLoading\s*\(/);
});

test("all existing route paths remain registered", () => {
  const routePaths = [
    ...source.matchAll(/<Route\s+path=["']([^"']+)["']/g),
  ].map((match) => match[1]);

  assert.ok(routePaths.length >= 90);
  assert.ok(routePaths.includes("/login"));
  assert.ok(routePaths.includes("/dashboard/admin"));
  assert.ok(routePaths.includes("/sales/pos/pos-1"));
  assert.ok(routePaths.includes("/purchases/purchases-order"));
  assert.ok(routePaths.includes("/settings/:section/:page"));
});
