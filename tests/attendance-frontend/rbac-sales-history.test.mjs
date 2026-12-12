import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { canAccessPath, canAccessSidebarItem, getPermissionForUiAction, hasPermission } from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions,role:{companyId:'c',permissions:permissions.map(key=>({permission:{key}}))}});
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const pages=['split-hold-bill','return-exchange','multi-payment-support'];
test('sales history pages and sidebar use sales.view while registers use pos.view',()=>{
 const app=read('frontend/src/App.jsx'), routes=read('backend/src/modules/sale/sale.routes.js');
 for(const page of pages){const path='/sales/pos/'+page;assert.equal(canAccessPath(path,actor('sales.view')),true);assert.equal(canAccessSidebarItem({path},actor('sales.view')),true);assert.equal(canAccessPath(path,actor('pos.view')),false);assert.equal(canAccessPath(path,actor('sales.update')),false);assert.equal(getPermissionForUiAction('update',path),'sales.update');assert.equal(getPermissionForUiAction('view',path),'sales.view');assert.ok(app.includes('path="'+path+'" element={withPermission("sales.view"'));const api=page==='split-hold-bill'?page+'s':page;assert.match(routes,new RegExp('"/pos/'+api+'",\\s*auth,\\s*permission\\("sales.view"\\)'));}
 for(const i of [1,2,3]){const p='/sales/pos/pos-'+i;assert.equal(canAccessPath(p,actor('pos.view')),true);assert.equal(canAccessPath(p,actor('sales.view')),false);assert.equal(getPermissionForUiAction('create',p),'pos.create');}
});
test('sales and POS explicit broad grants match backend without cross-module or platform grants',()=>{
 for(const grant of ['sales.view','sales.update','sales.create','sales.delete','pos.view','pos.create','sales.*','sales.manage','pos.*','pos.manage','*','hrm.view'])for(const key of ['sales.view','sales.update','sales.create','sales.delete','pos.view','pos.create']){const user=actor(grant);assert.equal(hasPermission(key,user),backend.hasPermission(user,key),grant+' -> '+key);assert.equal(hasPermission('superadmin.view',user),false);}
});
test('sale mutation UI and handlers check sales.update, and return-only does not require product listing',()=>{
 const page=read('frontend/src/pages/sales/SalesTablePage.jsx'),hook=read('frontend/src/pages/sales/logic/useSalesPage.js'),modal=read('frontend/src/pages/sales/ReturnExchangeModal.jsx');
 assert.ok(page.includes('canReturnSale && enableReturnExchange'));assert.ok(page.includes('(canUpdateSale || (canReturnSale && r.status === \"COMPLETED\")) && !['));assert.ok(page.includes('open={canReturnSale && returnExchangeOpen}'));assert.ok(page.includes('open={(canUpdateSale || (canReturnSale && selectedItem?.status === "COMPLETED")) && editOpen}'));assert.ok(hook.includes('if (!can(isNewReturn ? "sales.return" : "sales.status.update")) return;'));assert.ok(modal.includes('if (!can("sales.view") || !can("sales.return")) return;'));assert.ok(modal.includes('can("products.view") ? getProducts('));assert.ok(modal.includes('Promise.resolve({ products: [] })'));
});
