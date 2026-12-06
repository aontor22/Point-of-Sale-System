import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction,getPermissionForPath} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
const NEW=['view','create','update','delete'].map(x=>'stock.adjustments.'+x);
test('frontend and backend agree for every adjustment permission and every grant shape',()=>{
 for(const key of [...NEW,'stock.view','stock.adjust','stock.delete','stock.transfer','stock.batches.view','stock.manage.update','stock.*','stock.manage','*','reports.export','products.update']){
  const user=actor(key);
  for(const required of NEW) assert.equal(hasPermission(required,user),backend.hasPermission(user,required),`${key} -> ${required}`);
 }
});
test('the adjustment page opens only with its own view right; legacy stock rights no longer open it by themselves',()=>{
 assert.equal(getPermissionForPath('/stock/adjustment'),'stock.adjustments.view');
 for(const key of ['stock.adjustments.view','stock.*','stock.manage','*']){const u=actor(key);assert.equal(canAccessPath('/stock/adjustment',u),true,key);assert.equal(canAccessSidebarItem({path:'/stock/adjustment'},u),true,key);}
 for(const key of ['stock.view','stock.adjust','stock.delete','stock.adjustments.create','stock.adjustments.update','stock.adjustments.delete','stock.batches.view','products.update']){const u=actor(key);assert.equal(canAccessPath('/stock/adjustment',u),false,key);assert.equal(canAccessSidebarItem({path:'/stock/adjustment'},u),false,key);}
 assert.equal(canAccessPath('/stock/batches',actor('stock.adjustments.view')),false);
 assert.equal(canAccessPath('/stock/transfer',actor('stock.adjustments.view')),false);
});
test('page actions resolve to their own adjustment permission, while export and other pages keep existing rules',()=>{
 const p='/stock/adjustment';
 assert.equal(getPermissionForUiAction('view',p),'stock.adjustments.view');
 assert.equal(getPermissionForUiAction('Add Adjustment',p),'stock.adjustments.create');
 assert.equal(getPermissionForUiAction('create',p),'stock.adjustments.create');
 assert.equal(getPermissionForUiAction('edit',p),'stock.adjustments.update');
 assert.equal(getPermissionForUiAction('delete',p),'stock.adjustments.delete');
 assert.equal(getPermissionForUiAction('export',p),'reports.export');
 assert.equal(getPermissionForUiAction('create','/stock/transfer'),'stock.transfers.create');
 assert.equal(getPermissionForUiAction('create','/stock/batches'),'stock.batches.create');
});
test('route, hook handlers and page controls enforce the independent grants',()=>{
 const app=read('frontend/src/App.jsx'),hook=read('frontend/src/pages/stock/logic/useStockAdjustment.js'),page=read('frontend/src/pages/stock/StockAdjustment.jsx');
 assert.ok(app.includes('<Route path="/stock/adjustment" element={withPermission("stock.adjustments.view", <StockAdjustment />)} />'));
 assert.ok(hook.includes('const handleAddSave = async (data) => {\n    if (!hasPermission("stock.adjustments.create")'));
 assert.ok(hook.includes('const handleEditSave = async (data) => {\n    if (!hasPermission("stock.adjustments.update")'));
 const del=hook.slice(hook.indexOf('const handleDelete'),hook.indexOf('const handleToggleAllOnPage'));
 assert.equal((del.match(/hasPermission\("stock\.adjustments\.delete"\)/g)||[]).length,2);
 assert.ok(page.includes('permission="stock.adjustments.create"'));
 assert.ok(page.includes('{canUpdate && (')&&page.includes('{canDelete && ('));
 assert.ok(page.includes('hasPermission("stock.adjustments.update")')&&page.includes('hasPermission("stock.adjustments.delete")'));
 for(const k of ['createStockAdjustment(buildPayload(data))','updateStockAdjustment(selectedItem.id, buildPayload(data))','deleteStockAdjustment(row.id)']) assert.ok(hook.includes(k),k);
 assert.ok(read('frontend/src/pages/stock/logic/useStockValuation.js').includes('hasPermission("stock.valuation.revalue")'));
});

test('the Stock Transfer page loads its lookups from its own endpoint and keeps its own page permission',()=>{
 const hook=read('frontend/src/pages/stock/logic/useStockTransfer.js'),service=read('frontend/src/services/stockService.js');
 assert.ok(hook.includes('getStockTransferOptions')&&!hook.includes('getStockAdjustmentOptions'));
 assert.ok(service.includes('api.get("/stock/transfers/options")'));
 assert.equal(getPermissionForPath('/stock/transfer'),'stock.transfers.view');
 for(const grant of NEW){const u=actor(grant);assert.equal(canAccessPath('/stock/transfer',u),false,grant);}
 for(const grant of ['stock.transfer','stock.view']){assert.equal(canAccessPath('/stock/adjustment',actor(grant)),false,grant);}
 assert.equal(canAccessPath('/stock/transfer',actor('stock.transfer')),false);
 assert.equal(canAccessPath('/stock/transfer',actor('stock.transfers.view')),true);
 assert.equal(getPermissionForUiAction('create','/stock/transfer'),'stock.transfers.create');
});
