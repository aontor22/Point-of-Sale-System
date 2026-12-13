'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {hasPermission}=require('../../src/middleware/permission.middleware');
const {settingsPermission,requireSettingsView,requireSettingsUpdate,restrictAggregateSettings,runtimeKeys,runtimeStoredKeys,projectRuntimeSettings,requireRuntimeSettingsView}=require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const rows=require('../../src/modules/role/permission-catalog.system-other-settings.v1.json');
const keys=['settings.system.view','settings.system.update','settings.other.view','settings.other.update'];
const actor=(...grants)=>({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
function status(m,user,section,page){let code;m({user,params:{section,page}},{status(n){code=n;return this},json(){}},()=>{code=200});return code;}
test('system and other configuration grants are independent with canonical scope and explicit broad grants',()=>{
 assert.deepEqual(rows.map(r=>r.key),keys);assert.equal(PERMISSION_CATALOG.length,395);assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,395);
 for(const [s,p] of [['system','security'],[' SYSTEM! ','Maintenance!'],['other','printer'],['other','barcode'],['other','terms'],['other','custom-fields'],['other','integrations']])for(const a of ['view','update']){const key=`settings.${s.trim().toLowerCase().replace('!','')}.${a}`;const m=a==='view'?requireSettingsView:requireSettingsUpdate;assert.equal(settingsPermission(s,p,a),key);for(const grant of [...keys,'settings.view','settings.update','settings.financial.view','settings.manage','settings.*','*'])assert.equal(status(m,actor(grant),s,p),hasPermission(actor(grant),key)?200:403);assert.equal(status(m,null,s,p),401);}
});
test('deferred system operations retain legacy authorization; internal currency stays financial',()=>{
 for(const p of ['unknown'])for(const a of ['view','update']){const m=a==='view'?requireSettingsView:requireSettingsUpdate;assert.equal(settingsPermission('system',p,a),`settings.${a}`);assert.equal(status(m,actor(`settings.system.${a}`),'system',p),403);assert.equal(status(m,actor(`settings.${a}`),'system',p),200);}
 assert.equal(settingsPermission('system','CURRENCY!','update'),'settings.financial.update');
 const routes=read('backend/src/modules/settings/settings.routes.js');assert.match(routes,/permission\("settings.email.test"\), emailTestActorLimit, emailTestCompanyLimit, testSettingsEmail/);assert.match(routes,/permission\("settings.cloudinary.view"\), getCloudinaryUsage/);
 assert.match(read('backend/src/modules/backup/backup.routes.js'),/permission\("settings.backup.export"\)/);
});
test('aggregate filtering denies system configuration and other settings independently of legacy permission',()=>{
 const where={companyId:'a',section:'system'};const denied=restrictAggregateSettings(where,actor('settings.view'));assert.equal(denied.companyId,'a');assert.equal(denied.section,'system');assert.ok(denied.NOT.OR.some(x=>x.section==='system'&&x.page==='security'));assert.ok(denied.NOT.OR.some(x=>x.section==='system'&&x.page==='maintenance'));assert.ok(denied.NOT.OR.some(x=>x.section==='other'));assert.ok(!denied.NOT.OR.some(x=>x.section==='system'&&!x.page));
 const partial=restrictAggregateSettings(where,actor('settings.view','settings.system.view'));assert.ok(!partial.NOT.OR.some(x=>x.section==='system'&&x.page==='security'));assert.ok(partial.NOT.OR.some(x=>x.section==='system'&&x.page==='currency'));assert.ok(partial.NOT.OR.some(x=>x.section==='other'));
 const other=restrictAggregateSettings(where,actor('settings.view','settings.other.view'));assert.ok(!other.NOT.OR.some(x=>x.section==='other'));assert.ok(other.NOT.OR.some(x=>x.section==='system'&&x.page==='maintenance'));assert.deepEqual(restrictAggregateSettings(where,actor('settings.manage')),where);
});
test('printer and terms runtime projection preserves only consumed scalar values and legacy read grant',()=>{
 for(const p of ['printer','terms']){const ks=runtimeKeys('other',p);assert.ok(ks);assert.equal(status(requireRuntimeSettingsView,actor('settings.view'),'other',p),200);assert.equal(status(requireRuntimeSettingsView,actor(keys[2]),'other',p),200);assert.equal(status(requireRuntimeSettingsView,actor(keys[3]),'other',p),403);assert.equal(status(requireRuntimeSettingsView,actor(keys[0]),'other',p),403);assert.equal(status(requireRuntimeSettingsView,null,'other',p),401);assert.ok(!runtimeStoredKeys(ks).includes('password'));}
 assert.deepEqual(projectRuntimeSettings([{key:'papersize',value:'"58mm"'},{key:'printcopies',value:'2'},{key:'printlogo',value:'false'},{key:'password',value:'"private"'}],runtimeKeys('other','printer')),{paperSize:'58mm',printCopies:2,printLogo:false});
 assert.deepEqual(projectRuntimeSettings([{key:'saleterms',value:'"terms"'},{key:'showtermsoninvoice',value:'true'},{key:'purchaseTerms',value:'"not consumed"'}],runtimeKeys('other','terms')),{saleTerms:'terms',showTermsOnInvoice:true});
 for(const p of ['integrations','custom-fields','barcode'])assert.equal(status(requireRuntimeSettingsView,actor('*'),'other',p),404);
});
test('migration and documented conditional permissions preserve equivalent grants and scope',()=>{
 const sql=read('backend/prisma/migrations/20261208230000_granular_system_other_settings_permissions/migration.sql');for(const k of keys){assert.ok(sql.includes(`('${k}', g.keys && ARRAY['settings.${k.split('.').at(-1)}','settings.*','settings.manage','*'])`));assert.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${k}'`));}assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
 const docs=require('../../src/docs/route-access.generated.json');for(const [m,a] of [['GET','view'],['PUT','update'],['DELETE','update']]){const c=docs[`${m} /settings/{section}/{page}`].conditional;assert.ok(c.some(x=>x.allOf.includes(`settings.system.${a}`)&&x.when.includes('security')));assert.ok(c.some(x=>x.allOf.includes(`settings.other.${a}`)));}assert.ok(docs['GET /settings/runtime/{section}/{page}'].anyOf[0].includes(keys[2]));
});
