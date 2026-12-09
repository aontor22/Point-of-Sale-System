'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {hasPermission}=require('../../src/middleware/permission.middleware');
const {settingsPermission,requireSettingsView,requireSettingsUpdate,restrictAggregateSettings,runtimeKeys,runtimeStoredKeys,projectRuntimeSettings,requireRuntimeSettingsView}=require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const rows=require('../../src/modules/role/permission-catalog.administrative-settings.v1.json');
const sections=['general','website','app'];const keys=sections.flatMap(s=>['view','update'].map(a=>`settings.${s}.${a}`));
const actor=(...grants)=>({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
function status(m,user,section,page){let code;m({user,params:{section,page}},{status(n){code=n;return this},json(){}},()=>{code=200});return code;}
test('administrative settings independently authorize each section and action, preserving broad grants',()=>{
 assert.deepEqual(rows.map(r=>r.key),keys);assert.equal(PERMISSION_CATALOG.length,283);assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,283);
 for(const s of sections)for(const a of ['view','update']){const key=`settings.${s}.${a}`;const middleware=a==='view'?requireSettingsView:requireSettingsUpdate;assert.equal(settingsPermission(` ${s.toUpperCase()}! `,'basic',a),key);for(const g of [...keys,'settings.view','settings.update','settings.financial.view','settings.*','settings.manage','*'])assert.equal(status(middleware,actor(g),s,'basic'),hasPermission(actor(g),key)?200:403);assert.equal(status(middleware,null,s,'basic'),401);}
});
test('aggregate query removes each unauthorized section independently even with a direct filter',()=>{
 for(const s of sections){const where={companyId:'a',section:s};const result=restrictAggregateSettings(where,actor('settings.view',`settings.${s}.view`));assert.equal(result.section,s);assert.equal(result.companyId,'a');assert.ok(!result.NOT.OR.some(r=>r.section===s));for(const other of sections.filter(x=>x!==s))assert.ok(result.NOT.OR.some(r=>r.section===other));}
 assert.deepEqual(restrictAggregateSettings({companyId:'a'},actor('settings.manage')),{companyId:'a'});
});
test('runtime reads allow only supported pages and legacy or exact section read grants',()=>{
 for(const [s,p] of [['general','localization'],['general','company-profile'],['general','invoice-receipt'],['app','basic'],['app','appearance'],['app','pos-settings'],['website','footer']]){assert.ok(runtimeKeys(s,p));assert.equal(status(requireRuntimeSettingsView,actor('settings.view'),s,p),200);assert.equal(status(requireRuntimeSettingsView,actor(`settings.${s}.view`),s,p),200);assert.equal(status(requireRuntimeSettingsView,actor(`settings.${s}.update`),s,p),403);assert.equal(status(requireRuntimeSettingsView,actor('settings.financial.view'),s,p),403);assert.equal(status(requireRuntimeSettingsView,actor(`settings.${sections.find(x=>x!==s)}.view`),s,p),403);assert.equal(status(requireRuntimeSettingsView,null,s,p),401);}
 for(const [s,p] of [['system','email'],['financial','tax'],['general','notifications'],['app','mobile'],['website','seo']])assert.equal(status(requireRuntimeSettingsView,actor('*'),s,p),404);
});
test('runtime projection is scalar-only and minimal, supports stored key aliases, and query is tenant-scoped',()=>{
 const keys=runtimeKeys('app','basic');const allowed=runtimeStoredKeys(keys);assert.ok(allowed.includes('appname'));assert.ok(allowed.includes('app-name'));assert.ok(!allowed.includes('password'));
 assert.deepEqual(projectRuntimeSettings([{key:'app-name',value:'"Example"'},{key:'sessiontimeout',value:'45'},{key:'autorefreshdashboard',value:'false'},{key:'defaultlanding',value:'{"private":"secret"}'},{key:'password',value:'"secret"'}],keys),{appName:'Example',sessionTimeout:45,autoRefreshDashboard:false});
 const controller=read('backend/src/modules/settings/settings.controller.js');assert.match(controller,/where: \{ companyId, section, page, key: \{ in: runtimeStoredKeys\(keys\) \} \}/);assert.match(controller,/select: \{ key: true, value: true \}/);
 assert.match(read('backend/src/modules/settings/settings.routes.js'),/router\.get\("\/runtime\/:section\/:page", auth, requireRuntimeSettingsView, getRuntimeSettingsPage\)/);
 assert.deepEqual(require('../../src/docs/route-access.generated.json')['GET /settings/runtime/{section}/{page}'].anyOf,[['settings.view','settings.general.view','settings.website.view','settings.app.view','settings.other.view']]);
});
test('administrative migration only adds equivalent role grants and seed definitions',()=>{
 const sql=read('backend/prisma/migrations/20261208220000_granular_administrative_settings_permissions/migration.sql');for(const k of keys){assert.ok(sql.includes(`('${k}', g.keys && ARRAY['settings.${k.split('.').at(-1)}','settings.*','settings.manage','*'])`));assert.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${k}'`));}assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
