"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {categories,master,allowedCategory,visibleCategories,allows,canSend}=require("../../src/modules/topbar/notification-access");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {PERMISSION_CATALOG}=require("../../src/modules/role/permission-catalog");
const actor=(...keys)=>({id:"u",companyId:"a",roleType:"STAFF",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("notification keys are exact and category access always intersects master plus business rights",()=>{
 const keys=PERMISSION_CATALOG.map(r=>r.key);assert.equal(keys.length,387);assert.equal(new Set(keys).size,387);assert.equal(Object.keys(categories).length,25);
 for(const key of keys.filter(k=>k.startsWith("notifications.")))for(const wildcard of ["*","notifications.*","notifications.manage"])assert.equal(hasPermission(actor(wildcard),key),false);
 for(const [c,s] of Object.entries(categories)){const grants=["notifications.view",`notifications.${c}.view`,...s.requires];assert.ok(grants.every(k=>keys.includes(k)));assert.ok(allowedCategory(actor(...grants),c));for(const key of grants)assert.equal(allowedCategory(actor(...grants.filter(k=>k!==key)),c),false,`${c} missing ${key}`);}
 assert.equal(allowedCategory(actor("notifications.view","notifications.pos.view","pos.view"),"pos",{entitlements:{features:["inventory"]}}),false);
 assert.equal(allowedCategory(actor("notifications.view","notifications.pos.view","pos.view"),"pos",{entitlements:{features:["all"]}}),true);
 assert.deepEqual(visibleCategories(actor("*")),[]);assert.equal(master(actor("notifications.general.view")),false);
});
test("actions independent, sender cannot relabel security or unsafe links, legacy restricted",()=>{
 const keys=["read","read-all","delete","dismiss","send-self","send-others"];
 for(const a of keys)for(const b of keys)assert.equal(allows(actor("notifications.view",`notifications.${a}`),b),a===b);
 const u=actor("notifications.view","notifications.general.view","notifications.send-self");assert.ok(canSend(u,"general","u",null));assert.equal(canSend(u,"general","other",null),false);assert.equal(canSend(u,"general","u","/finance/accounts"),false);assert.equal(canSend(u,"account-security","u",null),false);assert.equal(canSend(u,"legacy","u",null),false);
 const l=actor("notifications.view","notifications.legacy.view");assert.deepEqual(visibleCategories(l),[]);l.company={ownerUserId:"u"};assert.deepEqual(visibleCategories(l),["legacy"]);
});
test("list, mutations and producers use category scope before reading or updating",()=>{
 const s=read("backend/src/modules/topbar/topbar.controller.js");assert.match(s,/jsonb_array_elements_text/);assert.match(s,/COUNT\(\*\).*WHERE \$\{where\}/);assert.match(s,/WHERE \$\{scopedPersonal\}/);assert.match(s,/WHERE \$\{sharedNotificationWhere\} AND \$\{categoryWhere\}/);assert.match(s,/private, no-store/);assert.match(s,/account-security/);
 const stock=read("backend/src/modules/stockAlert/stockAlert.controller.js"),pay=read("backend/src/modules/sale/paymentReminder.scheduler.js");assert.match(stock,/category: "low-stock"/);assert.match(stock,/category: "expiry"/);assert.match(pay,/category: "payments"/);
 const sql=read("backend/prisma/migrations/20261212220000_notification_permission_categories/migration.sql");assert.match(sql,/DEFAULT 'legacy'/);assert.match(sql,/ENABLE ROW LEVEL SECURITY/);assert.match(sql,/REVOKE ALL ON TABLE "UserNotification"/);assert.match(sql,/UPDATE "User" SET "authVersion"/);
});
