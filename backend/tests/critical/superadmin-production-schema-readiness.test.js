const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");

const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("backend start lifecycle deploys and verifies pending Prisma migrations", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.match(pkg.scripts.prestart, /migrate:deploy/);
  assert.match(pkg.scripts.prestart, /prisma:generate/);
  assert.match(pkg.scripts.prestart, /verify:migrations/);
  assert.equal(pkg.scripts["verify:migrations"], "prisma migrate status");
  assert.match(pkg.scripts["safe:deploy"], /verify:migrations/);
});

test("schema readiness failures expose a safe actionable production error", () => {
  const controller = read("src/modules/superAdmin/superAdmin.controller.js");
  assert.match(controller, /DATABASE_SCHEMA_OUTDATED/);
  assert.match(controller, /migrationError\.expose = true/);
  assert.match(controller, /20260805213000_company_lifecycle_owner_security/);
  assert.match(controller, /20260806130000_subscription_lifecycle_plan_enforcement/);
});

test("production error middleware exposes only explicitly operational server errors", () => {
  const middleware = read("src/middleware/error.middleware.js");
  assert.match(middleware, /err\.expose === true/);
  assert.match(middleware, /canExposeDetails/);
  assert.match(middleware, /payload\.code/);
  assert.match(middleware, /payload\.data/);
});

test("companies list falls back to a legacy-safe compatibility query", () => {
  const controller = read("src/modules/superAdmin/superAdmin.controller.js");
  assert.match(controller, /getCompaniesReadCapabilities/);
  assert.match(controller, /information_schema\.columns/);
  assert.match(controller, /getCompaniesCompatibilityData/);
  assert.match(controller, /X-Zensoft-Data-Mode/);
  assert.match(controller, /compatibilityMode: true/);
});

test("companies list exposes a safe diagnostic when both read modes fail", () => {
  const controller = read("src/modules/superAdmin/superAdmin.controller.js");
  assert.match(controller, /COMPANIES_QUERY_FAILED/);
  assert.match(controller, /diagnosticError\.expose = true/);
  assert.match(controller, /primaryCode/);
  assert.match(controller, /fallbackCode/);
});
