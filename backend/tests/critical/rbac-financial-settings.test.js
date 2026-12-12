"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission} = require('../../src/middleware/permission.middleware');
const {settingsPermission, requireSettingsView, requireSettingsUpdate, restrictAggregateSettings} = require('../../src/modules/settings/settings-access');
const {PERMISSION_CATALOG} = require('../../src/modules/role/permission-catalog');
const rows = require('../../src/modules/role/permission-catalog.financial-settings.v1.json');
const read = p => fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
const actor = (...grants) => ({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const keys = ['settings.financial.view','settings.financial.update'];
function status(middleware,user,section,page){let code;middleware({user,params:{section,page}},{status(n){code=n;return this},json(){}},()=>{code=200});return code;}
test('financial settings permissions isolate view/update and preserve explicit broad grants',()=>{
 assert.equal(PERMISSION_CATALOG.length,395);assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,395);assert.deepEqual(rows.map(r=>r.key),keys);
 for(const grant of [...keys,'settings.view','settings.update','settings.*','settings.manage','*','finance.view','finance.update'])for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key||['settings.*','settings.manage','*'].includes(grant),`${grant} -> ${key}`);
 for(const key of keys){assert.equal(hasPermission(actor(key),'settings.view'),false);assert.equal(hasPermission(actor(key),'settings.update'),false);}
});
test('financial page middleware shares canonical normalization and protects internal currency storage',()=>{
 for(const [section,page] of [['financial','tax'],[' Financial ','currency'],['FINANCIAL!','expense'],['system','currency'],['SYSTEM','currency!']]){
  assert.equal(settingsPermission(section,page,'view'),keys[0]);assert.equal(status(requireSettingsView,actor(keys[0]),section,page),200);assert.equal(status(requireSettingsView,actor(keys[1]),section,page),403);assert.equal(status(requireSettingsView,actor('settings.view'),section,page),403);assert.equal(status(requireSettingsUpdate,actor('settings.update'),section,page),403);assert.equal(status(requireSettingsUpdate,actor(keys[1]),section,page),200);assert.equal(status(requireSettingsUpdate,null,section,page),401);
 }
 for(const [section,page] of [['system','audit-log']]){assert.equal(status(requireSettingsView,actor(keys[0]),section,page),403);assert.equal(status(requireSettingsUpdate,actor(keys[1]),section,page),403);assert.equal(status(requireSettingsView,actor('settings.audit.view'),section,page),200);assert.equal(status(requireSettingsUpdate,actor('settings.audit.update'),section,page),200);}
});
test('aggregate settings query cannot bypass financial view with section or page filters',()=>{
 const denied={OR:[{section:'financial'},{section:'system',page:'currency'},{section:'general'},{section:'website'},{section:'app'},{section:'other'},{section:'system',page:'security'},{section:'system',page:'maintenance'},{section:'system',page:'audit-log'},{section:'system',page:'backup'},{section:'system',page:'email'},{section:'system',page:'cloudinary-usage'} ]};
 for(const where of [{companyId:'a'},{companyId:'a',section:'financial'},{companyId:'a',section:'system',page:'currency'},{companyId:'a',page:'currency'}]){
  assert.deepEqual(restrictAggregateSettings(where,actor('settings.view')),{...where,NOT:denied});
  assert.deepEqual(restrictAggregateSettings(where,actor('settings.view',keys[0],'settings.general.view','settings.website.view','settings.app.view','settings.other.view','settings.system.view','settings.backup.view','settings.email.view','settings.cloudinary.view','settings.audit.view')),where);
  assert.deepEqual(restrictAggregateSettings(where,actor('settings.manage')),where);
 }
 assert.match(read('backend/src/modules/settings/settings.controller.js'),/where: restrictAggregateSettings\(where, req\.user\)/);
});
test('currency rate mutations and settings routes enforce matching grants and generated contract',()=>{
 const routes=read('backend/src/modules/settings/settings.routes.js'),currency=read('backend/src/modules/currency/currency.routes.js');
 assert.match(routes,/router\.get\("\/:section\/:page", auth, requireSettingsView, getSettingsPage\)/);
 assert.match(routes,/router\.put\("\/:section\/:page", auth, requireSettingsUpdate, updateSettingsPage\)/);
 assert.match(routes,/router\.delete\("\/:section\/:page", auth, requireSettingsUpdate, resetSettingsPage\)/);
 assert.match(routes,/router\.get\("\/", auth, permission\("settings.view"\), getAllSettings\)/);
 assert.match(currency,/router\.put\("\/rates", auth, permission\("settings.financial.update"\)/);
 assert.match(currency,/router\.post\("\/rates\/reset", auth, permission\("settings.financial.update"\)/);
 assert.match(currency,/router\.put\("\/preference", auth, permission\("settings.financial.update"\), updateCurrencyPreference\)/);
 const access=require('../../src/docs/route-access.generated.json');
 for(const [method,action] of [['GET','view'],['PUT','update'],['DELETE','update']])assert.deepEqual(access[`${method} /settings/{section}/{page}`].conditional.map(x=>x.allOf),[[`settings.financial.${action}`],[`settings.general.${action}`],[`settings.website.${action}`],[`settings.app.${action}`],[`settings.other.${action}`],[`settings.system.${action}`],[`settings.audit.${action}`],[`settings.backup.${action}`],[`settings.email.${action}`],[`settings.cloudinary.${action}`],[`settings.${action}`]]);
 assert.deepEqual(access['PUT /currency/rates'].allOf,[keys[1]]);
 assert.deepEqual(access['POST /currency/rates/reset'].allOf,[keys[1]]);
});
test('financial settings migration and seed preserve equivalent existing grants',()=>{
 const sql=read('backend/prisma/migrations/20261208210000_granular_financial_settings_permissions/migration.sql');
 for(const r of rows){assert.ok(sql.includes(`('${r.key}', g.keys && ARRAY['settings.${r.action.split('.')[1]}','settings.*','settings.manage','*'])`));assert.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${r.key}'`));}
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
