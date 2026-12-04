const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("stock batches sidebar permission matches the protected route", () => {
  const permissions = read("frontend/src/utils/permissions.js");
  const app = read("frontend/src/App.jsx");
  assert.match(permissions, /"\/stock\/batches"\s*:\s*"stock\.batches\.view"/);
  assert.match(app, /path="\/stock\/batches"[\s\S]*?withPermission\("stock\.batches\.view"/);
});

test("platform bypass requires explicit SUPER_ADMIN identity on both permission layers", async () => {
  const { isSuperAdmin, hasPermission, canAccessPath } = await import("../../../frontend/src/utils/permissions.js");
  const { hasPermission: backendHasPermission } = require("../../src/middleware/permission.middleware.js");
  const platformKeys = ["superadmin.view", "superadmin.manage"];
  const tenantGrants = ["dashboard.view", "*", "superadmin.*", ...platformKeys];
  for (const roleType of ["ADMIN", "MANAGER", "SUPERADMIN", "super_admin", undefined]) {
    const actor = {
      id: "tenant-user",
      companyId: "tenant-company",
      roleType,
      permissions: tenantGrants,
      role: {
        name: "Super Admin",
        slug: "super-admin",
        status: true,
        companyId: "tenant-company",
        permissions: tenantGrants.map((key) => ({ permission: { key } })),
      },
    };
    assert.equal(isSuperAdmin(actor), false);
    for (const key of platformKeys) {
      assert.equal(hasPermission(key, actor), false);
      assert.equal(backendHasPermission(actor, key), false);
    }
    assert.equal(canAccessPath("/super-admin/companies", actor), false);
    assert.equal(canAccessPath("/dashboard/admin2", actor), false);
    assert.equal(hasPermission("dashboard.view", actor), true);
    assert.equal(backendHasPermission(actor, "dashboard.view"), true);
    assert.equal(hasPermission("pos.view", actor), true);
    assert.equal(backendHasPermission(actor, "pos.view"), true);
  }
  const platform = { id: "platform-user", roleType: "SUPER_ADMIN", permissions: [] };
  assert.equal(isSuperAdmin(platform), true);
  for (const key of platformKeys) {
    assert.equal(hasPermission(key, platform), true);
    assert.equal(backendHasPermission(platform, key), true);
  }
  assert.equal(canAccessPath("/super-admin/companies", platform), true);
  assert.equal(canAccessPath("/dashboard/admin2", platform), true);
  assert.equal(isSuperAdmin(null), false);
  assert.equal(hasPermission("superadmin.view", null), false);
  assert.equal(backendHasPermission(null, "superadmin.view"), false);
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
