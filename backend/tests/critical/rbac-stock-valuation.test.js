"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {PERMISSION_CATALOG}=require("../../src/modules/role/permission-catalog");
const snapshot=require("../../src/modules/role/permission-catalog.stock-valuation.v1.json");
const actor=(...keys)=>({companyId:"a",roleType:"MANAGER",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=["stock.valuation.view","stock.valuation.revalue"];
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("valuation view and revaluation are independent of legacy and unrelated grants",()=>{
 for(const grant of [...keys,"stock.view","stock.adjust","reports.view","reports.export","products.create","products.update","products.delete","stock.alerts.view","stock.adjustments.update","stock.count.post"]){for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key);}
 for(const grant of ["stock.*","stock.manage","*"])for(const key of keys)assert.equal(hasPermission(actor(grant),key),true);
 for(const key of keys)assert.equal(hasPermission({roleType:"SUPER_ADMIN"},key),true);
});
test("valuation routes including legacy PUT use exact guards and scoped categories",()=>{
 const routes=read("backend/src/modules/stock/stock.routes.js");
 for(const [method,url,key,fn] of [["get","/valuation","view","getStockValuation"],["get","/valuation/options","view","getStockValuationOptions"],["put","/valuation/:id","revalue","updateStockValuation"],["post","/valuation/:id/revalue","revalue","revalueStockValuation"]])assert.ok(routes.includes(`router.${method}("${url}", auth, permission("stock.valuation.${key}"), ${fn});`));
 const controller=read("backend/src/modules/stock/stock.controller.js");assert.ok(controller.includes('getReferenceChoices(prisma, req.user.companyId, "category", 100)'));assert.ok(controller.includes('const updateStockValuation = revalueStockValuation;'));
});
test("valuation catalog and additive migration preserve previous API grants",()=>{
 assert.equal(PERMISSION_CATALOG.length,228);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,228);assert.deepEqual(snapshot.map(p=>p.key),keys);
 const sql=read("backend/prisma/migrations/20261206180000_granular_stock_valuation_permissions/migration.sql");
 for(const [key,old] of [[keys[0],"stock.view"],[keys[1],"stock.adjust"]])assert.ok(sql.includes(`('${key}', g.keys && ARRAY['${old}','stock.*','stock.manage','*'])`));
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.match(sql,/"authVersion" = "authVersion" \+ 1/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
