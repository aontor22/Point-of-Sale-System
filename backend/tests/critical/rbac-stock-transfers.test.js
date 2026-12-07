const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission}=require('../../src/middleware/permission.middleware');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const keys=require('../../src/modules/role/permission-catalog.stock-transfers.v1.json').map(x=>x.key);
const actor=(...grants)=>({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(path.join(__dirname,'../../',p),'utf8');
test('three transfer grants are independent and export is explicit',()=>{
 assert.equal(PERMISSION_CATALOG.length,193); assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,193);
 assert.equal(keys.length,3);
 for(const grant of [...keys,'stock.view','stock.transfer','stock.delete','stock.adjustments.view','stock.batches.view','stock.manage.view','reports.export'])for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key);
 for(const grant of ['stock.*','stock.manage'])for(const key of keys)assert.equal(hasPermission(actor(grant),key),!key.endsWith('.export'));
 for(const key of keys)assert.equal(hasPermission(actor('*'),key),true);
});
test('transfer options and writes use independent rights; posted mutation endpoints still reject',()=>{
 const routes=read('src/modules/stock/stock.routes.js'),controller=read('src/modules/stock/stock.controller.js');
 for(const line of ['router.get("/transfers/options", auth, permission("stock.transfers.view"), permission("stock.transfers.create"), getStockTransferOptions);','router.get("/transfers", auth, permission("stock.transfers.view"), getStockTransfers);','router.post("/transfers", auth, permission("stock.transfers.create"), createStockTransfer);','router.put("/transfers/:id", auth, permission("stock.transfer"), updateStockTransfer);','router.delete("/transfers/:id", auth, permission("stock.delete"), deleteStockTransfer);'])assert.ok(routes.includes(line),line);
 for(const name of ['updateStockTransfer','deleteStockTransfer'])assert.ok(controller.includes(`const ${name} = async (_req, res) =>\n  res.status(409)`));
});
test('transfer migration is additive and preserves export only for previously eligible roles',()=>{
 const sql=read('prisma/migrations/20261206150000_granular_stock_transfer_permissions/migration.sql');
 for(const key of keys)assert.ok(sql.includes(`'${key}'`));
 assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);
 assert.ok(sql.includes("'stock.transfer' = ANY(g.keys) AND 'reports.export' = ANY(g.keys)"));
 assert.match(sql,/"authVersion" = "authVersion" \+ 1/); assert.doesNotMatch(sql,/DELETE FROM|TRUNCATE|DROP TABLE/i);
});
