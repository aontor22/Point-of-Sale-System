import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const {PERMISSION_CATALOG}=require('../../backend/src/modules/role/permission-catalog.js');
const actor=(...keys)=>({id:'qa',companyId:'tenant',roleType:'STAFF',permissions:keys,role:{companyId:'tenant',status:true,permissions:keys.map(key=>({permission:{key}}))}});
test('every single assignable catalog grant agrees on backend and frontend; role management has matching page access',()=>{
 const keys=PERMISSION_CATALOG.map(p=>p.key);
 for(const grant of keys){const u=actor(grant);for(const key of keys)assert.equal(hasPermission(key,u),backend.hasPermission(u,key),`${grant} -> ${key}`);}
 const route='/user/roles-permission';
 for(const grant of ['roles.view','roles.manage','roles.*','*','users.view','settings.view','dashboard.view']){
  const u=actor(grant);
  assert.equal(canAccessPath(route,u),backend.hasPermission(u,'roles.view'),grant);
  assert.equal(canAccessSidebarItem({path:route},u),backend.hasPermission(u,'roles.view'),grant);
  assert.equal(hasPermission('roles.manage',u),backend.hasPermission(u,'roles.manage'),grant);
  assert.equal(hasPermission('superadmin.manage',u),false,grant);
 }
 assert.equal(getPermissionForUiAction('view',route),'roles.view');
 assert.equal(getPermissionForUiAction('update',route),'roles.update');
});
