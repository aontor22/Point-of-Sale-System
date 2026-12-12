"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {PERMISSION_CATALOG}=require("../../src/modules/role/permission-catalog");
const rows=require("../../src/modules/role/permission-catalog.manufacturing.v1.json");
const actor=(...keys)=>({companyId:"a",roleType:"MANAGER",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=rows.map(r=>r.key);
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("manufacturing granular capabilities do not imply other actions or legacy grants",()=>{
 const all=[...keys,"manufacturing.complete","manufacturing.reverse"];
 for(const grant of [...all,"manufacturing.view","manufacturing.bom.manage","manufacturing.order.manage","stock.view","stock.adjust","products.view","reports.export"])for(const key of all)assert.equal(hasPermission(actor(grant),key),grant===key,`${grant} -> ${key}`);
 for(const grant of ["manufacturing.*","manufacturing.manage","*"])for(const key of all)assert.equal(hasPermission(actor(grant),key),true);
 for(const key of all)assert.equal(hasPermission({roleType:"SUPER_ADMIN"},key),true);
});
test("manufacturing routes use exact action guards and export requires order view",()=>{
 const source=read("backend/src/modules/manufacturing/manufacturing.routes.js");
 const cases=[["get", "/boms", "manufacturing.bom.view"], ["get", "/boms/:id", "manufacturing.bom.view"], ["post", "/boms", "manufacturing.bom.create"], ["put", "/boms/:id", "manufacturing.bom.update"], ["post", "/boms/:id/activate", "manufacturing.bom.activate"], ["post", "/boms/:id/archive", "manufacturing.bom.archive"], ["delete", "/boms/:id", "manufacturing.bom.delete"], ["get", "/orders", "manufacturing.order.view"], ["get", "/orders/:id", "manufacturing.order.view"], ["post", "/orders", "manufacturing.order.create"], ["post", "/orders/:id/release", "manufacturing.order.release"], ["post", "/orders/:id/replan-materials", "manufacturing.order.replan"], ["post", "/orders/:id/cancel", "manufacturing.order.cancel"], ["delete", "/orders/:id", "manufacturing.order.delete"], ["get", "/orders/:id/export", "manufacturing.order.export"]];
 for(const [method,url,key] of cases)assert.ok(source.includes(`router.${method}("${url}", auth, ${key.endsWith(".export")?'permission("manufacturing.order.view"), ':''}permission("${key}"),`),`${method} ${url}`);
 assert.ok(source.includes('anyPermission(["manufacturing.bom.view", "manufacturing.order.view"])'));
 for(const [url,key] of [["/orders/:id/complete","manufacturing.complete"],["/orders/:id/completions/:completionId/reverse","manufacturing.reverse"]])assert.ok(source.includes(`router.post("${url}", auth, permission("${key}"),`));
});
test("manufacturing catalog migration retains exact legacy grant equivalence",()=>{
 assert.equal(keys.length,13);assert.equal(PERMISSION_CATALOG.length,351);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,351);
 const sql=read("backend/prisma/migrations/20261206190000_granular_manufacturing_permissions/migration.sql");
 for(const r of rows){const old=r.action.endsWith(".view")||r.action.endsWith(".export")?"manufacturing.view":`manufacturing.${r.action.split(".")[0]}.manage`;assert.ok(sql.includes(`('${r.key}', g.keys && ARRAY['${old}','manufacturing.*','manufacturing.manage','*'])`));}
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.match(sql,/"authVersion" = "authVersion" \+ 1/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
