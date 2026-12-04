import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const backend = createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const read = p => fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('stock UI route and actions agree with existing server grants',()=>{
 for(const key of ['stock.view','stock.adjust','stock.delete','stock.*','stock.manage','*','products.create','products.import','pos.view']) {
  const user={companyId:'a',permissions:[key],role:{companyId:'a',status:true,permissions:[{permission:{key}}]}};
  for(const needed of ['stock.view','stock.adjust','stock.delete']) assert.equal(hasPermission(needed,user),backend.hasPermission(user,needed));
  for(const [path,needed] of [['/stock/manage','stock.manage.view'],['/stock/batches','stock.batches.view']]) {assert.equal(canAccessPath(path,user),backend.hasPermission(user,needed));assert.equal(canAccessSidebarItem({path},user),backend.hasPermission(user,needed));}
 }
 for(const [label,key] of [['Add','products.create'],['Import','products.import'],['Edit','stock.manage.update'],['Delete','products.delete'],['Export','stock.manage.export']]) assert.equal(getPermissionForUiAction(label,'/stock/manage'),key);
 for(const [label,key] of [['Add','stock.batches.create'],['Edit','stock.batches.update'],['Delete','stock.batches.delete']]) assert.equal(getPermissionForUiAction(label,'/stock/batches'),key);
});
test('stock pages use scoped lookups, guarded actions and correct import permission',()=>{
 const manage=read('frontend/src/pages/stock/ManageStock.jsx'), batches=read('frontend/src/pages/stock/StockBatches.jsx'), hook=read('frontend/src/pages/stock/logic/useManageStock.js');
 assert.ok(manage.includes('await getManageStockOptions()'));assert.ok(batches.includes('await getStockBatchOptions()'));
 assert.ok(manage.includes('open={addOpen && canCreate}'));assert.ok(manage.includes('open={editOpen && canUpdate}'));
 assert.ok(batches.includes('{canShowForm && <form'));assert.ok(batches.includes('{canDelete && <Button'));
 assert.ok(hook.includes('if (!hasPermission("products.import") || !hasPermission("stock.manage.view"))'));
 assert.ok(hook.includes('hasPermission("stock.manage.export", current)'));assert.ok(hook.includes('owner.authVersion === current.authVersion'));
});
