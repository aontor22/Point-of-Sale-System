import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
const actions=['view','create','update','delete'];
const families=[['purchases','/purchases/purchases'],['purchases.orders','/purchases/purchases-order'],['purchases.returns','/purchases/purchases-return']];
const keys=[...families.flatMap(([module])=>actions.map(a=>`${module}.${a}`)),'purchases.returns.complete'];
const actor=(...grants)=>({roleType:'MANAGER',companyId:'c',permissions:grants,role:{companyId:'c',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('purchase rights and independent direct URL access match backend',()=>{
 for(const grant of keys)for(const target of keys){assert.equal(hasPermission(target,actor(grant)),grant===target);assert.equal(backend.hasPermission(actor(grant),target),grant===target);}
 for(const [module,path] of families){for(const action of actions)assert.equal(getPermissionForUiAction(action,path),`${module}.${action}`);for(const grant of keys)assert.equal(canAccessPath(path,actor(grant)),grant===`${module}.view`);}
 for(const grant of ['*','purchases.*','purchases.manage'])for(const target of keys)assert.equal(hasPermission(target,actor(grant)),backend.hasPermission(actor(grant),target));
 assert.equal(getPermissionForUiAction('Complete & Reconcile',families[2][1]),'purchases.returns.complete');
 assert.equal(hasPermission('purchases.returns.complete',actor('purchases.returns.update')),false);
});
test('all three active pages and mutation handlers require explicit matching actions',()=>{
 const app=read('frontend/src/App.jsx');
 for(const [suffix,module,component] of [['','purchases','Purchase'],['Order','purchases.orders','PurchaseOrder'],['Return','purchases.returns','PurchaseReturn']]){
  assert.ok(app.includes(`withPermission("${module}.view", <${component} />)`));
  const page=read(`frontend/src/pages/purchase/Purchases${suffix}.jsx`),hook=read(`frontend/src/pages/purchase/logic/usePurchases${suffix}.js`);
  assert.ok(page.includes(`permission="${module}.create"`));
  for(const a of ['create','update','delete',...(suffix==='Return'?['complete']:[])])assert.ok(hook.includes(`if (!can("${module}.${a}"))`));
  for(const [state,action] of [['addOpen','create'],['editOpen','update'],...(suffix==='Return'?[['completeOpen','complete']]:[])])assert.ok(page.includes(`open={${state} && can("${module}.${action}")}`));
  if(suffix)assert.ok(hook.includes(`getPurchase${suffix}Options()`));
 }
});
