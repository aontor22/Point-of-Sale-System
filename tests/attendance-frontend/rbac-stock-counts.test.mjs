import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const backend=createRequire(import.meta.url)('../../backend/src/middleware/permission.middleware.js');
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const keys=['view','create','record','submit','cancel','approve','reopen','post','export'].map(k=>'stock.count.'+k);
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('count view and lifecycle capabilities agree with backend and sidebar',()=>{
 for(const grant of [...keys,'stock.count.manage','stock.view','stock.adjust','stock.transfers.create','reports.export','stock.*','stock.manage','*']){
  const user=actor(grant);for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  assert.equal(canAccessPath('/stock/physical-count',user),backend.hasPermission(user,keys[0]));assert.equal(canAccessSidebarItem({path:'/stock/physical-count'},user),backend.hasPermission(user,keys[0]));
 }
 for(const [label,action] of [['View','view'],['Create Count','create'],['Start','record'],['Save','record'],['Scan','record'],['Add Item','record'],['Submit','submit'],['Cancel Count','cancel'],['Approve','approve'],['Return for Correction','reopen'],['Post Reconciliation','post'],['Excel','export']])assert.equal(getPermissionForUiAction(label,'/stock/physical-count'),'stock.count.'+action,label);
});
test('physical count controls and handlers use explicit grants, export rechecks identity',()=>{
 const page=read('frontend/src/pages/stock/PhysicalStockCount.jsx');
 for(const action of ['Create','Record','Submit','Cancel','Approve','Reopen','Post','Export'])assert.ok(page.includes('can'+action+' = hasPermission("stock.count.'+action.toLowerCase()+'")'));
 assert.ok(!page.includes('stock.count.manage'));assert.ok(page.includes('open={createOpen && canCreate}')&&page.includes('open={cancelOpen && canCancel}'));
 assert.ok(page.includes('current.authVersion !== owner.authVersion')&&page.includes('!hasPermission("stock.count.export", current)'));
 for(const [name,key] of [['handleCreate','create'],['handleSaveItem','record'],['handleScan','record'],['handleCancelCount','cancel'],['handleAddUnexpected','record']])assert.ok(page.slice(page.indexOf('const '+name+' = async'),page.indexOf('const '+name+' = async')+250).includes('if (!hasPermission("stock.count.view") || !hasPermission("stock.count.'+key+'")) return;'),name);
});
