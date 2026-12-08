import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createFinancialSettingsGuard} from '../../frontend/src/utils/financialSettingsAccess.js';
const require=createRequire(import.meta.url),backend=require('../../backend/src/middleware/permission.middleware');
const keys=['settings.financial.view','settings.financial.update'];
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('financial settings permission, route, sidebar and UI action parity',()=>{
 for(const grant of [...keys,'settings.view','settings.update','settings.*','settings.manage','*','finance.update']){
  const u=actor(grant);for(const key of keys)assert.equal(hasPermission(key,u),backend.hasPermission(u,key));
  for(const p of ['','/tax','/currency','/payment-methods','/expense','/invoice-payment']){
   const path=`/settings/financial${p}`;assert.equal(canAccessPath(path,u),hasPermission(keys[0],u));assert.equal(canAccessSidebarItem({path},u),canAccessPath(path,u));
   assert.equal(getPermissionForUiAction('view',path),keys[0]);assert.equal(getPermissionForUiAction('update',path),keys[1]);
  }
 }
 const only=actor(keys[0]);for(const path of ['/settings/system','/settings/system/backup','/settings/general/localization','/settings/app/pos-settings','/settings/other/printer','/settings/unknown'])assert.equal(canAccessPath(path,only),false);
 assert.equal(canAccessPath('/settings/FINANCIAL/tax',only),true);
});
test('financial settings form guard requires matching owner and live view/update grants',()=>{
 let u=actor(...keys);const guard=createFinancialSettingsGuard(()=>u);assert.equal(guard('view'),true);assert.equal(guard('update'),true);
 for(const changed of [{...u,companyId:'b'},{...u,id:'v'},{...u,authVersion:2},null]){u=changed;assert.equal(guard('view'),false);assert.equal(guard('update'),false);}
 u=actor(keys[0]);assert.equal(guard('view'),true);assert.equal(guard('update'),false);u=actor(keys[1]);assert.equal(guard('view'),false);assert.equal(guard('update'),false);
});
test('settings routes use scoped guard and financial save/reset require successfully loaded values',()=>{
 const app=read('frontend/src/App.jsx'),page=read('frontend/src/pages/settings/SettingsPage.jsx');
 assert.match(app,/permission=\{settingsSectionPermission\(normalizedSection, "view", config.page.key\)\}/);
 assert.match(app,/key=\{scoped \? identity : "legacy-settings"\}/);
 assert.match(app,/path="\/settings\/:section\/:page" element=\{<ScopedSettingsPage \/>\}/);
 assert.match(page,/financialLoaded && !loading && !saving/);
 assert.match(page,/response\?\.section !== section.key \|\| response\?\.page !== page.key/);
 assert.match(page,/if \(!canSavePage \|\| \(scoped && !financialAuthorized\(\)\)\)/);
 assert.match(page,/SETTINGS_SECTIONS\.filter/);
 assert.match(page,/saveCurrencyRates\(getCurrencyRatesPayload\(payloadValues\)\);\s*if \(!financialAuthorized\(\)\) return/);
 assert.match(page,/resetCurrencyRates\(\);\s*if \(!financialAuthorized\(\)\) return/);
});
