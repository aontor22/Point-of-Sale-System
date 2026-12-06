import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['view','update','generate'].map(k=>'stock.alerts.'+k);
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('alert page, actions and sidebar agree with backend independently',()=>{
 for(const grant of [...keys,'stock.view','stock.update','stock.count.view','products.create','products.update','products.low-stock.view','products.expired.view','stock.*','stock.manage','*']){
  const user=actor(grant);for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  assert.equal(canAccessPath('/stock/alert-settings',user),backend.hasPermission(user,keys[0]));assert.equal(canAccessSidebarItem({path:'/stock/alert-settings'},user),backend.hasPermission(user,keys[0]));
 }
 for(const [label,action] of [['View','view'],['Edit Alert Qty','update'],['Save','update'],['Generate Alerts','generate']])assert.equal(getPermissionForUiAction(label,'/stock/alert-settings'),'stock.alerts.'+action);
 assert.ok(read('frontend/src/App.jsx').includes('withPermission("stock.alerts.view", <StockAlertSetting />)'));
});
test('alert UI guards and scoped filters preserve existing review pages',()=>{
 const page=read('frontend/src/pages/stock/StockAlertSetting.jsx'),hook=read('frontend/src/pages/stock/logic/useStockAlertSetting.js'),service=read('frontend/src/services/stockAlertService.js');
 assert.ok(page.includes('{canGenerate && <Button')&&page.includes('{canUpdate && <DropdownMenuItem')&&page.includes('open={editOpen && canUpdate && can("stock.alerts.view")}'));
 assert.ok(page.includes('await getStockAlertOptions()'));assert.ok(!page.includes('getCreateProductOptions'));assert.ok(service.includes('api.get("/stock-alert-settings/options")'));
 for(const [name,key] of [['handleEditSave','update'],['handleGenerateAlerts','generate']])assert.ok(hook.slice(hook.indexOf('const '+name+' = async'),hook.indexOf('const '+name+' = async')+220).includes('if (!can("stock.alerts.view") || !can("stock.alerts.'+key+'")) return;'));
 assert.ok(canAccessPath('/products/low-stock',actor('products.low-stock.view')));assert.ok(canAccessPath('/products/expired',actor('products.expired.view')));
 assert.equal(canAccessPath('/products/low-stock',actor('stock.alerts.view')),false);assert.equal(canAccessPath('/products/expired',actor('stock.alerts.view')),false);
});
