"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {PERMISSION_CATALOG}=require("../../src/modules/role/permission-catalog");
const snapshot=require("../../src/modules/role/permission-catalog.stock-alerts.v1.json");
const actor=(...keys)=>({companyId:"a",roleType:"MANAGER",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=["view","update","generate"].map(k=>"stock.alerts."+k);
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("alert view, update and notification generation are independent from other grants",()=>{
 for(const grant of [...keys,"stock.view","stock.update","stock.adjust","stock.count.view","stock.batches.view","products.update","products.create","products.low-stock.view","products.expired.view","reports.export"]){
  for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key,grant+" -> "+key);
 }
 for(const grant of ["stock.*","stock.manage","*"])for(const key of keys)assert.equal(hasPermission(actor(grant),key),true);
 for(const key of keys)assert.equal(hasPermission({roleType:"SUPER_ADMIN"},key),true);
});
test("alert routes use exact guards and only company-scoped location choices",()=>{
 const routes=read("backend/src/modules/stockAlert/stockAlert.routes.js");
 for(const [method,url,key,fn] of [["get","/","view","getStockAlertSettings"],["get","/options","view","getStockAlertOptions"],["put","/:id","update","updateStockAlertSetting"],["post","/generate-notifications","generate","generateStockNotifications"]])assert.ok(routes.includes(`router.${method}("${url}", auth, permission("stock.alerts.${key}"), ${fn});`));
 const controller=read("backend/src/modules/stockAlert/stockAlert.controller.js");
 for(const model of ["warehouse","store"])assert.ok(controller.includes(`getReferenceChoices(prisma, companyId, "${model}", 100)`));
 assert.doesNotMatch(routes,/permission\("(?:stock.view|stock.update|products.create|warehouses.view|stores.view)"\)/);
});
test("alert catalog migration preserves legacy grants without altering business data",()=>{
 assert.equal(PERMISSION_CATALOG.length,174);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,174);
 assert.deepEqual(snapshot.map(p=>p.key),keys);
 const sql=read("backend/prisma/migrations/20261206170000_granular_stock_alert_permissions/migration.sql");
 for(const key of keys){const old=key.endsWith(".update")?"stock.update":"stock.view";assert.ok(sql.includes(`('${key}', g.keys && ARRAY['${old}','stock.*','stock.manage','*'])`));}
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.match(sql,/"authVersion" = "authVersion" \+ 1/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
