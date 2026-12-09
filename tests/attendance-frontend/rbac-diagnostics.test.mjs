import test from 'node:test';import a from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createScopedSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const keys=['settings.cloudinary.view','settings.cloudinary.update','settings.health.view'],route='/settings/system/cloudinary-usage';
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
test('Cloudinary route and sidebar plus diagnostics permission parity',()=>{
 for(const g of [...keys,'settings.view','settings.update','settings.system.view','settings.system.update','settings.email.view','settings.manage','settings.*','*']){const u=actor(g);for(const key of keys)a.equal(hasPermission(key,u),backend.hasPermission(u,key));a.equal(canAccessPath(route,u),backend.hasPermission(u,keys[0]));a.equal(canAccessSidebarItem({path:route},u),backend.hasPermission(u,keys[0]));}a.equal(getPermissionForUiAction('view',route),keys[0]);a.equal(getPermissionForUiAction('Refresh',route),keys[0]);a.equal(getPermissionForUiAction('update',route),keys[1]);
});
test('Cloudinary read guard binds original actor and live permission',()=>{
 let u=actor(keys[0]);const guard=createScopedSettingsGuard('system',()=>u,'cloudinary-usage');a.ok(guard('view'));a.equal(guard('update'),false);u=actor(keys[2]);a.equal(guard('view'),false);u={...actor(keys[0]),authVersion:2};a.equal(guard('view'),false);u={...actor(keys[0]),companyId:'b'};a.equal(guard('view'),false);
});
test('Cloudinary read-only page hides shared quota and guards refresh and responses',()=>{
 const page=fs.readFileSync(new URL('../../frontend/src/pages/settings/SettingsPage.jsx',import.meta.url),'utf8');a.match(page,/usage\.account && <section/);a.match(page,/filter\(item => item.label !== "Cloud Plan" \|\| usage.account\)/);a.match(page,/!isCloudinaryUsagePage\(section.key, page.key\) \|\| !financialGuard\("view"\)/);a.match(page,/!signal\?\.aborted && financialGuard\("view"\)/);a.match(page,/const canUpdateSettings = !isCloudinaryUsagePage/);
});
