import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,getPermissionForUiAction,canAccessSidebarItem} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('import-only role can open bulk upload; product create and view do not imply import',()=>{
 for(const key of ['products.view','products.create','products.update','products.delete','products.import','products.*','products.manage','*','reports.export','stock.update']) {
  const user=actor(key);const allowed=backend.hasPermission(user,'products.import');
  assert.equal(hasPermission('products.import',user),allowed);
  assert.equal(canAccessPath('/bulk-upload',user),allowed);
  assert.equal(canAccessSidebarItem({path:'/bulk-upload'},user),allowed);
 }
 assert.equal(canAccessPath('/products/new',actor('products.import')),false);
 assert.equal(canAccessPath('/products',actor('products.import')),false);
 assert.equal(getPermissionForUiAction('import','/products'),'products.import');
 assert.equal(getPermissionForUiAction('add','/products'),'products.create');
 assert.equal(getPermissionForUiAction('import','/stock/manage'),'products.import');
});
test('both import entry points and all server-bound bulk actions enforce import rights',()=>{
 const app=read('frontend/src/App.jsx'), page=read('frontend/src/pages/inventory/Product.jsx'), hook=read('frontend/src/pages/inventory/logic/useProductsPage.js'), bulk=read('frontend/src/components/ui/ProductBulkUpload.jsx');
 assert.ok(app.includes('path="/bulk-upload" element={withPermission("products.import", <BulkUpload />)}'));
 assert.ok(page.includes('(canCreateProduct || canImportProduct)'));
 assert.ok(page.includes('hasPermission("products.import")'));
 const section=hook.slice(hook.indexOf('const handleImportButtonClick'),hook.indexOf('const exportRows'));
 assert.equal((section.match(/!hasPermission\("products.import"\)/g)||[]).length,3);
 assert.ok(bulk.includes('const canImportProducts = can("products.import")'));
 assert.equal((bulk.match(/if \(!can\("products.import"\)\)/g)||[]).length,5);
 assert.ok(read('frontend/src/components/ui/AddImport.jsx').includes('canUiAction("import")'));
});

test('product list import uses the real single-file API contract and refreshes completed writes',()=>{
 const page=read('frontend/src/pages/inventory/Product.jsx'), hook=read('frontend/src/pages/inventory/logic/useProductsPage.js');
 const section=hook.slice(hook.indexOf('const handleFileChange'),hook.indexOf('const exportRows'));
 assert.ok(page.includes('accept=".csv,.xls,.xlsx"'));
 assert.match(section,/for \(const file of files\)/);
 assert.ok(section.includes('formData.append("file", file)'));
 assert.ok(!section.includes('formData.append("files"'));
 assert.ok(section.includes('response.data?.failed'));
 assert.match(section,/finally \{\s*if \(imported > 0\)/);
});
