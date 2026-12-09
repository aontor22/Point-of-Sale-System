import test from 'node:test';import a from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createScopedSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const keys=['view','update','test'].map(x=>`settings.email.${x}`),route='/settings/system/email';
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
test('SMTP route, sidebar and action mapping preserve independent grants and backend parity',()=>{
 for(const g of [...keys,'settings.view','settings.update','settings.system.view','settings.system.update','settings.backup.view','settings.manage','settings.*','*']){const u=actor(g);for(const key of keys)a.equal(hasPermission(key,u),backend.hasPermission(u,key));a.equal(canAccessPath(route,u),backend.hasPermission(u,keys[0]));a.equal(canAccessSidebarItem({path:route},u),backend.hasPermission(u,keys[0]));}for(const [label,key] of [['view',keys[0]],['Save Settings',keys[1]],['Reset',keys[1]],['Test Saved Email',keys[2]],['Save & Test Email',keys[2]]])a.equal(getPermissionForUiAction(label,route),key);
});
test('SMTP form requires original actor, matching view and exact action; test-only does not allow saving',()=>{
 let u=actor(...keys);const guard=createScopedSettingsGuard('system',()=>u,'email');a.ok(guard('test'));a.ok(guard('update'));u=actor(keys[0],keys[2]);a.ok(guard('test'));a.equal(guard('update'),false);u=actor(keys[0],keys[1]);a.ok(guard('update'));a.equal(guard('test'),false);for(const invalid of [actor(keys[2]),{...actor(...keys),authVersion:2},{...actor(...keys),companyId:'b'},null]){u=invalid;a.equal(guard('test'),false);}u=actor(...keys);a.equal(createScopedSettingsGuard('system',()=>u,'security')('test'),false);
});
test('Save & Test checks both live grants before and after save, test-only skips write, and loaded values are required',()=>{
 const s=fs.readFileSync(new URL('../../frontend/src/pages/settings/SettingsPage.jsx',import.meta.url),'utf8'),part=s.split('const handleTestEmail =')[1].split('const handleReset =')[0];a.match(part,/if \(!emailTestAllowed\(\) \|\| \(saveFirst && \(!canSavePage \|\| !financialAuthorized\(\)\)\)\)/);a.match(part,/if \(!financialLoaded \|\| loading \|\| saving \|\| testingEmail\) return/);a.match(part,/if \(saveFirst\) \{[\s\S]*await updateSettingsPage[\s\S]*if \(!emailTestAllowed\(\) \|\| !financialAuthorized\(\)\) return/);a.match(part,/if \(!emailTestAllowed\(\) \|\| \(saveFirst && !financialAuthorized\(\)\)\) return;\s*await testSettingsEmail\(\)/);a.match(s,/emailTestAllowed\(\) && \(/);a.match(s,/handleTestEmail\(canUpdateSettings\)/);a.match(s,/"Test Saved Email"/);
});
