"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission,permission,anyPermission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const rows=require('../../src/modules/role/permission-catalog.hrm-leaves.v1.json');
const actions=['view','create','update','delete'];const keys=actions.map(a=>`hrm.leaves.${a}`);
const actor=(...grants)=>({id:'actor',companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=f=>fs.readFileSync(path.resolve(__dirname,'../..',f),'utf8');
function statusFor(guard,user){let status=200;guard({user},{status(n){status=n;return this},json(){return this}},()=>{});return status;}
test('leave grants are independent of legacy CRUD and other HRM resources',()=>{
 assert.deepEqual(rows.map(p=>p.key),keys);assert.equal(PERMISSION_CATALOG.length,276);
 for(const [i,key] of keys.entries()){
  assert.equal(PERMISSION_CATALOG.filter(p=>p.key===key).length,1);
  for(const target of keys)assert.equal(hasPermission(actor(key),target),key===target);
  assert.equal(hasPermission(actor(`hrm.${actions[i]}`),key),false);
  for(const target of ['hrm.view','hrm.employees.view','hrm.attendance.view','hrm.payroll.view'])assert.equal(hasPermission(actor(key),target),false);
  for(const broad of ['*','hrm.*','hrm.manage'])assert.equal(hasPermission(actor(broad),key),true);
  assert.equal(statusFor(permission(key),actor()),403);assert.equal(statusFor(permission(key),actor(key)),200);
  assert.equal(statusFor(anyPermission(keys.slice(0,3)),actor(key)),i===3?403:200);
 }
});
test('leave routes are scoped and write-only responses omit leave details',()=>{
 const routes=read('src/modules/hrm/hrm.routes.js');
 for(const [i,a] of actions.entries())assert.ok(routes.includes(`router.${['get','post','put','delete'][i]}("/leaves${i>1?'/:id':''}", auth, permission("hrm.leaves.${a}")`));
 assert.ok(routes.includes('anyPermission(["hrm.leaves.view", "hrm.leaves.create", "hrm.leaves.update"]), getLeaveOptions'));
 const src=read('src/modules/hrm/hrm.controller.js');const block=src.split('const getLeaveOptions =')[1].split('const getHolidays =')[0];
 assert.match(block,/select: employeeLookupSelect/);
 assert.ok(block.includes('FROM "Employee" e WHERE e."id"=$3 AND e."companyId"=$2 RETURNING *'));
 assert.ok(block.includes('EXISTS (SELECT 1 FROM "Employee" e WHERE e."id"=$3 AND e."companyId"=$2)'));
 assert.ok(block.includes('hasPermission(actor, "hrm.leaves.view") ? normalizeDecimalRow(row) : { id: row.id }'));
 assert.equal((block.match(/leaveMutationForActor\(rows\[0\], req.user\)/g)||[]).length,2);
});
test('migration backfills only equivalent leave grants and revokes affected sessions',()=>{
 const sql=read('prisma/migrations/20261203140000_granular_hrm_leave_permissions/migration.sql');
 for(const a of actions)assert.ok(sql.includes(`('hrm.${a}', 'hrm.leaves.${a}')`));
 assert.equal((sql.match(/\('hrm\.(?:view|create|update|delete)', 'hrm\./g)||[]).length,4);
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);assert.match(sql,/WHERE u\."roleId" IN \(SELECT "roleId" FROM inserted\)/);
 assert.doesNotMatch(sql,/DELETE FROM|UPDATE "Permission"|UPDATE "RolePermission"/);
});
