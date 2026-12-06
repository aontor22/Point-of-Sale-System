import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['stock.valuation.view','stock.valuation.revalue'];
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('valuation page and actions match backend grants',()=>{
 for(const grant of [...keys,'stock.view','stock.adjust','reports.view','reports.export','products.create','stock.alerts.view','stock.*','stock.manage','*']){
  const user=actor(grant);for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  assert.equal(canAccessPath('/reports/stock-valuation',user),backend.hasPermission(user,keys[0]));assert.equal(canAccessSidebarItem({path:'/reports/stock-valuation'},user),backend.hasPermission(user,keys[0]));
 }
 for(const [label,key] of [['View',keys[0]],['Edit',keys[1]],['Save',keys[1]],['Revalue',keys[1]]])assert.equal(getPermissionForUiAction(label,'/reports/stock-valuation'),key);
 assert.equal(getPermissionForUiAction('Export','/reports/stock-valuation'),null);
 assert.ok(read('frontend/src/App.jsx').includes('withPermission("stock.valuation.view", <StockValuationReport />)'));
});
test('valuation category lookup and revaluation controls require matching permissions',()=>{
 const page=read('frontend/src/pages/stock/StockValuationReport.jsx'),hook=read('frontend/src/pages/stock/logic/useStockValuation.js'),service=read('frontend/src/services/stockService.js');
 assert.ok(page.includes('{canRevalue && <DropdownMenuItem')&&page.includes('open={editOpen && canRevalue && hasPermission("stock.valuation.view")}'));
 assert.ok(page.includes('await getStockValuationOptions()')&&!page.includes('getCreateProductOptions'));assert.ok(service.includes('api.get("/stock/valuation/options")'));
 assert.ok(hook.includes('if (!hasPermission("stock.valuation.view") || !hasPermission("stock.valuation.revalue"))'));assert.ok(hook.includes('if (!hasPermission("stock.valuation.view")) return;'));
 assert.ok(canAccessPath('/reports',actor('reports.view')));assert.equal(canAccessPath('/reports',actor(keys[0])),false);
});
