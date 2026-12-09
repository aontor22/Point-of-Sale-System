import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createScopedSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
import {createBackupGuard} from '../../frontend/src/utils/backupAccess.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware');
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const keys=['view','update','history','export','download','verify','preview'].map(a=>`settings.backup.${a}`);const route='/settings/system/backup';const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('backup permission matching, page, sidebar and UI action labels have backend parity',()=>{
 for(const grant of [...keys,'settings.view','settings.update','settings.system.view','settings.system.update','settings.*','settings.manage','*','auditLogs.view']){const u=actor(grant);for(const key of keys)assert.equal(hasPermission(key,u),backend.hasPermission(u,key),`${grant} -> ${key}`);assert.equal(canAccessPath(route,u),backend.hasPermission(u,keys[0]));assert.equal(canAccessSidebarItem({path:route},u),backend.hasPermission(u,keys[0]));}
 for(const [label,a] of [['view','view'],['update','update'],['Save Settings','update'],['Reset','update'],['Download Backup','export'],['Download','download'],['Verify Backup','verify'],['Verify Latest Stored Backup','verify'],['Preview Restore','preview']])assert.equal(getPermissionForUiAction(label,route),`settings.backup.${a}`);
});
test('backup UI guard checks original actor and live view/action independently, requires history to select stored records',()=>{
 let u=actor(...keys);const guard=createBackupGuard(()=>u);const form=createScopedSettingsGuard('system',()=>u,'backup');
 assert.ok(form('update'));for(const a of ['companies','history','export','download','verify','preview'])assert.ok(guard(a));
 for(const key of keys.slice(1)){u=actor(keys[0],key);assert.equal(form('update'),key===keys[1]);for(const a of ['history','export','verify','preview'])assert.equal(guard(a),key===`settings.backup.${a}`);assert.equal(guard('companies'),['settings.backup.history','settings.backup.export'].includes(key));assert.equal(guard('download'),false);}
 u=actor(keys[0],keys[2],keys[4]);assert.ok(guard('download'));for(const invalid of [{...actor(...keys),id:'different'},{...actor(...keys),companyId:'b'},{...actor(...keys),authVersion:2},actor(...keys.slice(1)),null]){u=invalid;assert.equal(guard('export'),false);assert.equal(form('update'),false);}
});
test('every backup network handler and sensitive download checks exact capability, configuration save stays scoped',()=>{
 const s=read('frontend/src/pages/settings/SettingsPage.jsx');
 for(const [name,a] of [['loadBackupCompanies','companies'],['loadBackupHistory','history'],['loadBackupRecoveryStatus','history'],['handleVerifyStoredBackup','verify'],['handleDownloadStoredBackup','download'],['handleVerifyBackup','verify'],['handlePreviewRestore','preview'],['handleDownloadBackup','export']]){const part=s.split(`const ${name} =`)[1].split('\n  };')[0];assert.ok(part.includes(`!backupAllowed("${a}")`),name);assert.ok(part.indexOf(`!backupAllowed("${a}")`)<part.indexOf('try {'),name);assert.ok(part.split(`!backupAllowed("${a}")`).length>=3,name);}
 for(const a of ['history','preview','verify','export','download'])assert.ok(s.includes(`backupAllowed("${a}") && (`));
 assert.match(s,/const canSavePage = canUpdateSettings && \(!scoped \|\| \(financialLoaded && !loading && !saving\)\)/);assert.doesNotMatch(read('frontend/src/services/backupService.js'),/restore\/apply/);
});
