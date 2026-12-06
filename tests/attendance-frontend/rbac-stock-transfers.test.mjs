import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['view','create','export'].map(k=>'stock.transfers.'+k);
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('transfer view, creation and export match the backend independently',()=>{
 for(const grant of [...keys,'stock.view','stock.transfer','stock.delete','stock.adjustments.view','stock.manage.view','stock.batches.view','reports.export','stock.*','stock.manage','*']){
  const user=actor(grant); for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  assert.equal(canAccessPath('/stock/transfer',user),backend.hasPermission(user,keys[0]));
  assert.equal(canAccessSidebarItem({path:'/stock/transfer'},user),backend.hasPermission(user,keys[0]));
 }
 for(const [label,key] of [['View',keys[0]],['Add Transfer',keys[1]],['Export',keys[2]]])assert.equal(getPermissionForUiAction(label,'/stock/transfer'),key);
});
test('transfer form, options and export are guarded; existing API and refresh remain',()=>{
 const page=read('frontend/src/pages/stock/StockTransfer.jsx'),hook=read('frontend/src/pages/stock/logic/useStockTransfer.js'),app=read('frontend/src/App.jsx');
 assert.ok(app.includes('withPermission("stock.transfers.view", <StockTransfer />)'));
 assert.ok(page.includes('permission="stock.transfers.create"')&&page.includes('open={addOpen && canCreate}'));
 assert.ok(hook.includes('createTransferAccessGuard("stock.transfers.view", "stock.transfers.create")'));
 assert.ok(hook.includes('if (!hasPermission("stock.transfers.view") || !hasPermission("stock.transfers.create")) return;'));
 assert.equal((hook.match(/createTransferAccessGuard\("stock.transfers.view", "stock.transfers.export"\)/g)||[]).length,3);
 assert.ok(hook.includes('owner.authVersion === current.authVersion')&&hook.includes('owner.companyId === current.companyId'));
 assert.ok(hook.includes('await getStockTransferOptions()')&&hook.includes('await createStockTransfer('));
});
