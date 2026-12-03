'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { hasPermission, getUserPermissionKeys, anyPermission } = require('../../src/middleware/permission.middleware');
const { assertDelegation, checkedPermissions, roleTransaction } = require('../../src/modules/role/role-security.service');
const { createResponse, createNext } = require('../helpers/httpMocks');
const entries = keys => keys.map(key => ({ permission: { id: `p:${key}`, key } }));
const actor = (keys=['roles.manage','products.view'], overrides={}) => ({ id:'actor', companyId:'c1', roleId:'own', roleType:'MANAGER', status:'ACTIVE', authVersion:2, company:{status:true}, role:{id:'own',companyId:'c1',status:true,permissions:entries(keys)}, ...overrides });

test('platform rights cannot be inherited from a tenant role, wildcard or manage alias', () => {
  for (const keys of [['superadmin.view'],['superadmin.manage'],['superadmin.*'],['*']]) {
    const user = actor(keys);
    for (const key of ['superadmin.view','superadmin.manage']) assert.equal(hasPermission(user,key),false);
    const res=createResponse(), next=createNext(); anyPermission(['superadmin.view'])( {user},res,next); assert.equal(res.statusCode,403); assert.equal(next.calls.length,0);
  }
  assert.equal(hasPermission(actor([], {roleType:'SUPER_ADMIN'}),'superadmin.manage'),true);
});
test('disabled and foreign roles contribute no tenant permissions', () => {
  for (const role of [{companyId:'c1',status:false,permissions:entries(['products.view'])},{companyId:'c2',status:true,permissions:entries(['products.view'])}]) {
    const user=actor([],{role}); assert.deepEqual(getUserPermissionKeys(user),[]); assert.equal(hasPermission(user,'products.view'),false);
  }
});
test('delegation ceiling checks exact broad grants, allows existing implied granular grants', () => {
  assert.doesNotThrow(()=>assertDelegation(actor(['products.manage']),['products.view','products.manage']));
  assert.throws(()=>assertDelegation(actor(['products.*']),['products.manage']),{statusCode:403});
  assert.throws(()=>assertDelegation(actor(['products.manage']),['products.*']),{statusCode:403});
  assert.throws(()=>assertDelegation(actor(),['products.delete']),{statusCode:403});
  for(const key of ['*','all','superadmin.view','superadmin.manage']) assert.throws(()=>assertDelegation(actor([],{roleType:'SUPER_ADMIN'}),[key]),{statusCode:403});
  assert.doesNotThrow(()=>assertDelegation(actor([],{roleType:'SUPER_ADMIN',companyId:null}),['superadmin.manage']));
});
test('catalog validation rejects unknown or malformed keys and resolves duplicates',async()=>{
  const tx={permission:{findMany:async({where})=>where.key.in.filter(k=>k==='products.view').map(key=>({id:`p:${key}`,key}))}};
  for(const value of [null,'products.view',[{}],[' products.view'],['']]) await assert.rejects(checkedPermissions(tx,actor(),value),{statusCode:400});
  await assert.rejects(checkedPermissions(tx,actor(['products.unknown']),['products.unknown']),{statusCode:400});
  assert.deepEqual(await checkedPermissions(tx,actor(),['products.view','products.view']),[{id:'p:products.view',key:'products.view'}]);
});
test('fresh actor is checked inside serializable transaction; stale, inactive or revoked actors cannot write', async()=>{
  const request=actor();
  for(const [fresh,statusCode] of [[null,401],[actor([], {authVersion:3}),401],[actor([], {status:'INACTIVE'}),401],[actor([]),403],[actor(undefined,{company:{status:false}}),403]]) {
    let ran=false;
    const db={$transaction:async(fn,options)=>{assert.deepEqual(options,{isolationLevel:'Serializable'});return fn({user:{findUnique:async()=>fresh}});}};
    await assert.rejects(roleTransaction(db,request,()=>{ran=true;}),{statusCode}); assert.equal(ran,false);
  }
});
test('commit conflicts map to 409 while unrelated database errors propagate',async()=>{
  for(const error of [Object.assign(new Error('conflict'),{code:'P2034'}),Object.assign(new Error('TransactionWriteConflict'),{name:'DriverAdapterError'}),Object.assign(new Error('raw conflict'),{code:'P2010',meta:{code:'40001'}})]) {
    await assert.rejects(roleTransaction({$transaction:async()=>{throw error;}},actor(),()=>{}),{statusCode:409});
  }
  const error=new Error('Connection closed'); await assert.rejects(roleTransaction({$transaction:async()=>{throw error;}},actor(),()=>{}),e=>e===error);
});

// Exercise actual handlers with mocked Prisma, including validation-before-write,
// transaction ordering and audit invocation. PostgreSQL races are a separate QA.
function fixture({request=actor(),targetKeys=['products.view'],targetId='target',targetCompany='c1',system=false,protectedUser=false,assigned=0,sourceStatus=true}={}) {
  const writes=[];
  const target={id:targetId,companyId:targetCompany,name:'Target',slug:'target',status:sourceStatus,isSystem:system,permissions:entries(targetKeys),_count:{users:assigned}};
  let created;
  const catalog=new Set(['products.view','products.delete','roles.manage','superadmin.manage']);
  const tx={user:{findUnique:async()=>request,findFirst:async()=>protectedUser?{id:'protected'}:null,updateMany:async(args)=>{writes.push(['revoke',args]);}},
    permission:{findMany:async({where})=>where.key.in.filter(k=>catalog.has(k)).map(key=>({id:`p:${key}`,key}))},
    role:{findFirst:async({where})=>where.id===target.id && (where.companyId===undefined ? where.OR?.some(x=>x.companyId===target.companyId) : where.companyId===target.companyId)?target:null,
      create:async({data})=>{writes.push(['create',data]); created={...data,id:'created',permissions:[]};return created;},
      update:async({data})=>{writes.push(['update',data]);Object.assign(target,data);return target;},
      findUnique:async({where})=>where.id==='created'?created:target,
      delete:async(args)=>{writes.push(['delete',args]);}},
    rolePermission:{deleteMany:async({where})=>{writes.push(['clear',where]);(where.roleId==='created'?created:target).permissions=[];},createMany:async({data})=>{writes.push(['grant',data]);(data[0].roleId==='created'?created:target).permissions=entries(data.map(x=>x.permissionId.slice(2)));}}};
  const db={$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,'Serializable');return fn(tx);}};
  const root=path.resolve(__dirname,'../../src'); const prismaPath=path.join(root,'config/prisma.js'), auditPath=path.join(root,'utils/auditLog.js'), controllerPath=path.join(root,'modules/role/role.controller.js');
  require.cache[prismaPath]={id:prismaPath,filename:prismaPath,loaded:true,exports:db};
  require.cache[auditPath]={id:auditPath,filename:auditPath,loaded:true,exports:{createAuditLog:async(args)=>writes.push(['audit',args])}};
  delete require.cache[controllerPath]; const controller=require(controllerPath);
  return {writes,run:async(method,body={})=>{const res=createResponse(),next=createNext();await controller[method]({user:request,body,params:{id:target.id}},res,next);return {res,error:next.calls[0]};}};
}
test('create and clone validate grants before writes; ordinary legitimate grants succeed',async()=>{
  for(const [method,settings,body] of [['createRole',{}, {name:'New',permissions:['products.delete']}],['cloneRole',{targetKeys:['products.delete']},{}]]) {
    const f=fixture(settings); assert.equal((await f.run(method,body)).error.statusCode,403); assert.deepEqual(f.writes,[]);
  }
  const f=fixture(); assert.equal((await f.run('createRole',{name:'New',permissions:['products.view']})).res.statusCode,201); assert.ok(f.writes.some(x=>x[0]==='grant'));
  const g=fixture(); assert.equal((await g.run('cloneRole')).res.statusCode,201);
});
test('update and delete deny foreign, own, system, protected and above-ceiling roles before writes',async()=>{
  for(const [settings,code] of [[{targetCompany:'c2'},404],[{targetId:'own'},403],[{system:true},403],[{protectedUser:true},403],[{targetKeys:['products.delete']},403]]) {
    for(const method of ['updateRole','deleteRole']) { const f=fixture(settings); assert.equal((await f.run(method,{name:'Edit'})).error.statusCode,code); assert.deepEqual(f.writes,[]); }
  }
  const f=fixture({assigned:1}); assert.equal((await f.run('deleteRole')).error.statusCode,400); assert.deepEqual(f.writes,[]);
});
test('permission and status changes revoke sessions; unchanged permission set and metadata do not',async()=>{
  for(const body of [{permissions:[]},{status:false}]) {const f=fixture(); assert.equal((await f.run('updateRole',body)).res.statusCode,200); assert.deepEqual(f.writes.find(x=>x[0]==='revoke')[1],{where:{roleId:'target'},data:{authVersion:{increment:1}}});}
  const f=fixture(); assert.equal((await f.run('updateRole',{name:'New name',permissions:['products.view','products.view']})).res.statusCode,200); assert.ok(!f.writes.some(x=>['revoke','clear'].includes(x[0])));
});
test('platform administrator can edit tenant roles but not delegate platform keys or disable protected accounts',async()=>{
  const request=actor([], {roleType:'SUPER_ADMIN'});
  for(const body of [{status:false},{permissions:['superadmin.manage']}]){const f=fixture({request,protectedUser:true});assert.equal((await f.run('updateRole',body)).error.statusCode,403);assert.deepEqual(f.writes,[]);}
  const f=fixture({request,system:true});assert.equal((await f.run('updateRole',{permissions:['products.delete']})).res.statusCode,200);
});
