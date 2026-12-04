import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createProductExportGuard} from '../../frontend/src/utils/productExportAccess.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const read=p=>readFileSync(new URL('../../frontend/src/'+p,import.meta.url),'utf8');
test('product export permission is independent and scoped to existing export pages',()=>{
 for(const key of ['products.export','products.view','products.expired.view','reports.export','products.create','products.import','products.*','products.manage','*']){
  const u={companyId:'a',permissions:[key],role:{companyId:'a',status:true,permissions:[{permission:{key}}]}};assert.equal(hasPermission('products.export',u),backend.hasPermission(u,'products.export'));
 }
 for(const p of ['/products','/products/expired'])assert.equal(getPermissionForUiAction('Export',p),'products.export');
 for(const p of ['/products/low-stock','/bulk-upload','/reports/sales','/purchases'])assert.notEqual(getPermissionForUiAction('Export',p),'products.export');
});
test('exports require view and export, recheck after async work and stop on identity or permission change',()=>{
 const owner={id:'a',companyId:'c',authVersion:1,permissions:['products.view','products.export']};let user=owner;
 const guard=createProductExportGuard('products.view',()=>user);assert.ok(guard());
 for(const change of [{id:'b'},{companyId:'d'},{authVersion:2},{permissions:['products.view']},{permissions:['products.export']}]){user={...owner,...change};assert.equal(guard(),false);}
 user=null;assert.equal(guard(),false);
 for(const p of ['useProductsPage.js','useExpiredProducts.js']){
  const s=read('pages/inventory/logic/'+p);assert.equal((s.match(/const allowed = createProductExportGuard\(/g)||[]).length,5);assert.match(s,/export: "1"/);assert.match(s,/if \(!allowed\(\)\) return null;/);assert.doesNotMatch(s,/can\("reports.export"\)/);
 }
 assert.match(read('pages/inventory/Product.jsx'),/hasPermission\("products.view"\) && hasPermission\("products.export"\)/);
 assert.match(read('pages/inventory/ExpiredProducts.jsx'),/canExportProducts && <DropdownMenu>/);
});
