"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission, permission, anyPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const { employeeLookupSelect, attendanceEmployeeSelect, attendanceEmployeeForActor, employeeMutationForActor, validateEmployeeReferences, employeeFormOptions } = require('../../src/modules/hrm/employee-access.service');
const { persistEmployeeLink } = require('../../src/modules/user/employee-link.service');
const rows = require('../../src/modules/role/permission-catalog.hrm-employees.v1.json');
const read = f => fs.readFileSync(path.resolve(__dirname,'../..',f),'utf8');
const actions = ['view','create','update','delete'];
const keys = actions.map(a=>`hrm.employees.${a}`);
const actor = (...grants) => ({id:'actor',companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function statusFor(guard, user) { let status=200; const res={status(n){status=n;return this},json(){return this}}; guard({user},res,()=>{});return status; }
test('four independent employee CRUD grants; legacy CRUD not runtime aliases',()=>{
 assert.deepEqual(rows.map(r=>r.key),keys);assert.equal(PERMISSION_CATALOG.length,176);
 for(const [i,key] of keys.entries()) {
  assert.equal(PERMISSION_CATALOG.filter(p=>p.key===key).length,1);
  for(const target of keys) assert.equal(hasPermission(actor(key),target),key===target);
  assert.equal(hasPermission(actor(`hrm.${actions[i]}`),key),false);
  assert.equal(hasPermission(actor(key),'hrm.view'),false);
  assert.equal(hasPermission(actor(key),'hrm.attendance.manage'),false);
  assert.equal(hasPermission(actor(key),'hrm.payroll.view'),false);
  for(const broad of ['*','hrm.*','hrm.manage']) assert.equal(hasPermission(actor(broad),key),true);
  assert.equal(statusFor(permission(key),actor()),403);
  assert.equal(statusFor(permission(key),actor(key)),200);
 }
});
test('employee endpoints and form lookup use exact guards; other HRM route guards remain',()=>{
 const src=read('src/modules/hrm/hrm.routes.js');
 for(const [i,a] of actions.entries()) {
  const method=['get','post','put','delete'][i];const suffix=i>1?'/:id':'';
  assert.match(src,new RegExp(`router\\.${method}\\(\\s*"/employees${suffix}",\\s*auth,\\s*permission\\("hrm\\.employees\\.${a}"\\)`));
 }
 assert.ok(src.includes('anyPermission(["hrm.employees.view", "hrm.employees.create", "hrm.employees.update"]), getEmployeeOptions'));
 for(const key of keys) assert.equal(statusFor(anyPermission(keys.slice(0,3)),actor(key)),key.endsWith('.delete')?403:200);
 assert.equal(statusFor(anyPermission(keys.slice(0,3)),actor('hrm.view')),403);
 assert.ok(src.includes('router.get("/options", auth, permission("hrm.view"), getHrmOptions)'));
 assert.ok(src.includes('router.get("/attendance", auth, permission("hrm.attendance.view"), getAttendance)'));
 assert.ok(src.includes('router.get("/leaves", auth, permission("hrm.leaves.view"), getLeaves)'));
 assert.ok(src.includes('router.get("/payroll", auth, permission("hrm.payroll.view"), getPayrolls)'));
});
test('form options only query three company-scoped reference choices, never employees',async()=>{
 const calls=[]; const db=Object.fromEntries(['department','position','shift'].map(model=>[model,{findMany:async args=>{calls.push([model,args]);return [{id:model}];}}]));
 assert.deepEqual(await employeeFormOptions(db,'c'),{departments:[{id:'department'}],positions:[{id:'position'}],shifts:[{id:'shift'}]});
 for(const [,args] of calls){assert.deepEqual(args.where,{companyId:'c'});assert.equal(args.select.id,true);}
 assert.deepEqual(Object.keys(employeeLookupSelect),['id','fullName','employeeNo']);
 assert.deepEqual(Object.keys(attendanceEmployeeSelect),['id','fullName','employeeNo','photo','department','position']);
});
test('write-only employee responses do not disclose old profile fields; attendance-only sees operational fields',()=>{
 const employee={id:'e',fullName:'A',employeeNo:'N',photo:'photo',department:{name:'Dept',companyId:'c'},position:{title:'Role',companyId:'c'},monthlySalary:123,email:'private@example.test',phone:'private',streetAddress:'private',emergencyPhone:'private',notes:'private'};
 for(const key of ['hrm.employees.create','hrm.employees.update','hrm.view','hrm.attendance.manage']){
  assert.deepEqual(employeeMutationForActor(employee,actor(key)),{id:'e'});
  assert.deepEqual(attendanceEmployeeForActor({id:'att',employee},actor(key)),{id:'att',employee:{id:'e',fullName:'A',employeeNo:'N',photo:'photo',department:{name:'Dept'},position:{title:'Role'}}});
 }
 assert.equal(employeeMutationForActor(employee,actor(keys[0])),employee);
 const row={id:'att',employee}; assert.equal(attendanceEmployeeForActor(row,actor(keys[0])),row);
 const src=read('src/modules/hrm/hrm.controller.js');
 assert.match(src,/select: employeeLookupSelect/);assert.match(src,/select: attendanceEmployeeSelect/);
 assert.equal((src.match(/employeeMutationForActor\(normalizeDecimalRow\(employee\), req.user\)/g)||[]).length,2);
 assert.equal((src.match(/attendanceEmployeeForActor\(attendance, req.user\)/g)||[]).length,2);
});
test('new department/designation assignments must be tenant scoped; omitted/cleared values need no reads',async()=>{
 const calls=[];const db=Object.fromEntries(['department','position'].map(model=>[model,{findFirst:async args=>{calls.push([model,args]);return args.where.id==='local'?{id:'local'}:null}}]));
 await validateEmployeeReferences(db,'c',{departmentId:'local',positionId:'local'});
 assert.deepEqual(calls.map(([m,a])=>[m,a.where]),[['department',{id:'local',companyId:'c'}],['position',{id:'local',companyId:'c'}]]);
 await validateEmployeeReferences({},'c',{departmentId:null,positionId:''});
 for(const field of ['departmentId','positionId']) for(const id of ['foreign',{}]) await assert.rejects(validateEmployeeReferences(db,'c',{[field]:id}),{statusCode:400});
});
test('employee-link mutation rejects legacy HRM update before any persistence',async()=>{
 const tx={user:{findFirst:async()=>({id:'target',employeeId:null,roleType:'STAFF'})}};
 await assert.rejects(persistEmployeeLink(tx,{actor:actor('hrm.update'),targetId:'target',employeeId:'e',inTransaction:true},()=>assert.fail('unexpected write')),{statusCode:403});
});
test('migration copies exactly four equivalent grants and invalidates affected sessions',()=>{
 const sql=read('prisma/migrations/20261203110000_granular_hrm_employee_permissions/migration.sql');
 for(const a of actions)assert.ok(sql.includes(`('hrm.${a}', 'hrm.employees.${a}')`));
 assert.equal((sql.match(/\('hrm\.(?:view|create|update|delete)', 'hrm\./g)||[]).length,4);
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);assert.match(sql,/WHERE u\."roleId" IN \(SELECT "roleId" FROM inserted\)/);
 assert.doesNotMatch(sql,/DELETE FROM|UPDATE "Permission"|UPDATE "RolePermission"/);
});
