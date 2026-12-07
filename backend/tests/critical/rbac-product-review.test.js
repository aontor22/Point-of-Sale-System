const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission} = require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG} = require('../../src/modules/role/permission-catalog');
const read = file => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
const keys = ['products.expired.view', 'products.low-stock.view'];
const actor = key => ({companyId:'a',role:{companyId:'a',status:true,permissions:[{permission:{key}}]}});
test('product review grants are independent of each other and ordinary product rights',()=>{
 const all=[...keys,'products.view','products.create','products.update','products.delete','products.import','products.print.barcode','products.print.qr','reports.export'];
 for(const grant of all)for(const needed of all)assert.equal(hasPermission(actor(grant),needed),grant===needed);
 for(const key of keys)for(const broad of ['*','products.*','products.manage'])assert.ok(hasPermission(actor(broad),key));
});
test('review routes use exact guards, bounded tenant choices and limited report-only data',()=>{
 const routes=read('src/modules/product/product.routes.js');
 for(const [slug,key] of [['expired',keys[0]],['low-stock',keys[1]]])assert.ok(routes.includes(`"/reports/${slug}",\n  auth,\n  permission("${key}")`));
 assert.ok(routes.includes('"/reports/low-stock/options", auth, permission("products.low-stock.view")'));
 const s=read('src/modules/product/product.controller.js');
 const report=s.slice(s.indexOf('const getExpiredProducts ='),s.indexOf('const XLSX ='));
 assert.equal((report.match(/hasPermission\(req.user, "products.view"\)/g)||[]).length,2);
 assert.match(report,/where: \{ companyId \}.*take: 100, select: \{ id: true, name: true \}/);
 assert.match(report,/Math.min\(today.getTime\(\), new Date\(endDate\).getTime\(\)\)/);
 assert.doesNotMatch(report,/costPrice: true/);
});
test('review catalog and migration copy only old explicit product view and retain existing grants',()=>{
 assert.equal(PERMISSION_CATALOG.length,252);assert.equal(new Set(PERMISSION_CATALOG.map(x=>x.key)).size,252);
 assert.deepEqual(require('../../src/modules/role/permission-catalog.products-review.v1.json').map(x=>x.key),keys);
 const sql=read('prisma/migrations/20261204140000_granular_product_review_permissions/migration.sql');
 assert.match(sql,/old_p\."key" = 'products\.view'/);assert.match(sql,/UPDATE "User" u SET "authVersion" = u\."authVersion" \+ 1/);assert.doesNotMatch(sql,/DROP|DELETE FROM|ALTER TABLE/);
});
