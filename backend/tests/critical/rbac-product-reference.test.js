const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { hasPermission } = require("../../src/middleware/permission.middleware");
const { getProductReferenceOptions, getReferenceChoices, validateProductReferences } = require("../../src/modules/product/product-reference-access");
const { PERMISSION_CATALOG } = require("../../src/modules/role/permission-catalog");
const modules = ["products", "categories", "subCategories", "brands", "units", "warranties"];
const keys = modules.flatMap(module => ["view", "create", "update", "delete"].map(action => `${module}.${action}`));
const actor = key => ({ companyId: "tenant", role: { companyId: "tenant", status: true, permissions: [{ permission: { key } }] } });
const read = file => fs.readFileSync(path.join(__dirname, "../..", file), "utf8");
test("existing product/reference CRUD grants remain independent and catalog is unchanged", () => {
  for (const grant of keys) for (const needed of keys) assert.equal(hasPermission(actor(grant), needed), grant === needed);
  for (const key of keys) assert.ok(PERMISSION_CATALOG.some(p => p.key === key), key);
  assert.equal(PERMISSION_CATALOG.length, 151);
  for (const [folder, prefix] of [["product", "products"], ["category", "categories"], ["subCategory", "subCategories"], ["brand", "brands"], ["unit", "units"], ["warranty", "warranties"]]) {
    const routes = read(`src/modules/${folder}/${folder}.routes.js`);
    for (const [method, route, action] of [["get", "/:id", "view"], ["post", "/", "create"], ["put", "/:id", "update"], ["delete", "/:id", "delete"]]) assert.ok(routes.includes(`router.${method}("${route}", auth, permission("${prefix}.${action}")`));
  }
});
test("reference options are minimal, bounded, company-scoped and separated by mode", async () => {
  const calls = [];
  const db = Object.fromEntries(["store", "warehouse", "category", "subCategory", "brand", "unit", "warranty"].map(model => [model, { findMany: async query => { calls.push([model, query]); return [{ id: model }]; } }]));
  assert.deepEqual(Object.keys(await getProductReferenceOptions(db, "tenant", "list")), ["categories", "brands", "units"]);
  assert.equal(calls.length, 3);
  for (const [, q] of calls) { assert.deepEqual(q.where, { companyId: "tenant" }); assert.equal(q.take, 1000); }
  calls.length = 0;
  assert.equal(Object.keys(await getProductReferenceOptions(db, "tenant", "create")).length, 7);
  for (const [, q] of calls) { assert.deepEqual(q.where, { companyId: "tenant" }); assert.equal(q.take, 100); assert.ok(Object.keys(q.select).every(k => ["id", "name", "categoryId", "shortName", "duration"].includes(k))); }
  await assert.rejects(getProductReferenceOptions(db, null, "create"), { statusCode: 403 });
  await assert.rejects(getProductReferenceOptions(db, "tenant", "wrong"), { statusCode: 400 });
  await assert.rejects(async () => getReferenceChoices(db, null, "category", 100), { statusCode: 403 });
  const routes = read("src/modules/product/product.routes.js");
  assert.match(routes, /"\/options\/list", auth, permission\("products.view"\)/);
  assert.match(routes, /"\/options\/create", auth, permission\("products.create"\)/);
  assert.match(read("src/modules/subCategory/subCategory.routes.js"), /"\/options", auth, permission\("subCategories.view"\)/);
});
test("product references reject other tenants and skip omitted optional IDs", async () => {
  const calls = [];
  const db = Object.fromEntries(["store", "warehouse", "subCategory", "brand", "unit", "warranty"].map(model => [model, { findFirst: async q => { calls.push(q); return q.where.id === "local" ? { id: "local" } : null; } }]));
  await validateProductReferences(db, "tenant", { store: "local", unit: undefined, warranty: null });
  assert.equal(calls.length, 1); assert.deepEqual(calls[0].where, { id: "local", companyId: "tenant" });
  for (const model of Object.keys(db)) await assert.rejects(validateProductReferences(db, "tenant", { [model]: "foreign" }), { statusCode: 400 });
  const controller = read("src/modules/product/product.controller.js");
  assert.equal((controller.match(/await validateProductReferences\(prisma, req.user.companyId/g) || []).length, 2);
});
