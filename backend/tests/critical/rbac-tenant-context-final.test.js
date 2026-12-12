"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { requiresCompanyContext, missingCompanyContext } = require("../../src/middleware/tenant-context");
const docs = require("../../src/docs/route-access.generated.json");
const mounts = new Set(["billers","brands","categories","customers","finance","hrm","ledgers","manufacturing","pos","products","promo","purchases","reports","sales","stock","stock-alert-settings","stores","sub-categories","suppliers","units","warehouses","warranties"]);
const utilities = new Set(["GET /products/generate/item-code", "GET /products/import/template"]);
function request(op, actor) {
 const [method, path] = op.split(" ");
 const mount = path.split("/")[1];
 return { method, baseUrl: "/api/" + mount, route: { path: path.slice(mount.length+1) || "/" }, user: actor, body: { companyId: "spoof" }, query: { companyId: "spoof" } };
}
const global = { roleType: "SUPER_ADMIN", companyId: null };
const tenant = { roleType: "STAFF", companyId: "tenant-a" };
test("all documented authenticated tenant routes require a real actor company, independently of method and route parameters", () => {
 let checked = 0;
 for (const [operation, access] of Object.entries(docs)) {
  const [method, path] = operation.split(" ");
  if (!mounts.has(path.split("/")[1]) || access.authentication !== "jwt") continue;
  const expected = !utilities.has(operation);
  assert.equal(requiresCompanyContext(request(operation, global)), expected, operation);
  assert.equal(missingCompanyContext(request(operation, global)), expected, operation);
  assert.equal(missingCompanyContext(request(operation, tenant)), false, operation);
  assert.equal(missingCompanyContext(request(operation, {companyId:"  ",roleType:"STAFF"})), expected, operation);
  if (method === "GET") assert.equal(missingCompanyContext({...request(operation,global),method:"HEAD"}),expected,operation);
  checked++;
 }
 assert.equal(checked, 342);
});
test("platform-only and stateless utility access remain intact; other methods and missing-context ordinary actors fail closed", () => {
 for (const op of ["GET /roles", "GET /roles/permissions", "GET /users", "GET /audit-logs", "GET /topbar/notifications", "GET /dashboard/admin2", "GET /super-admin/overview", "GET /settings/public/website", ...utilities]) assert.equal(missingCompanyContext(request(op,global)), false,op);
 for (const op of ["GET /roles", "GET /users", "GET /audit-logs", "GET /topbar/notifications", "PUT /currency/preference"]) assert.equal(missingCompanyContext(request(op,{roleType:"STAFF",companyId:null})),true,op);
 const mixed = request("DELETE /products/{id}",global); mixed.baseUrl="/API/PRODUCTS/"; assert.equal(missingCompanyContext(mixed),true);
 assert.equal(missingCompanyContext(request("POST /products/generate/item-code",global)),true);
});
