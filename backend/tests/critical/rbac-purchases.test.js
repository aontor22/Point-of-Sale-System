"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { permission, hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const { purchaseOrderOptions, purchaseReturnOptions } = require('../../src/modules/purchase/purchase-options.service');
const snapshot = require('../../src/modules/role/permission-catalog.purchases.v1.json');
const read = f => fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
const actor = (...grants) => ({ id:'actor', companyId:'tenant-a', roleType:'MANAGER', role:{companyId:'tenant-a',status:true,permissions:grants.map(key=>({permission:{key}}))} });
const old = ['view','create','update','delete'].map(a=>`purchases.${a}`);
const keys = [...old,...snapshot.map(p=>p.key)];
test('13 purchase actions are independent; nine new keys and no implicit CRUD aliases',()=>{
 assert.equal(PERMISSION_CATALOG.length,165);assert.equal(snapshot.length,9);
 assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,165);
 for(const grant of keys) for(const target of keys) assert.equal(hasPermission(actor(grant),target),grant===target,`${grant} -> ${target}`);
 for(const broad of ['*','purchases.*','purchases.manage']) for(const key of keys) assert.equal(hasPermission(actor(broad),key),true);
 for(const grant of ['purchases.landed-cost.view','purchases.landed-cost.manage','purchases.landed-cost.post','sales.update','pos.create']) for(const key of keys) assert.equal(hasPermission(actor(grant),key),false);
 for(const key of keys){let passed=false;const res={status(n){assert.equal(n,403);return this},json(){}};permission(key)({user:actor()},res,()=>{passed=true});assert.equal(passed,false);permission(key)({user:actor(key)},res,()=>{passed=true});assert.equal(passed,true);}
});
test('exact route guards, no completion via ordinary update and independent options endpoints',()=>{
 const src=read('src/modules/purchase/purchase.routes.js');
 for(const resource of ['orders','returns']) {
  for(const [method,action,suffix] of [['get','view',''],['post','create',''],['put','update','/:id'],['delete','delete','/:id']]) assert.ok(src.includes(`router.${method}("/${resource}${suffix}", auth, permission("purchases.${resource}.${action}")`));
  assert.ok(src.includes(`router.get("/${resource}/options", auth, permission("purchases.${resource}.view")`));
 }
 assert.match(src,/"\/returns\/:id\/complete",\s*auth,\s*permission\("purchases\.returns\.complete"\)/);
 assert.match(src,/router\.get\("\/options", auth, permission\("purchases\.view"\)/);
 assert.match(read('src/modules/purchase/purchase.controller.js'),/hasPermission\(req.user, "purchases.orders.view"\) \? prisma.purchaseOrder.findMany/);
});
test('order options and read-only return options query only tenant-scoped supplier choices',async()=>{
 const calls=[];const db={supplier:{findMany:async q=>{calls.push(q);return [{id:'s'}]}}};
 assert.deepEqual(await purchaseOrderOptions(db,actor('purchases.orders.view')),{suppliers:[{id:'s'}]});
 assert.deepEqual(await purchaseReturnOptions(db,actor('purchases.returns.view')),{suppliers:[{id:'s'}],products:[],purchases:[],productBatches:[],purchaseOrders:[]});
 for(const q of calls){assert.deepEqual(q.where,{companyId:'tenant-a'});assert.deepEqual(Object.keys(q.select),['id','code','name','status']);}
});
test('return mutation choices contain only required fields and batches require completion grant',async()=>{
 const calls=[];const fixtures={supplier:[],product:[],purchase:[{id:'p',items:[{quantity:5,returnedQuantity:2,costPrice:'10.25'}]}],productBatch:[]};
 const db=Object.fromEntries(Object.entries(fixtures).map(([model,rows])=>[model,{findMany:async q=>{calls.push([model,q]);return rows}}]));
 const output=await purchaseReturnOptions(db,actor('purchases.returns.view','purchases.returns.create'));
 assert.equal(output.purchases[0].items[0].returnableQuantity,3);assert.equal(output.purchases[0].items[0].costPrice,10.25);
 assert.deepEqual(calls.map(x=>x[0]).sort(),['product','purchase','supplier']);
 const select=calls.find(x=>x[0]==='purchase')[1].select;
 for(const key of ['totalAmount','netTotalAmount','paidAmount','dueAmount','payments'])assert.equal(select[key],undefined);
 calls.length=0;await purchaseReturnOptions(db,actor('purchases.returns.view','purchases.returns.complete'));
 assert.ok(calls.some(x=>x[0]==='productBatch'));for(const [,q] of calls)assert.equal(q.where.companyId,'tenant-a');
});
test('snapshot and additive migration copy only equivalent old explicit grants and revoke affected sessions',()=>{
 const sql=read('prisma/migrations/20261204110000_granular_purchase_permissions/migration.sql');
 for(const p of snapshot){assert.ok(sql.includes(`'${p.key}'`));const action=p.action.endsWith('.complete')?'update':p.action.split('.')[1];assert.ok(sql.includes(`('purchases.${action}', '${p.key}')`));}
 assert.match(sql,/ON CONFLICT \("key"\) DO NOTHING/);assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);assert.match(sql,/UPDATE "User" u SET "authVersion" = u\."authVersion" \+ 1/);
 assert.doesNotMatch(sql,/DELETE FROM|ALTER TABLE|DROP TABLE/);
});
test('write-only order and return mutations do not expose full read models',()=>{
 const src=read('src/modules/purchase/purchase.controller.js');
 assert.equal((src.match(/data: hasPermission\(req.user, "purchases.orders.view"\)/g)||[]).length,2);
 assert.equal((src.match(/data: hasPermission\(req.user, "purchases.returns.view"\)/g)||[]).length,3);
});
