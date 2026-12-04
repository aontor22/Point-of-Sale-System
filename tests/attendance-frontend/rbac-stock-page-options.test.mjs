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
  for(const path of ['/stock/manage','/stock/batches']) {assert.equal(canAccessPath(path,user),backend.hasPermission(user,'stock.view'));assert.equal(canAccessSidebarItem({path},user),backend.hasPermission(user,'stock.view'));}
 }
 for(const [label,key] of [['Add','products.create'],['Import','products.import'],['Edit','products.update'],['Delete','products.delete'],['Export','reports.export']]) assert.equal(getPermissionForUiAction(label,'/stock/manage'),key);
 for(const [label,key] of [['Add','stock.adjust'],['Edit','stock.adjust'],['Delete','stock.delete']]) assert.equal(getPermissionForUiAction(label,'/stock/batches'),key);
});
test('stock pages use scoped lookups, guarded actions and correct import permission',()=>{
 const manage=read('frontend/src/pages/stock/ManageStock.jsx'), batches=read('frontend/src/pages/stock/StockBatches.jsx'), hook=read('frontend/src/pages/stock/logic/useManageStock.js');
 assert.ok(manage.includes('await getManageStockOptions()'));assert.ok(batches.includes('await getStockBatchOptions()'));
 assert.ok(manage.includes('open={addOpen && canCreate}'));assert.ok(manage.includes('open={editOpen && canUpdate}'));
 assert.ok(batches.includes('{canAdjust && <form'));assert.ok(batches.includes('{canDelete && <Button'));
 assert.ok(hook.includes('if (!hasPermission("products.import") || !hasPermission("stock.view"))'));
 assert.ok(hook.includes('hasPermission("reports.export", current)'));assert.ok(hook.includes('owner.authVersion === current.authVersion'));
});
