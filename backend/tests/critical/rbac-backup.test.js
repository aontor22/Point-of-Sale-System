'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const fs=require('node:fs');const path=require('node:path');
const {hasPermission,permission,anyPermission}=require('../../src/middleware/permission.middleware');
const {settingsPermission,requireSettingsView,requireSettingsUpdate,restrictAggregateSettings,requireRuntimeSettingsView}=require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const rows=require('../../src/modules/role/permission-catalog.backup.v1.json');
const access=require('../../src/docs/route-access.generated.json');
const keys=['view','update','history','export','download','verify','preview'].map(a=>`settings.backup.${a}`);
const ops=keys.slice(2); const broad=['*','settings.*','settings.manage'];
const actor=(...grants)=>({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
const status=(middleware,user,params={})=>{let code;middleware({user,params},{status(n){code=n;return this},json(){}},()=>{code=200});return code};
test('seven independent backup grants preserve explicit broad grants but not ordinary settings grants',()=>{
 assert.deepEqual(rows.map(r=>r.key),keys);assert.equal(PERMISSION_CATALOG.length,286);assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,286);
 for(const key of keys)for(const g of [...keys,...broad,'settings.view','settings.update','settings.system.view','settings.system.update','auditLogs.view']){
   assert.equal(hasPermission(actor(g),key),g===key||broad.includes(g));
   assert.equal(status(permission(key),actor(g)),g===key||broad.includes(g)?200:403);
 } for(const key of keys){assert.equal(status(permission(key),null),401);assert.equal(status(permission(key),{...actor(key),role:{...actor(key).role,companyId:'b'}}),403);assert.equal(status(permission(key),{...actor(key),role:{...actor(key).role,status:false}}),403);assert.equal(hasPermission(actor(key),'settings.update'),false);assert.equal(hasPermission(actor(key),'settings.view'),false);}
});
test('backup configuration normalizes section/page, isolates update and aggregate read, and is never runtime data',()=>{
 for(const [s,p] of [['system','backup'],[' SYSTEM! ',' BACKUP! ']])for(const [a,m] of [['view',requireSettingsView],['update',requireSettingsUpdate]]){
  assert.equal(settingsPermission(s,p,a),`settings.backup.${a}`);
  for(const key of keys)assert.equal(status(m,actor(key),{section:s,page:p}),key===`settings.backup.${a}`?200:403);
  assert.equal(status(m,actor(`settings.${a}`),{section:s,page:p}),403);
  assert.equal(status(m,null,{section:s,page:p}),401);
 }
 const where={companyId:'a',section:'system',page:'backup'};
 assert.ok(restrictAggregateSettings(where,actor('settings.view')).NOT.OR.some(x=>x.section==='system'&&x.page==='backup'));
 assert.ok(!restrictAggregateSettings(where,actor('settings.view','settings.backup.view')).NOT.OR.some(x=>x.section==='system'&&x.page==='backup'));
 assert.equal(status(requireRuntimeSettingsView,actor('*'),{section:'system',page:'backup'}),404);
});
test('every backup route requires its exact permission before controller or file upload',()=>{
 const src=read('backend/src/modules/backup/backup.routes.js');const map={'GET /backup/history':'history','GET /backup/recovery-status':'history','GET /backup/export':'export','GET /backup/history/{backupId}/download':'download','POST /backup/history/{backupId}/verify':'verify','POST /backup/restore/preview':'preview'};
 for(const [route,a] of Object.entries(map)){assert.equal(access[route].authentication,'jwt');assert.deepEqual(access[route].allOf,[`settings.backup.${a}`]);assert.deepEqual(access[route].anyOf,[]);}
 assert.deepEqual(access['GET /backup/companies'].anyOf,[ops]);assert.equal(access['GET /backup/companies'].authentication,'jwt');for(const key of keys)assert.equal(status(anyPermission(ops),actor(key)),ops.includes(key)?200:403);
 assert.match(src,/auth, permission\("settings\.backup\.preview"\), backupUpload\.single\("backup"\)/);assert.doesNotMatch(src,/permission\("settings\.update"\)|restore\/apply/);
 for(const [method,a] of [['GET','view'],['PUT','update'],['DELETE','update']])assert.ok(access[`${method} /settings/{section}/{page}`].conditional.some(x=>x.when.includes('page=backup')&&x.allOf[0]===`settings.backup.${a}`));
});
test('migration maps view separately from previous operation/update rights, with additive catalog and seed only',()=>{
 const sql=read('backend/prisma/migrations/20261209160000_granular_backup_permissions/migration.sql');
 for(const row of rows){const prior=row.key.endsWith('.view')?'view':'update';assert.ok(sql.includes(`('${row.key}', g.keys && ARRAY['settings.${prior}','settings.*','settings.manage','*'])`));assert.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${row.key}'`));}
 assert.match(sql,/ON CONFLICT \("key"\) DO NOTHING/);assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.match(sql,/WHERE "roleId" IN \(SELECT "roleId" FROM inserted\)/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE|ALTER TABLE|TRUNCATE/i);
});
