"use strict";
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {hasPermission,permission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const actor=(...keys)=>({companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['create','update','delete'].map(a=>`hrm.attendance.${a}`);
test('attendance mutation grants are independent of each other and overtime manage',()=>{
 for(const key of keys){assert.equal(PERMISSION_CATALOG.filter(p=>p.key===key).length,1);for(const other of [...keys,'hrm.attendance.view','hrm.attendance.manage','hrm.payroll.manage','hrm.update'])assert.equal(hasPermission(actor(key),other),key===other);assert.equal(hasPermission(actor('hrm.attendance.manage'),key),false);assert.equal(hasPermission(actor('hrm.manage'),key),true);}
 for(const key of keys){let called=0,status=200;permission(key)({user:actor('hrm.attendance.view')},{status(n){status=n;return this},json(){return this}},()=>called++);assert.equal(status,403);assert.equal(called,0);}
});
test('migration grants only former attendance manager mutations and revokes affected sessions',()=>{
 const sql=fs.readFileSync(path.resolve(__dirname,'../../prisma/migrations/20261203130000_granular_hrm_attendance_write/migration.sql'),'utf8');
 for(const key of keys)assert.ok(sql.includes(`('hrm.attendance.manage', '${key}')`));assert.equal((sql.match(/\('hrm.attendance.manage',/g)||[]).length,3);assert.doesNotMatch(sql,/DELETE FROM|UPDATE "Permission"|UPDATE "RolePermission"/);assert.match(sql,/WHERE u\."roleId" IN \(SELECT "roleId" FROM inserted\)/);
});
