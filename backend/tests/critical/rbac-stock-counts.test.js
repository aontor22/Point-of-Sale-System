"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {PERMISSION_CATALOG}=require("../../src/modules/role/permission-catalog");
const snapshot=require("../../src/modules/role/permission-catalog.stock-counts.v1.json");
const actor=(...keys)=>({companyId:"a",roleType:"MANAGER",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=["view","create","record","submit","cancel","approve","reopen","post","export"].map(k=>"stock.count."+k);
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("physical count capabilities are independent, with existing explicit broad grants",()=>{
 for(const grant of [...keys,"stock.count.manage","stock.view","stock.adjust","stock.transfer","stock.transfers.create","stock.adjustments.create","reports.export"]){
  for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key,grant+" -> "+key);
 }
 for(const grant of ["stock.*","stock.manage","*"])for(const key of keys)assert.equal(hasPermission(actor(grant),key),true);
 for(const key of keys)assert.equal(hasPermission({roleType:"SUPER_ADMIN"},key),true);
});
test("physical count routes separate record, submit, cancellation, review and export",()=>{
 const routes=read("backend/src/modules/stock/stock.routes.js");
 for(const [route,key,fn] of [["post:/counts","create","createStockCount"],["post:/counts/:id/start","record","startStockCount"],["post:/counts/:id/items","record","addStockCountItem"],["put:/counts/:id/items/:itemId","record","updateStockCountItem"],["post:/counts/:id/scan","record","scanStockCountItem"],["post:/counts/:id/submit","submit","submitStockCount"],["post:/counts/:id/cancel","cancel","cancelStockCount"],["post:/counts/:id/approve","approve","approveStockCount"],["post:/counts/:id/reopen","reopen","reopenStockCount"],["post:/counts/:id/post","post","postStockCount"]]){
  const [method,url]=route.split(/:(.*)/s);assert.ok(routes.includes(`router.${method}("${url}", auth, permission("stock.count.${key}"), ${fn});`),route);
 }
 assert.ok(routes.includes('router.get("/counts/:id/export", auth, permission("stock.count.view"), permission("stock.count.export"), exportStockCount);'));
 assert.ok(!routes.includes('permission("stock.count.manage")'));
});
test("count catalog and migration retain existing keys and only copy equivalent legacy grants",()=>{
 assert.equal(PERMISSION_CATALOG.length,264);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,264);
 assert.deepEqual(snapshot.map(p=>p.key),["create","record","submit","cancel","reopen","export"].map(k=>"stock.count."+k));
 const sql=read("backend/prisma/migrations/20261206160000_granular_physical_stock_count_permissions/migration.sql");
 for(const row of snapshot){const old=row.key.endsWith(".export")?"stock.count.view":row.key.endsWith(".reopen")?"stock.count.approve":"stock.count.manage";assert.ok(sql.includes(`('${row.key}', g.keys && ARRAY['${old}','stock.*','stock.manage','*'])`));}
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.match(sql,/"authVersion" = "authVersion" \+ 1/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
