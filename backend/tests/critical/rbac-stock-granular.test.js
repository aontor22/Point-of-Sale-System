const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const keys=require('../../src/modules/role/permission-catalog.stock-pages.v1.json').map(x=>x.key);
const actor=key=>({companyId:'a',role:{companyId:'a',status:true,permissions:[{permission:{key}}]}});
test('seven stock grants are independent; stock wildcard does not grant export',()=>{
 assert.equal(keys.length,7);assert.equal(PERMISSION_CATALOG.length,228);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,228);
 for(const grant of keys)for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key);
 assert.equal(hasPermission(actor('stock.*'),'stock.manage.export'),false);
 assert.equal(hasPermission(actor('*'),'stock.manage.export'),true);
});
test('migration grants from old capabilities without replacing existing roles',()=>{
 const sql=fs.readFileSync(path.resolve(__dirname,'../../prisma/migrations/20261204160000_granular_stock_page_permissions/migration.sql'),'utf8');
 for(const k of keys)assert.ok(sql.includes(`'${k}'`));
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);
 assert.match(sql,/"authVersion" = "authVersion" \+ 1/);
 assert.doesNotMatch(sql,/DELETE FROM|TRUNCATE|DROP TABLE/i);
});
