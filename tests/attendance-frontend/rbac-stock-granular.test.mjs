import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { hasPermission, canAccessPath } from '../../frontend/src/utils/permissions.js';
const server = createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const keys = ['stock.manage.view','stock.manage.update','stock.manage.export','stock.batches.view','stock.batches.create','stock.batches.update','stock.batches.delete'];
const actor = key => ({companyId:'a',permissions:[key],role:{companyId:'a',status:true,permissions:[{permission:{key}}]}});
test('independent stock page grants and explicit export match backend',()=>{
 for(const grant of [...keys,'stock.view','stock.adjust','stock.delete','stock.*','stock.manage','*','reports.export','products.update']) for(const key of keys){
   const u=actor(grant);assert.equal(hasPermission(key,u),server.hasPermission(u,key),`${grant} => ${key}`);
   if(keys.includes(grant)) assert.equal(hasPermission(key,u),grant===key);
 }
 assert.equal(hasPermission('stock.manage.export',actor('stock.*')),false);
 assert.equal(canAccessPath('/stock/manage',actor('stock.batches.view')),false);
 assert.equal(canAccessPath('/stock/batches',actor('stock.manage.view')),false);
});
test('manage edit retains product grant and batch form distinguishes create/update',()=>{
 const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 const h=read('frontend/src/pages/stock/logic/useManageStock.js'), b=read('frontend/src/pages/stock/StockBatches.jsx');
 assert.ok(h.includes('!hasPermission("products.update") || !hasPermission("stock.manage.update")'));
 assert.ok(b.includes('hasPermission(editing?.id ? "stock.batches.update" : "stock.batches.create")'));
 assert.ok(b.includes('const canShowForm = editing ? canUpdate : canCreate'));
});
