"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const {persistEmployeeLink} = require('../../src/modules/user/employee-link.service');
const actor = { id:'admin',companyId:'c1',roleType:'ADMIN',role:{permissions:[{permission:{key:'hrm.employees.update'}}]} };
function fixture({previous=null,occupied=false,employee=true,credentialCount=0,challengeCount=0,roleType='CASHIER',conflict=false,missing=false}={}) {
  const calls=[]; const tx={user:{findFirst:async ({where})=>{
    calls.push(['user',where]);return where.employeeId ? (occupied?{id:'other'}:null) : missing?null:{id:'user',employeeId:previous,roleType,status:'ACTIVE'};
  }},employee:{findFirst:async ({where})=>{calls.push(['employee',where]);return employee?{id:where.id}:null;}},attendancePasskey:{count:async()=>credentialCount},attendancePasskeyChallenge:{count:async()=>challengeCount}};
  const db={$transaction:async(fn,options)=>{calls.push(['transaction',options]);if(conflict)throw Object.assign(new Error('conflict'),{code:'P2034'});return fn(tx);}};
  const run=(overrides={})=>persistEmployeeLink(db,{actor,targetId:'user',employeeId:'emp',expectedEmployeeId:null,...overrides},async(client,data)=>{calls.push(['write',data]);return {client,data};});
  return {run,db,tx,calls};
}
test('first link is company-scoped, active, serializable and revokes old sessions',async()=>{
 const f=fixture();const r=await f.run();assert.equal(r.client,f.tx);assert.deepEqual(r.data,{employeeId:'emp',authVersion:{increment:1}});
 assert.deepEqual(f.calls[0],['transaction',{isolationLevel:'Serializable'}]);
 assert.deepEqual(f.calls.find(x=>x[0]==='employee')[1],{id:'emp',companyId:'c1',status:'ACTIVE'});
 assert.deepEqual(f.calls.filter(x=>x[0]==='user')[1][1],{companyId:'c1',employeeId:'emp',id:{not:'user'}});
});
test('omitted link uses original ordinary update path',async()=>{const f=fixture();const r=await f.run({employeeId:undefined});assert.equal(r.client,f.db);assert.deepEqual(f.calls,[['write',{}]]);});
test('reject invalid, foreign/inactive, occupied and stale link requests before writing',async()=>{
 for(const [settings,args,statusCode] of [[{}, {employeeId:{}},400],[{employee:false},{},400],[{occupied:true},{},409],[{previous:'different'},{},409],[{missing:true},{},404],[{conflict:true},{},409]]){
   const f=fixture(settings);await assert.rejects(f.run(args),{statusCode});assert.ok(!f.calls.some(x=>x[0]==='write'));
 }
});
test('reject self-link, global identity and unauthorized HRM mutation',async()=>{
 for(const [settings,args,statusCode] of [[{}, {targetId:actor.id},403],[{}, {actor:{...actor,companyId:null}},403],[{}, {actor:{...actor,role:{permissions:[]}}},403],[{roleType:'SUPER_ADMIN'},{},400],[{}, {roleType:'SUPER_ADMIN'},400]]){
   const f=fixture(settings);await assert.rejects(f.run(args),{statusCode});assert.ok(!f.calls.some(x=>x[0]==='write'));
 }
});
test('existing credential or challenge history blocks reassignment and unlink without deleting data',async()=>{
 for(const settings of [{credentialCount:1},{challengeCount:1}]){const f=fixture({previous:'old',...settings});await assert.rejects(f.run({expectedEmployeeId:'old',employeeId:null}),{statusCode:409});assert.ok(!f.calls.some(x=>x[0]==='write'));}
});
test('unchanged link preserves authVersion; existing uncredentialed link can be explicitly cleared',async()=>{
 const f=fixture({previous:'emp'});assert.deepEqual((await f.run({expectedEmployeeId:'emp'})).data,{});
 const g=fixture({previous:'emp'});assert.deepEqual((await g.run({expectedEmployeeId:'emp',employeeId:null})).data,{employeeId:null,authVersion:{increment:1}});
});
test('new login link uses same ownership checks without incrementing new authVersion',async()=>{
 const f=fixture();assert.deepEqual((await f.run({targetId:undefined})).data,{employeeId:'emp'});
 const g=fixture({occupied:true});await assert.rejects(g.run({targetId:undefined}),{statusCode:409});
});

// Transaction commit may throw after the callback has returned. The database
// rolls the callback back; the service must not retry the operation.
function commitFailure(error) {
 const f=fixture(); let attempts=0;
 f.db.$transaction=async(fn,options)=>{attempts++;assert.equal(options.isolationLevel,'Serializable');await fn(f.tx);throw error;};
 return {...f,attempts:()=>attempts};
}
test('direct Prisma driver-adapter write conflict at commit maps to 409 without retry',async()=>{
 for(const error of [
  Object.assign(new Error('TransactionWriteConflict'),{name:'DriverAdapterError'}),
  Object.assign(new Error('driver conflict'),{name:'DriverAdapterError',cause:{kind:'TransactionWriteConflict'}}),
 ]) {const f=commitFailure(error);await assert.rejects(f.run(),{statusCode:409,message:'Employee link conflict. Refresh users and try again.'});assert.equal(f.attempts(),1);}
});
test('known Prisma and PostgreSQL conflict codes retain the safe 409 contract',async()=>{
 for(const error of [
  ...['P2034','P2002','P2003','40001','40P01','23505','23503'].map(code=>Object.assign(new Error('conflict'),{code})),
  Object.assign(new Error('raw conflict'),{code:'P2010',meta:{driverAdapterError:{cause:{originalCode:'40001'}}}}),
  Object.assign(new Error('raw conflict'),{code:'P2010',meta:{code:'40P01'}}),
 ]) {const f=commitFailure(error);await assert.rejects(f.run(),{statusCode:409});assert.equal(f.attempts(),1);}
});
test('unrelated adapter, database and ordinary update errors are not masked as link conflicts',async()=>{
 for(const error of [
  new Error('TransactionWriteConflict'),
  Object.assign(new Error('ConnectionClosed'),{name:'DriverAdapterError',cause:{kind:'ConnectionClosed',originalCode:'08006'}}),
  Object.assign(new Error('bad SQL'),{code:'P2010',meta:{code:'42601'}}),
  Object.assign(new Error('missing table'),{code:'P2021'}),
 ]) {const f=commitFailure(error);await assert.rejects(f.run(),e=>e===error);assert.equal(f.attempts(),1);}
 const error=Object.assign(new Error('TransactionWriteConflict'),{name:'DriverAdapterError'});
 await assert.rejects(persistEmployeeLink({}, {actor,targetId:'user'}, async()=>{throw error;}),e=>e===error);
});
