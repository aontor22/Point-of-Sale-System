const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission} = require('../../src/middleware/permission.middleware');
const {requireProductExport} = require('../../src/modules/product/product-export-access');
const {PERMISSION_CATALOG} = require('../../src/modules/role/permission-catalog');
const actor = key => ({companyId:'a',role:{companyId:'a',status:true,permissions:[{permission:{key}}]}});
const read = p => fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
test('export-mode requests require independent product export permission; ordinary reads unchanged',()=>{
 function run(user,query){let status=200,body;requireProductExport({user,query},{status(n){status=n;return this;},json(v){body=v;}},e=>{if(e)throw e;});return {status,body};}
 for(const grant of ['products.view','products.expired.view','reports.export','products.create','products.import','products.print.barcode']){
  assert.equal(run(actor(grant),{}).status,200);assert.equal(run(actor(grant),{export:'1'}).status,403);assert.equal(hasPermission(actor(grant),'products.export'),false);
 }
 for(const grant of ['products.export','products.*','products.manage','*'])assert.equal(run(actor(grant),{export:'1'}).status,200);
 assert.equal(run(null,{export:'1'}).status,401);assert.equal(run(actor('products.export'),{export:['1','1']}).status,400);
 const routes=read('src/modules/product/product.routes.js');assert.match(routes,/permission\("products.view"\), requireProductExport, getProducts/);assert.match(routes,/permission\("products.expired.view"\),\s*requireProductExport,\s*getExpiredProducts/);
});
test('catalog and migration preserve only previous explicit export plus view grants',()=>{
 assert.equal(PERMISSION_CATALOG.length,286);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,286);
 const sql=read('prisma/migrations/20261204150000_granular_product_export_permission/migration.sql');assert.match(sql,/old_p\."key" = 'reports.export'/);assert.match(sql,/vp\."key" IN \('products.view', 'products.expired.view'\)/);assert.match(sql,/WHERE vrp\."roleId" = rp\."roleId"/);assert.match(sql,/"authVersion" = u\."authVersion" \+ 1/);assert.doesNotMatch(sql,/DROP|DELETE FROM|ALTER TABLE/);
});
