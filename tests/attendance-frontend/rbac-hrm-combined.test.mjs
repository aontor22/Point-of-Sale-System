import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { hasPermission, canAccessPath, getPermissionForUiAction } from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const resources=['departments','designations','shifts','holidays','employees','attendance','leaves','payroll'];
const actions=['view','create','update','delete'];
const keys=resources.flatMap(r=>actions.map(a=>`hrm.${r}.${a}`));
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions,role:{companyId:'c',permissions:permissions.map(key=>({permission:{key}}))}});
const pathFor=r=>`/hrm/${r==='designations'?'designation':r}`;
test('all 32 HRM CRUD permissions are independent on both backend and frontend',()=>{
 for(const key of keys)for(const target of keys){const u=actor(key);assert.equal(backend.hasPermission(u,target),key===target);assert.equal(hasPermission(target,u),key===target);}
 for(const r of resources)for(const a of actions){const key=`hrm.${r}.${a}`;assert.equal(getPermissionForUiAction(a,pathFor(r)),key);for(const other of resources)assert.equal(canAccessPath(pathFor(other),actor(key)),r===other&&a==='view');}
});
test('existing explicit broad HRM grants match backend without expanding ordinary CRUD or overtime-only grants',()=>{
 const targets=[...keys,'hrm.attendance.manage','hrm.payroll.manage'];
 for(const grant of ['*','hrm.*','hrm.manage','hrm.view','hrm.create','hrm.update','hrm.delete','hrm.attendance.manage','hrm.payroll.manage','products.view',...keys])for(const target of targets){const u=actor(grant);assert.equal(hasPermission(target,u),backend.hasPermission(u,target),`${grant} -> ${target}`);}
 for(const grant of ['*','hrm.*','hrm.manage']){for(const r of resources)assert.equal(canAccessPath(pathFor(r),actor(grant)),true);assert.equal(hasPermission('superadmin.view',actor(grant)),false);}
});
