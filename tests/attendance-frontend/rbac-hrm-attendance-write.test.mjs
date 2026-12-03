import test from 'node:test';import assert from 'node:assert/strict';import {hasPermission,getPermissionForUiAction,canAccessPath} from '../../frontend/src/utils/permissions.js';
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions});
test('attendance CRUD UI permissions are independent and cannot grant overtime',()=>{
 const keys=['create','update','delete'].map(a=>`hrm.attendance.${a}`);
 for(const key of keys){for(const other of [...keys,'hrm.attendance.view','hrm.attendance.manage','hrm.payroll.manage'])assert.equal(hasPermission(other,actor(key)),key===other);assert.equal(hasPermission(key,actor('hrm.attendance.manage')),false);assert.equal(canAccessPath('/hrm/attendance',actor(key)),false);assert.equal(canAccessPath('/hrm/attendance',actor(key,'hrm.attendance.view')),true);}
 for(const a of ['create','update','delete'])assert.equal(getPermissionForUiAction(a,'/hrm/attendance'),`hrm.attendance.${a}`);
});
