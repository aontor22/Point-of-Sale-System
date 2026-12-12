"use strict";
const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path");
const {hasPermission}=require("../../src/middleware/permission.middleware");
const {settingsPermission,restrictAggregateSettings}=require("../../src/modules/settings/settings-access");
const actor=(...keys)=>({id:"u",companyId:"a",roleType:"STAFF",role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,"../../..",p),"utf8");
test("audit configuration and history capabilities do not imply sibling operations",()=>{
 const keys=["settings.audit.view","settings.audit.update","auditLogs.view","auditLogs.delete","auditLogs.prune"];
 for(const key of keys)for(const grant of [...keys,"settings.view","settings.update","settings.system.view","settings.system.update"])assert.equal(hasPermission(actor(grant),key),grant===key,`${grant} -> ${key}`);
 assert.equal(settingsPermission(" SYSTEM! "," AUDIT-LOG! ","view"),keys[0]);
 assert.equal(settingsPermission("system","audit-log","update"),keys[1]);
 assert.ok(restrictAggregateSettings({companyId:"a"},actor("settings.view")).NOT.OR.some(x=>x.section==="system"&&x.page==="audit-log"));
 const access=require("../../src/docs/route-access.generated.json");
 for(const [op,key] of [["GET /audit-logs",keys[2]],["DELETE /audit-logs/{id}",keys[3]],["POST /audit-logs/prune",keys[4]]])assert.deepEqual(access[op].allOf,[key]);
});
test("dismissal migration is actor-scoped and server-only; shared row stays immutable",()=>{
 const sql=read("backend/prisma/migrations/20261212190000_audit_permissions_and_notice_dismissals/migration.sql");
 assert.match(sql,/PRIMARY KEY \("notificationId", "userId", "scopeKey"\)/);assert.match(sql,/ENABLE ROW LEVEL SECURITY/);assert.match(sql,/REVOKE ALL ON TABLE/);
 const source=read("backend/src/modules/topbar/topbar.controller.js");
 assert.match(source,/WHERE \$\{sharedNotificationWhere\} AND \$\{categoryWhere\} AND "id"=\$4/);assert.match(source,/NOT EXISTS \(\s*SELECT 1 FROM "UserNotificationDismissal"/);
});
