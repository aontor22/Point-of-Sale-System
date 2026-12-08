"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { permission, hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const read = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
const actor = (...keys) => ({companyId:'a', roleType:'MANAGER', role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const actions = ['view','create','update','delete','import'].map(x=>'products.'+x);
test('product import is independent of every ordinary CRUD permission', () => {
  for (const grant of actions) for (const required of actions) assert.equal(hasPermission(actor(grant),required),grant===required);
  for (const grant of ['*','products.*','products.manage']) assert.equal(hasPermission(actor(grant),'products.import'),true);
  for (const grant of ['pos.create','stock.update','reports.export']) assert.equal(hasPermission(actor(grant),'products.import'),false);
  for (const role of [{status:false,companyId:'a'},{status:true,companyId:'b'}]) assert.equal(hasPermission({...actor('products.import'),role:{...actor('products.import').role,...role}},'products.import'),false);
  let ran=false;
  permission('products.import')({user:actor('products.create')},{status(n){assert.equal(n,403);return this},json(body){assert.equal(body.requiredPermission,'products.import')}},()=>{ran=true});
  assert.equal(ran,false);
  permission('products.import')({user:actor('products.import')},{},()=>{ran=true});assert.equal(ran,true);
});
test('four import APIs require the new permission before upload processing; ordinary product routes retain existing guards',()=>{
  const routes=read('src/modules/product/product.routes.js');
  for(const [method,url] of [['get','/import/template'],['post','/import/preview'],['post','/import/error-report'],['post','/import']]) {
    assert.ok(routes.includes(`router.${method}(\n  "${url}",\n  auth,\n  permission("products.import")`));
  }
  for(const [method,url,action] of [['get','/','view'],['get','/:id','view'],['post','/','create'],['put','/:id','update'],['delete','/:id','delete']]) assert.ok(routes.includes(`router.${method}("${url}", auth, permission("products.${action}")`));
  const src=read('src/docs/api.docs.js');
  const importDocs=src.slice(src.indexOf('    "/products/import":'),src.indexOf('    "/products/reports/expired":'));
  assert.equal((importDocs.match(/products\.import/g)||[]).length,7);assert.doesNotMatch(importDocs,/products\.create/);
});
test('catalog and migration add only import, preserve equivalent explicit grants and revoke affected sessions',()=>{
  const rows=PERMISSION_CATALOG;assert.equal(rows.length,272);assert.equal(new Set(rows.map(x=>x.key)).size,272);
  const snapshot=require('../../src/modules/role/permission-catalog.products-import.v1.json');assert.deepEqual(snapshot.map(x=>x.key),['products.import']);
  const sql=read('prisma/migrations/20261204120000_granular_product_import_permission/migration.sql');
  assert.match(sql,/old_p\."key" = 'products\.create'/);assert.match(sql,/new_p\."key" = 'products\.import'/);
  assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);assert.match(sql,/UPDATE "User" u SET "authVersion" = u\."authVersion" \+ 1/);
  assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE|ALTER TABLE/);
  assert.match(read('prisma/seed.js'),/\["products", "import", "products.import"\]/);
});
