"use strict";
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {hasPermission,permission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const actor=(...keys)=>({companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const view='hrm.attendance.view';
test('attendance read is independent from legacy, mutation and other HRM grants',()=>{
 assert.equal(PERMISSION_CATALOG.filter(p=>p.key===view).length,1);
 for(const key of ['hrm.view','hrm.attendance.manage','hrm.employees.view','hrm.payroll.view']){
  assert.equal(hasPermission(actor(key),view),false);assert.equal(hasPermission(actor(view),key),false);
 }
 for(const key of ['*','hrm.*','hrm.manage'])assert.equal(hasPermission(actor(key),view),true);
 let called=0,status=200;permission('hrm.attendance.manage')({user:actor(view)},{status(n){status=n;return this},json(){return this}},()=>called++);assert.equal(status,403);assert.equal(called,0);
});
test('read endpoints and payroll reviews retain independent permissions',()=>{
 const routes=read('src/modules/hrm/hrm.routes.js');
 for(const [url,handler] of [['/attendance','getAttendance'],['/attendance/options','getAttendanceOptions']])assert.ok(routes.includes(`router.get("${url}", auth, permission("${view}"), ${handler})`));
 for(const line of routes.split('\n').filter(l=>l.includes('router.')&&l.includes('overtime-')||l.includes('router.get("/payroll/:id/attendance-preview"'))){assert.ok(line.includes(`permission("${view}")`),line);assert.ok(line.includes('permission("hrm.payroll.view")'),line);if(line.includes('router.post(')){assert.ok(line.includes('permission("hrm.attendance.manage")'));assert.ok(line.includes('permission("hrm.payroll.manage")'));}}
 for(const [method,suffix,action] of [['post','','create'],['put','/:id','update'],['delete','/:id','delete']])assert.ok(routes.includes(`router.${method}(\n  "/attendance${suffix}",\n  auth,\n  permission("hrm.attendance.${action}"),`));
 const controller=read('src/modules/hrm/hrm.controller.js');const options=controller.split('const getAttendanceOptions =')[1].split('const getAttendance =')[0];assert.match(options,/where: \{ companyId: req.user.companyId \}, select: employeeLookupSelect/);assert.doesNotMatch(options,/getHrmOptions|include:/);
});
test('one-time migration copies only the equivalent read grant and revokes affected sessions',()=>{
 const sql=read('prisma/migrations/20261203120000_granular_hrm_attendance_read/migration.sql');assert.match(sql,/\('hrm.view', 'hrm.attendance.view'\)/);assert.doesNotMatch(sql,/hrm.attendance.manage|DELETE FROM|UPDATE "Permission"|UPDATE "RolePermission"/);assert.match(sql,/WHERE u."roleId" IN \(SELECT "roleId" FROM inserted\)/);
});
