import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createScopedSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const sections=['general','website','app'];const keys=sections.flatMap(s=>['view','update'].map(a=>`settings.${s}.${a}`));
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('administrative section routes, sidebar and actions match backend independent grants',()=>{
 for(const s of sections)for(const g of [...keys,'settings.view','settings.update','settings.financial.view','settings.manage','settings.*','*']){const u=actor(g);const view=`settings.${s}.view`,update=`settings.${s}.update`;for(const p of [`/settings/${s}`,`/settings/${s}/basic`]){assert.equal(hasPermission(view,u),backend.hasPermission(u,view));assert.equal(hasPermission(update,u),backend.hasPermission(u,update));assert.equal(canAccessPath(p,u),hasPermission(view,u));assert.equal(canAccessSidebarItem({path:p},u),hasPermission(view,u));assert.equal(getPermissionForUiAction('view',p),view);assert.equal(getPermissionForUiAction('update',p),update);}}
});
test('scoped form guard rejects changed identity and missing live view or update grants',()=>{
 for(const s of sections){const v=`settings.${s}.view`,w=`settings.${s}.update`;let u=actor(v,w);const guard=createScopedSettingsGuard(s,()=>u);assert.equal(guard('update'),true);u=actor(v);assert.equal(guard('view'),true);assert.equal(guard('update'),false);u=actor(w);assert.equal(guard('update'),false);u={...actor(v,w),companyId:'b'};assert.equal(guard('view'),false);u={...actor(v,w),authVersion:2};assert.equal(guard('update'),false);}
});
test('runtime consumers use limited read API, while administrative forms retain exact guarded API',()=>{
 const files=['App.jsx','routes/PublicOnlyRoute.jsx','pages/UserLogin.jsx','components/ui/Footer.jsx','services/languageService.js','lib/printTemplates.js'];for(const file of files){const source=read(`frontend/src/${file}`);assert.match(source,/getRuntimeSettingsPage\(/);assert.doesNotMatch(source,/getSettingsPage\("(?:general|website|app)"/);}
 assert.match(read('frontend/src/services/settingsService.js'),/\/settings\/runtime\/\$\{section\}\/\$\{page\}/);
 const page=read('frontend/src/pages/settings/SettingsPage.jsx');assert.match(page,/createScopedSettingsGuard\(section.key, undefined, page.key\)/);assert.match(page,/getSettingsPage\(section.key, page.key\)/);assert.match(page,/financialLoaded && !loading && !saving/);assert.match(page,/can\(settingsSectionPermission\(item.key, "view", p.key\)\)/);
 const header=read('frontend/src/components/ui/header.jsx');for(const s of sections)assert.ok(header.includes(`canAccessPath("/settings/${s}", currentUser)`));
});
