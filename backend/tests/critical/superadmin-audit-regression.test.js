const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("stock batches sidebar permission matches the protected route", () => {
  const permissions = read("frontend/src/utils/permissions.js");
  const app = read("frontend/src/App.jsx");
  assert.match(permissions, /"\/stock\/batches"\s*:\s*"stock\.batch"/);
  assert.match(app, /path="\/stock\/batches"[\s\S]*?withPermission\("stock\.batch"/);
});

test("frontend super-admin bypass requires an explicit super-admin identity or wildcard", () => {
  const permissions = read("frontend/src/utils/permissions.js");
  const block = permissions.slice(permissions.indexOf("export const isSuperAdmin"), permissions.indexOf("export const hasPermission"));
  assert.doesNotMatch(block, /roleName\.includes\("super"\)/);
  assert.doesNotMatch(block, /permissions\.includes\("superadmin\.(?:view|manage)"\)/);
  assert.match(block, /roleType === "SUPER_ADMIN"/);
  assert.match(block, /permissions\.includes\("\*"\)/);
});

test("maintenance redirect reads the backend maintenanceEndTime payload", () => {
  const api = read("frontend/src/lib/api.js");
  assert.match(api, /error\.response\?\.data\?\.data\?\.maintenanceEndTime/);
});

test("unconfigured payment gateways are not reported as operational", () => {
  const controller = read("backend/src/modules/superAdmin/superAdmin.controller.js");
  assert.match(controller, /paymentConfigured \? "Operational" : "Not Configured"/);
  assert.match(controller, /"not configured"/);
});

test("super-admin list pagination is capped and products filter control has an action", () => {
  const controller = read("backend/src/modules/superAdmin/superAdmin.controller.js");
  const products = read("frontend/src/pages/inventory/Product.jsx");
  const productsLogic = read("frontend/src/pages/inventory/logic/useProductsPage.js");
  assert.match(controller, /Math\.min\(Math\.max\(requestedLimit, 1\), MAX_PAGE_SIZE\)/);
  assert.match(products, /t\("Reset Filters"\)/);
  assert.match(products, /onClick=\{handleResetFilters\}/);
  assert.match(productsLogic, /const handleResetFilters = \(\) =>/);
  assert.match(productsLogic, /setCategory\("all"\)/);
  assert.match(productsLogic, /setBrand\("all"\)/);
});
