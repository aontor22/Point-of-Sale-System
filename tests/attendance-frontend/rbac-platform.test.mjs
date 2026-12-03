import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSuperAdmin, hasPermission, canAccessPath } from '../../frontend/src/utils/permissions.js';
const user={id:'u',roleType:'MANAGER',companyId:'c',permissions:['dashboard.view','superadmin.manage','superadmin.view','*'],role:{name:'Super Admin',slug:'super-admin'}};
test('role names, aliases and wildcard grants cannot impersonate platform identity',()=>{
  for(const roleType of ['MANAGER','ADMIN','SUPERADMIN',undefined]) {
    const actor={...user,roleType}; assert.equal(isSuperAdmin(actor),false); assert.equal(hasPermission('superadmin.manage',actor),false);assert.equal(canAccessPath('/super-admin/companies',actor),false);assert.equal(canAccessPath('/dashboard/admin2',actor),false);
    assert.equal(hasPermission('dashboard.view',actor),true);
  }
  const platform={...user,roleType:'SUPER_ADMIN'}; assert.equal(isSuperAdmin(platform),true); assert.equal(canAccessPath('/dashboard/admin2',platform),true);
});
test('platform analytics route uses the same explicit platform permission in both app and backend',()=>{
 const app=readFileSync(new URL('../../frontend/src/App.jsx',import.meta.url),'utf8');
 const routes=readFileSync(new URL('../../backend/src/modules/dashboard/dashboard.routes.js',import.meta.url),'utf8');
 assert.match(app,/path="\/dashboard\/admin2" element=\{withPermission\("superadmin.view"/);
 assert.match(routes,/router.get\("\/admin2", auth, permission\("superadmin.view"\)/);
});
