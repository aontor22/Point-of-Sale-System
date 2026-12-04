import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const modules=[['products','/products'],['categories','/categories'],['subCategories','/sub-categories'],['brands','/brands'],['units','/units'],['warranties','/warranties']];
const keys=modules.flatMap(([m])=>['view','create','update','delete'].map(a=>`${m}.${a}`));
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('all existing product/reference CRUD grants match server including explicit broad grants',()=>{
 for(const grant of [...keys,...modules.flatMap(([m])=>[`${m}.*`,`${m}.manage`]),'*','pos.view']){
  const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
  for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
  for(const [m,path] of modules){const allowed=backend.hasPermission(user,`${m}.view`);assert.equal(canAccessPath(path,user),allowed);assert.equal(canAccessSidebarItem({path},user),allowed);}
  assert.equal(canAccessPath('/products/new',user),backend.hasPermission(user,'products.create'));
 }
});
test('reference mutation actions and handlers use exact grants; product options no longer require unrelated modules',()=>{
 for(const [page,hook,mod] of [['Category','useCategory','categories'],['SubCategory','useSubCategory','subCategories'],['Brand','useBrand','brands'],['Units','useUnits','units'],['Warranties','useWarranties','warranties']]){
  const ui=read(`frontend/src/pages/inventory/${page}.jsx`),logic=read(`frontend/src/pages/inventory/logic/${hook}.js`);
  for(const action of ['create','update','delete']){assert.ok(ui.includes(`hasPermission("${mod}.${action}")`));assert.ok(logic.includes(`hasPermission("${mod}.${action}")`));}
  assert.ok(ui.includes('open={editOpen && canUpdate}'));assert.ok(ui.includes('open={addOpen && canCreate}'));
 }
 const service=read('frontend/src/services/productService.js');assert.ok(service.includes('/products/options/create'));assert.ok(service.includes('/products/options/list'));
 assert.ok(read('frontend/src/components/view/AddProductView.jsx').includes('if (!hasPermission("products.create"))'));
 assert.ok(read('frontend/src/pages/inventory/logic/useProductsPage.js').includes('await getProductListOptions()'));
 assert.ok(read('frontend/src/pages/inventory/logic/useSubCategory.js').includes('await getSubCategoryOptions()'));
});
