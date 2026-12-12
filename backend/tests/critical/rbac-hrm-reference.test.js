"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission, permission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const rows = require('../../src/modules/role/permission-catalog.hrm-reference.v1.json');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const resources = ['departments','designations','shifts','holidays'];
const actions = ['view','create','update','delete'];
const actor = (keys, extra = {}) => ({companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:keys.map(key=>({permission:{key}}))},...extra});
const keys = resources.flatMap(r=>actions.map(a=>`hrm.${r}.${a}`));

test('catalog has exactly sixteen distinct resource CRUD keys, all registered',()=>{
 assert.deepEqual(rows.map(p=>p.key),keys);
 for (const key of keys) assert.equal(PERMISSION_CATALOG.filter(p=>p.key===key).length,1);
 assert.equal(PERMISSION_CATALOG.length,354);
});
test('each granular right allows only its own operation and does not imply old HRM access',()=>{
 for (const key of keys) {
  for (const target of keys) assert.equal(hasPermission(actor([key]),target),key===target);
  for (const legacy of actions) assert.equal(hasPermission(actor([key]),`hrm.${legacy}`),false);
  assert.equal(hasPermission(actor([key]),'hrm.payroll.view'),false);
  assert.equal(hasPermission(actor([key]),'hrm.attendance.manage'),false);
 }
});
test('legacy CRUD alone is not a runtime alias; broad legacy wildcard remains explicit',()=>{
 for (const key of keys) {
  assert.equal(hasPermission(actor(actions.map(a=>`hrm.${a}`)),key),false);
  for (const broad of ['*','hrm.*','hrm.manage']) assert.equal(hasPermission(actor([broad]),key),true);
  const inactive=actor([key]); inactive.role.status=false; assert.equal(hasPermission(inactive,key),false);
  const foreign=actor([key]); foreign.role.companyId='other'; assert.equal(hasPermission(foreign,key),false);
 }
});
test('sixteen API guards use independent keys and self-service routes retain original guards',()=>{
 const src=read('src/modules/hrm/hrm.routes.js');
 for (const r of resources) for (const [i,a] of actions.entries()) {
  const method=['get','post','put','delete'][i]; const suffix=i>1?'/:id':'';
  assert.ok(src.includes(`router.${method}("/${r}${suffix}", auth, permission("hrm.${r}.${a}")`));
 }
 assert.ok(src.includes('router.post("/attendance/passkeys/self/status", selfStatusIpLimit, auth, selfStatusUserLimit, selfStatus)'));
 assert.ok(src.includes('router.get("/options", auth, permission("hrm.view"), getHrmOptions)'));
});
test('permission middleware rejects missing rights with 403, without executing action',()=>{
 for (const key of keys) {
  let status,called=0;
  const res={status(n){status=n;return this;},json(){return this;}};
  permission(key)({user:actor(['hrm.view'])},res,()=>called++); assert.equal(status,403); assert.equal(called,0);
  permission(key)({user:actor([key])},res,()=>called++); assert.equal(called,1);
 }
});
test('migration maps only equivalent legacy actions, inserts missing grants and invalidates affected sessions',()=>{
 const sql=read('prisma/migrations/20261203100000_granular_hrm_reference_permissions/migration.sql');
 for(const r of resources) for(const a of actions) assert.ok(sql.includes(`('hrm.${a}', 'hrm.${r}.${a}')`));
 assert.equal((sql.match(/\('hrm\.(?:view|create|update|delete)', 'hrm\./g)||[]).length,16);
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);
 assert.match(sql,/UPDATE "User" u SET "authVersion" = u\."authVersion" \+ 1/);
 assert.match(sql,/WHERE u\."roleId" IN \(SELECT "roleId" FROM inserted\)/);
 assert.doesNotMatch(sql,/DELETE FROM|UPDATE "RolePermission"|UPDATE "Permission"/);
});
