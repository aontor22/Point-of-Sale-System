"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {hasPermission} = require('../../src/middleware/permission.middleware');
const {requirePromoTenant} = require('../../src/modules/promo/promo-access');
const {PERMISSION_CATALOG} = require('../../src/modules/role/permission-catalog');
const rows = require('../../src/modules/role/permission-catalog.promotions.v1.json');
const scopes = ['coupons','gift-cards','discounts'];
const actions = ['view','create','update','delete'];
const keys = scopes.flatMap(s=>actions.map(a=>`promo.${s}.${a}`));
const actor = (...grants)=>({id:'u',companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read = p=>fs.readFileSync(path.resolve(__dirname,'../../..',p),'utf8');
test('12 promotion permissions isolate resources and actions, retaining explicit broad grants',()=>{
 assert.equal(PERMISSION_CATALOG.length,354);assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,354);assert.deepEqual(rows.map(r=>r.key),keys);
 for(const grant of [...keys,...actions.map(a=>`promo.${a}`),'pos.create','products.view','reports.export','promo.*','promo.manage','*'])for(const key of keys)assert.equal(hasPermission(actor(grant),key),grant===key||['promo.*','promo.manage','*'].includes(grant),`${grant} -> ${key}`);
});
test('promotion tenant guard fails closed before controller',()=>{
 for(const [user,status] of [[null,401],[{},403],[{roleType:'SUPER_ADMIN'},403],[{companyId:' '},403],[actor('*'),200]]){let actual=0;const res={status(n){actual=n;return this},json(){}};requirePromoTenant({user},res,()=>{actual=200});assert.equal(actual,status);}
});
test('all promotion routes have independent gates and lookup requires create or update',()=>{
 const s=read('backend/src/modules/promo/promo.routes.js');for(const r of scopes)for(const [method,a,suffix] of [['get','view',''],['post','create',''],['put','update','/:id'],['delete','delete','/:id']])assert.ok(s.includes(`router.${method}("/${r}${suffix}", auth, requirePromoTenant, permission("promo.${r}.${a}"),`));
 assert.ok(s.includes('router.get("/discounts/options", auth, requirePromoTenant, anyPermission(["promo.discounts.create", "promo.discounts.update"]), getDiscountOptions)'));
 const access=require('../../src/docs/route-access.generated.json');assert.deepEqual(access['GET /promo/discounts/options'].anyOf,[['promo.discounts.create','promo.discounts.update']]);
});
test('discount lookup queries return minimal active tenant choices with bounded results',async()=>{
 const id=require.resolve('../../src/config/prisma');const calls=[];const db={category:{findMany:async q=>{calls.push(q);return [{id:'c',name:'Category'}]}},product:{findMany:async q=>{calls.push(q);return [{id:'p',name:'Product'}]}}};const old=require.cache[id];require.cache[id]={id,filename:id,loaded:true,exports:db};const controllerId=require.resolve('../../src/modules/promo/promo.controller');const oldController=require.cache[controllerId];delete require.cache[controllerId];
 try{const {getDiscountOptions}=require(controllerId);let body;await getDiscountOptions({user:actor('promo.discounts.create')},{status(n){assert.equal(n,200);return this},json(v){body=v}},e=>{throw e});assert.equal(calls.length,2);for(const q of calls){assert.deepEqual(q.where,{companyId:'a',status:true});assert.deepEqual(q.select,{id:true,name:true});assert.equal(q.take,100);}assert.deepEqual(body.data,{categories:[{id:'c',name:'Category'}],products:[{id:'p',name:'Product'}]});}finally{if(old)require.cache[id]=old;else delete require.cache[id];if(oldController)require.cache[controllerId]=oldController;else delete require.cache[controllerId];}
});
test('promotion migration maps only equivalent legacy actions and preserves historical catalog',()=>{
 const sql=read('backend/prisma/migrations/20261208110000_granular_promotion_permissions/migration.sql');for(const r of rows){assert.ok(sql.includes(`('${r.key}', g.keys && ARRAY['promo.${r.action.split('.')[1]}','promo.*','promo.manage','*'])`));assert.ok(read('backend/src/scripts/role_permission_seed.sql').includes(`'${r.key}'`));}assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING RETURNING "roleId"/);assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE/i);
});
