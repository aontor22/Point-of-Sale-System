import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const read=p=>readFileSync(new URL('../../frontend/src/'+p,import.meta.url),'utf8');
test('report access and view actions match server grants independently',()=>{
 for(const grant of ['products.expired.view','products.low-stock.view','products.view','products.create','products.update','products.delete','products.import','products.print.qr','reports.export','products.*','products.manage','*']){
 const u={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
 for(const slug of ['expired','low-stock']){const key=`products.${slug}.view`,p=`/products/${slug}`,expected=backend.hasPermission(u,key);assert.equal(hasPermission(key,u),expected);assert.equal(canAccessPath(p,u),expected);assert.equal(canAccessSidebarItem({path:p},u),expected);assert.equal(getPermissionForUiAction('view',p),key);assert.equal(getPermissionForUiAction('update',p),'products.update');assert.equal(getPermissionForUiAction('delete',p),'products.delete');assert.equal(getPermissionForUiAction('export',p),slug==='expired'?'products.export':'reports.export');}
 }
});
test('report-only filters and edit/delete handlers use the correct scope',()=>{
 assert.match(read('pages/inventory/LowStocks.jsx'),/getLowStockOptions/);assert.doesNotMatch(read('pages/inventory/LowStocks.jsx'),/getCreateProductOptions/);
 for(const file of ['useExpiredProducts.js','useLowStockPage.js']){const s=read('pages/inventory/logic/'+file);assert.match(s,/!can\("products.update"\)/);assert.match(s,/!can\("products.delete"\)/);}
});
