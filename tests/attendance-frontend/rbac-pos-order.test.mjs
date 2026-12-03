import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makePosLockManager, makePosLocalStorage } from './pos-lock-fixture.mjs';
import { createRequire } from 'node:module';
import { hasPermission } from '../../frontend/src/utils/permissions.js';
import { isNetworkError, queuePosOrder, getQueuedPosOrders, syncQueuedPosOrders } from '../../frontend/src/lib/offlinePosQueue.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions,role:{companyId:'c',permissions:permissions.map(key=>({permission:{key}}))}});
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('POS order creation remains independent from view and sales rights on both layers',()=>{
 for(const grant of ['pos.view','pos.create','sales.view','sales.create','sales.update','pos.*','pos.manage','*','hrm.view']) for(const key of ['pos.view','pos.create']) assert.equal(hasPermission(key,actor(grant)),backend.hasPermission(actor(grant),key));
 const routes=read('backend/src/modules/pos/pos.routes.js');
 assert.match(routes,/router.post\("\/orders", auth, permission\("pos.create"\)/);
 assert.match(routes,/router.get\("\/products", auth, permission\("pos.view"\)/);
 assert.equal(hasPermission('pos.create',actor('pos.view')),false);
});
test('all three registers wire order permission into checkout and sync UI; handlers recheck',()=>{
 const hook=read('frontend/src/pages/sales/logic/usePosRegister.js');
 assert.ok(hook.includes('const canWritePosOrders = () => can("pos.view") && can("pos.create");'));
 assert.match(hook,/const submitOrder = async[^\n]*\n    if \(!canWriteForOwner\(\)\)/);
 assert.match(hook,/const syncPendingOrders = useCallback\(async \(\) => \{\n    if \(!canWriteForOwner\(\)/);
 assert.ok(hook.includes('shouldContinue: canWriteForOwner'));
 assert.match(hook,/if \(!canWriteForOwner\(\)\) return null;[\s\S]*?await queuePosOrder\(payload, reason, owner, canWriteForOwner\)/);
 for(const n of [1,2,3]) assert.equal(read('frontend/src/pages/sales/POS'+n+'.jsx').split('canCreateOrders={canCreateOrders}').length,3);
 for(const component of ['PosOrderSidebar','Pos2CheckoutPanel']){const text=read('frontend/src/components/ui/pos/'+component+'.jsx');assert.doesNotMatch(text,/disabled=\{saving \|\| cartArray.length === 0\}/);assert.ok(text.includes('disabled={!canCreateOrders || saving || cartArray.length === 0}'));}
 const split=read('frontend/src/components/ui/pos/Pos2CheckoutPanel.jsx');assert.ok(split.includes('if (!canCreateOrders || !canSubmitSplit) return;'));assert.ok(split.includes('open={canCreateOrders && splitOpen}'));
 assert.ok(read('frontend/src/components/ui/pos/PosSyncStatus.jsx').includes('disabled={!canCreateOrders || !isOnline || syncingOfflineOrders}'));
});
test('server authorization errors are never treated as offline orders',()=>{
 for(const status of [401,403,409,500])assert.equal(isNetworkError({response:{status},code:'ERR_NETWORK',message:'timeout'}),false);
 assert.equal(isNetworkError({code:'ERR_NETWORK'}),true);
});
test('queue stops before any mutation or submission when permission is absent or changes',async()=>{
 const storage=new Map([["zensoft_pos_user",JSON.stringify({id:"u",companyId:"c"})]]);const before=globalThis.window;
 globalThis.window={navigator:{locks:makePosLockManager()},localStorage:makePosLocalStorage(storage),dispatchEvent:()=>{}};
 try{
  await queuePosOrder({clientOrderId:'first'},'Offline',undefined,()=>true);await queuePosOrder({clientOrderId:'second'},'Offline',undefined,()=>true);
  const original=structuredClone(getQueuedPosOrders());let calls=0;
  await syncQueuedPosOrders(async()=>{calls++;},{shouldContinue:()=>false});assert.equal(calls,0);assert.deepEqual(getQueuedPosOrders(),original);
  let allowed=true;await syncQueuedPosOrders(async()=>{calls++;allowed=false;return {id:'sale'};},{shouldContinue:()=>allowed});
  assert.equal(calls,1);assert.deepEqual(getQueuedPosOrders(),[original[1]]);
 }finally{if(before===undefined)delete globalThis.window;else globalThis.window=before;}
});
