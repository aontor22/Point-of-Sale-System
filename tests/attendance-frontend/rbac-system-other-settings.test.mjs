import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createScopedSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const access=createRequire(import.meta.url)('../../backend/src/modules/settings/settings-access');
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
const grants=['settings.system.view','settings.system.update','settings.other.view','settings.other.update','settings.view','settings.update','settings.financial.view','settings.manage','settings.*','*'];
test('system and other page permissions match backend; deferred pages retain independent legacy authorization',()=>{
 for(const [s,p] of [['system','security'],['system','maintenance'],['system','backup'],['system','email'],['system','audit-log'],['system','cloudinary-usage'],...['printer','barcode','terms','custom-fields','integrations'].map(p=>['other',p])])for(const g of grants){const u=actor(g),route=`/settings/${s}/${p}`;const v=access.settingsPermission(s,p,'view'),w=access.settingsPermission(s,p,'update');assert.equal(canAccessPath(route,u),backend.hasPermission(u,v),`${route}: ${g}`);assert.equal(canAccessSidebarItem({path:route},u),backend.hasPermission(u,v));assert.equal(getPermissionForUiAction('view',route),v);assert.equal(getPermissionForUiAction('update',route),w);}
 assert.equal(canAccessPath('/settings/system',actor(grants[0])),true);assert.equal(canAccessPath('/settings/system',actor('settings.view')),false);assert.equal(canAccessPath('/settings/other',actor(grants[2])),true);
});
test('system and other form authorization is bound to the exact page and original account',()=>{
 for(const [s,p] of [['system','security'],['system','maintenance'],['other','printer']]){const v=`settings.${s}.view`,w=`settings.${s}.update`;let u=actor(v,w);const guard=createScopedSettingsGuard(s,()=>u,p);assert.equal(guard('update'),true);u=actor(v);assert.equal(guard('update'),false);u=actor(w);assert.equal(guard('view'),false);u={...actor(v,w),companyId:'b'};assert.equal(guard('update'),false);u={...actor(v,w),authVersion:2};assert.equal(guard('update'),false);}
});
test('printer runtime requests are limited and menu plus fallback routing enforce page scope',()=>{
 const printing=read('frontend/src/lib/printTemplates.js');for(const p of ['printer','terms'])assert.ok(printing.includes(`getRuntimeSettingsPage("other", "${p}")`));assert.doesNotMatch(printing,/getSettingsPage\(/);
 const page=read('frontend/src/pages/settings/SettingsPage.jsx');assert.match(page,/item.pages.filter\(\(p\) => can\(settingsSectionPermission\(item.key, "view", p.key\)\)\)/);assert.match(page,/createScopedSettingsGuard\(section.key, undefined, page.key\)/);assert.match(page,/financialLoaded && !loading && !saving/);
 const app=read('frontend/src/App.jsx');assert.match(app,/config.section.key !== normalizedSection \|\| \(page && config.page.key !== page\)/);assert.match(app,/settingsSectionPermission\(normalizedSection, "view", config.page.key\)/);
});
