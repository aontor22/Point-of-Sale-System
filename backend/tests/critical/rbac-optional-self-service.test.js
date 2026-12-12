'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {PERMISSION_CATALOG}=require('../../src/modules/role/permission-catalog');
const rows=require('../../src/modules/role/permission-catalog.self-service.v1.json');
const {hasPermission}=require('../../src/middleware/permission.middleware');
const access=require('../../src/docs/route-access.generated.json');
const {missingCompanyContext}=require('../../src/middleware/tenant-context');
const keys=rows.map(r=>r.key);
const actor=(roleType,grants,extra={})=>({id:'u',roleType,companyId:'a',role:{status:true,companyId:'a',permissions:grants.map(key=>({permission:{key}}))},...extra});
test('eight new keys are exact and independent across every company user identity',()=>{
 a.equal(PERMISSION_CATALOG.length,395);a.equal(new Set(PERMISSION_CATALOG.map(x=>x.key)).size,395);a.equal(keys.length,8);
 for(const type of ['ADMIN','MANAGER','CASHIER','STAFF','SUPERVISOR'])for(const key of keys){
  for(const grant of [...keys,'*','all','messages.*','messages.manage','profile.manage','attendanceSelf.manage','hrm.manage','hrm.*'])a.equal(hasPermission(actor(type,[grant]),key),key===grant,`${type}: ${grant} -> ${key}`);
  a.equal(hasPermission(actor(type,[key],{role:null}),key),false);a.equal(hasPermission(actor(type,[key],{companyId:'b'}),key),false);
  const inactive=actor(type,[key]);inactive.role.status=false;a.equal(hasPermission(inactive,key),false);
  a.equal(hasPermission(actor(type,['*']),'superadmin.manage'),false);
  a.equal(hasPermission(actor('SUPER_ADMIN',[]),key),true);
 }
});
test('all eleven previously authenticated-only optional operations have explicit route gates',()=>{
 const gates={
  'GET /topbar/messages':['messages.view'], 'GET /topbar/message-recipients':['messages.view','messages.send-others'], 'POST /topbar/messages':['messages.view'], 'PUT /topbar/messages/{id}/read':['messages.view','messages.read'], 'DELETE /topbar/messages/{id}':['messages.view','messages.delete'],
  'PUT /profile':['profile.update'],'PUT /currency/preference':['settings.financial.update'],
  'POST /hrm/attendance/passkeys/register/options':['attendanceSelf.register'],'POST /hrm/attendance/passkeys/register/verify':['attendanceSelf.register'],
  'POST /hrm/attendance/passkeys/punch/options':['attendanceSelf.punch'],'POST /hrm/attendance/passkeys/punch/verify':['attendanceSelf.punch']};
 for(const [op,grants] of Object.entries(gates)){a.equal(access[op].authentication,'jwt');a.deepEqual(access[op].allOf,grants);}
 a.deepEqual(access['POST /topbar/messages'].anyOf,[['messages.send-self','messages.send-others']]);
});
test('every no-explicit-gate operation is accounted for by the intentional exception inventory',()=>{
 const actual=Object.entries(access).filter(([,r])=>!r.allOf.length&&!r.anyOf.length&&!r.conditional.length).map(([k])=>k).sort();
 a.equal(Object.keys(access).length,443);a.deepEqual(actual,['GET /auth/login-preview','GET /auth/me','GET /currency','GET /health','GET /health/live','GET /health/ready','GET /profile','GET /settings/public/website','GET /topbar/notifications','POST /auth/login','POST /auth/logout','POST /currency/convert','POST /hrm/attendance/passkeys/self/revoke','POST /hrm/attendance/passkeys/self/status','POST /pos/scan-sessions/{sessionId}/scans','PUT /profile/password'].sort());
 for(const type of ['ADMIN','MANAGER','CASHIER','STAFF','SUPERVISOR'])a.equal(missingCompanyContext({baseUrl:'/api/currency',method:'PUT',route:{path:'/preference'},user:actor(type,[],{companyId:null})}),true);
 a.equal(missingCompanyContext({baseUrl:'/api/currency',method:'PUT',route:{path:'/preference'},user:actor('SUPER_ADMIN',[],{companyId:null})}),false);
});
