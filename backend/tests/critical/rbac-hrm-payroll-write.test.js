"use strict";
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {hasPermission,permission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const actor=(...keys)=>({companyId:'c',roleType:'MANAGER',role:{companyId:'c',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['create','update','delete'].map(a=>`hrm.payroll.${a}`);
test('payroll mutation grants are independent of each other and overtime manage',()=>{
 for(const key of keys){assert.equal(PERMISSION_CATALOG.filter(p=>p.key===key).length,1);for(const other of [...keys,'hrm.payroll.view','hrm.payroll.manage','hrm.attendance.manage','hrm.update'])assert.equal(hasPermission(actor(key),other),key===other);assert.equal(hasPermission(actor('hrm.payroll.manage'),key),false);assert.equal(hasPermission(actor('hrm.manage'),key),true);}
 for(const key of keys){let called=0,status=200;permission(key)({user:actor('hrm.payroll.view')},{status(n){status=n;return this},json(){return this}},()=>called++);assert.equal(status,403);assert.equal(called,0);}
});
test('migration grants only former payroll manager mutations and revokes affected sessions',()=>{
 const sql=fs.readFileSync(path.resolve(__dirname,'../../prisma/migrations/20261203150000_granular_hrm_payroll_write/migration.sql'),'utf8');
 for(const key of keys)assert.ok(sql.includes(`('hrm.payroll.manage', '${key}')`));assert.equal((sql.match(/\('hrm.payroll.manage',/g)||[]).length,3);assert.doesNotMatch(sql,/DELETE FROM|UPDATE "Permission"|UPDATE "RolePermission"/);assert.match(sql,/WHERE u\."roleId" IN \(SELECT "roleId" FROM inserted\)/);
});

test('payroll CRUD uses independent guards, minimal options and write-only responses',()=>{
 const routes=fs.readFileSync(path.resolve(__dirname,'../../src/modules/hrm/hrm.routes.js'),'utf8');
 for(const [method,a,suffix] of [['post','create',''],['put','update','/:id'],['delete','delete','/:id']])assert.ok(routes.includes(`router.${method}("/payroll${suffix}", auth, permission("hrm.payroll.${a}")`));
 assert.ok(routes.includes('anyPermission(["hrm.payroll.view", "hrm.payroll.create", "hrm.payroll.update"]), getPayrollOptions'));
 const ctrl=fs.readFileSync(path.resolve(__dirname,'../../src/modules/hrm/hrm.controller.js'),'utf8');
 assert.match(ctrl,/hasPermission\(actor, "hrm.payroll.view"\) \? normalizeDecimalRow\(publicPayroll\(row\)\) : \{ id: row.id \}/);
 assert.equal((ctrl.match(/payrollMutationForActor\(rows\[0\], req.user\)/g)||[]).length,2);
 assert.match(ctrl,/const getPayrollOptions =[\s\S]*?select: employeeLookupSelect/);
 assert.equal(PERMISSION_CATALOG.length,228);
});
