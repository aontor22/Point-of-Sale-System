'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { userTransaction, checkedTarget, checkedAccountData, sessionChange, deactivateAccount } = require('../../src/modules/user/user-security.service');
const { persistEmployeeLink } = require('../../src/modules/user/employee-link.service');
const grants = (...keys) => keys.map(key => ({permission:{key}}));
const role = (keys = ['products.view'], patch = {}) => ({id:'r',companyId:'c',status:true,permissions:grants(...keys),...patch});
const actor = {id:'a',companyId:'c',company:{status:true},roleId:'ra',roleType:'ADMIN',status:'ACTIVE',authVersion:2,role:role(['users.create','users.update','users.delete','users.status.activate','users.status.deactivate','roles.manage','products.view','hrm.employees.update'],{id:'ra'})};
const target = {id:'u',companyId:'c',roleType:'CASHIER',roleId:'r',role:role(),status:'ACTIVE',authVersion:1,employeeId:null,email:'u@example.test',ownedCompany:null};
const create = {roleType:'CASHIER',roleId:'r',status:'ACTIVE'};
function fixture({current=actor, account=target, selected=role(), department=true, conflict}={}) {
 const writes=[]; const tx={user:{findUnique:async()=>current,findFirst:async({where})=>where.employeeId?null:account&&account.id===where.id&&account.companyId===where.companyId?account:null,update:async opts=>{writes.push(opts);return opts;}},role:{findFirst:async({where})=>selected&&selected.id===where.id&&selected.status&&where.OR.some(x=>x.companyId===selected.companyId)?selected:null},department:{findFirst:async({where})=>department&&where.companyId==='c'?{id:where.id}:null},employee:{findFirst:async()=>({id:'e'})},attendancePasskey:{count:async()=>0},attendancePasskeyChallenge:{count:async()=>0}};
 const db={$transaction:async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');const result=await fn(tx);if(conflict)throw conflict;return result;}};
 return {tx,db,writes,run:(perm,fn)=>userTransaction(db,actor,perm,fn)};
}
const denied = (p,statusCode=403)=>assert.rejects(p,{statusCode});
test('fresh actor permission, context, role and company are verified in transaction',async()=>{
 for(const current of [null,{...actor,status:'INACTIVE'},{...actor,authVersion:3},{...actor,companyId:'other'},{...actor,roleId:'other'}]) await denied(fixture({current}).run('users.update',()=>assert.fail('write')),401);
 for(const current of [{...actor,company:{status:false}},{...actor,role:role([])},{...actor,role:role(['users.update'],{status:false})}]) await denied(fixture({current}).run('users.update',()=>assert.fail('write')));
});
test('tenant scope, own account, owner, platform and higher authority protected from all target mutations',async()=>{
 for(const account of [{...target,companyId:'foreign'}, {...target,id:'a'}, {...target,ownedCompany:{id:'c'}}, {...target,roleType:'SUPER_ADMIN'}, {...target,role:role(['finance.delete'])}, {...target,role:role(['finance.delete'],{status:false})}, {...target,role:role(['products.view'],{companyId:'foreign'})}]){
  const f=fixture({account});await denied(checkedTarget(f.tx,actor,account.id),account.companyId==='foreign'?404:403);assert.equal(f.writes.length,0);
 }
 const f=fixture({account:{...target,roleType:'ADMIN'}});await denied(checkedTarget(f.tx,{...actor,roleType:'MANAGER'},'u'));
});
test('legitimate company target and shared ordinary role remain supported',async()=>{
 const f=fixture({selected:role(['products.view'],{companyId:null})});assert.equal(await checkedTarget(f.tx,actor,'u'),target);assert.equal(await checkedAccountData(f.tx,actor,create),create);
});
test('new role assignment requires roles.manage, active scoped role and delegation ceiling',async()=>{
 const low={...actor,role:role(['users.create','users.update','products.view'])};
 await denied(checkedAccountData(fixture().tx,low,create));
 for(const selected of [role(['products.view'],{companyId:'foreign'}),role(['products.view'],{status:false})]) await denied(checkedAccountData(fixture({selected}).tx,actor,create),400);
 for(const keys of [['finance.delete'],['superadmin.view'],['*'],['all'],['products.manage']]) await denied(checkedAccountData(fixture({selected:role(keys)}).tx,actor,create));
});
test('platform identities cannot be created via generic users endpoint; ADMIN type reserved',async()=>{
 const f=fixture(); await denied(checkedAccountData(f.tx,actor,{...create,roleType:'SUPER_ADMIN'}),400);
 await denied(checkedAccountData(f.tx,{...actor,roleType:'MANAGER'},{...create,roleType:'ADMIN'}));
 await denied(checkedAccountData(f.tx,{...actor,companyId:null,roleType:'SUPER_ADMIN'},create));
 await denied(checkedAccountData(fixture({selected:role(['superadmin.view'])}).tx,{...actor,roleType:'SUPER_ADMIN'},create));
});
test('ordinary updates need no role-management right; role changes and deactivation do',async()=>{
 const low={...actor,role:role(['users.update','users.status.activate','products.view'])}; const f=fixture();
 assert.deepEqual(await checkedAccountData(f.tx,low,{fullName:'New',roleId:'r',roleType:'CASHIER',status:'ACTIVE'},target),{fullName:'New',roleId:'r',roleType:'CASHIER',status:'ACTIVE'});
 await denied(checkedAccountData(f.tx,low,{roleId:null},target));await denied(checkedAccountData(f.tx,low,{roleType:'STAFF'},target));await denied(checkedAccountData(f.tx,low,{status:'SUSPENDED'},target));
 await denied(checkedAccountData(fixture({selected:role([],{status:false})}).tx,low,{status:'ACTIVE'},{...target,status:'INACTIVE'}),400);
});
test('department scope and status validation',async()=>{
 await denied(checkedAccountData(fixture({department:false}).tx,actor,{...create,departmentId:'foreign'}),400);
 await denied(checkedAccountData(fixture().tx,actor,{...create,status:'invalid'}),400);
 assert.equal((await checkedAccountData(fixture().tx,actor,{...create,departmentId:'d'})).departmentId,'d');
});
test('security changes invalidate sessions exactly once; unchanged metadata does not',()=>{
 for(const data of [{email:'new@example.test'},{password:'hash'},{roleId:null},{roleType:'STAFF'},{status:'INACTIVE'}]) assert.deepEqual(sessionChange(target,data),{authVersion:{increment:1}});
 assert.deepEqual(sessionChange(target,{fullName:'New',roleId:'r',status:'ACTIVE'}),{});
 assert.deepEqual(sessionChange(target,{status:'INACTIVE'},{authVersion:{increment:1}}),{authVersion:{increment:1}});
});
test('account deactivation is idempotent and revokes old session',async()=>{
 const f=fixture();await deactivateAccount(f.tx,target);await deactivateAccount(f.tx,{...target,status:'INACTIVE'});assert.deepEqual(f.writes,[{where:{id:'u'},data:{status:'INACTIVE',authVersion:{increment:1}}}]);
});
test('employee link joins outer transaction, keeps scoped checks and increments only once',async()=>{
 const f=fixture(); const result=await f.run('users.update',async(tx,fresh)=>{const current=await checkedTarget(tx,fresh,'u');await checkedAccountData(tx,fresh,{},current);return persistEmployeeLink(tx,{actor:fresh,targetId:'u',employeeId:'e',expectedEmployeeId:null,inTransaction:true},async(client,data)=>{assert.equal(client,tx);return {...data,...sessionChange(current,{},data)};});});
 assert.deepEqual(result,{employeeId:'e',authVersion:{increment:1}});
});
test('serializable write conflicts become 409 and unrelated errors remain errors',async()=>{
 const conflict=Object.assign(new Error('TransactionWriteConflict'),{name:'DriverAdapterError'});await denied(fixture({conflict}).run('users.update',()=>true),409);
 const other=new Error('other');await assert.rejects(fixture({conflict:other}).run('users.update',()=>true),e=>e===other);
});
test('controller paths share transaction, account guard, plan checks and alternate deactivation guard',()=>{
 const fs=require('node:fs'), path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'../../src/modules',p),'utf8');const users=read('user/user.controller.js'),requests=read('deleteAccountRequest/deleteAccountRequest.controller.js');
 assert.match(users,/userTransaction\(prisma, req.user, "users.create"/);assert.match(users,/userTransaction\(prisma, req.user, "users.update"/);assert.match(users,/userTransaction\(prisma, req.user, "users.status.deactivate"/);assert.equal((users.match(/resource: "users", client: tx/g)||[]).length,2);assert.match(users,/sessionChange\(current, data, linkData\)/);
 assert.equal((requests.match(/userTransaction\(prisma, req.user, "users.deletion-requests.(create|review|delete)"/g)||[]).length,4);assert.match(requests,/checkedTarget\(tx, actor, existing.userId\)/);assert.match(requests,/await deactivateAccount\(tx, target\)/);assert.doesNotMatch(requests,/prisma.user.updateMany/);
});
