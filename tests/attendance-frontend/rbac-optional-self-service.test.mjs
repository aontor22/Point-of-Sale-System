import test from 'node:test';
import a from 'node:assert/strict';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath} from '../../frontend/src/utils/permissions.js';
import {ROLE_PRESETS} from '../../frontend/src/pages/userManagement/rolePresets.js';
const req=createRequire(import.meta.url);const b=req('../../backend/src/middleware/permission.middleware.js');const rows=req('../../backend/src/modules/role/permission-catalog.self-service.v1.json');const keys=rows.map(x=>x.key);
const actor=(roleType,grants)=>({id:'u',roleType,companyId:'a',permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
test('all six identity types share exact new grant decisions between UI and API',()=>{
 for(const type of ['ADMIN','MANAGER','CASHIER','STAFF','SUPERVISOR','SUPER_ADMIN'])for(const key of keys)for(const grant of [...keys,'*','all','messages.*','messages.manage','profile.manage','attendanceSelf.manage','hrm.*','hrm.manage']){const u=actor(type,[grant]);a.equal(hasPermission(key,u),b.hasPermission(u,key));}
 for(const type of ['ADMIN','MANAGER','CASHIER','STAFF','SUPERVISOR']){a.equal(canAccessPath('/messages',actor(type,['messages.read'])),false);a.equal(canAccessPath('/messages',actor(type,['messages.view'])),true);}
});
test('eleven presets preserve existing non-Auditor self-service policy and Auditor has view grants only',()=>{
 a.equal(ROLE_PRESETS.length,11);
 for(const p of ROLE_PRESETS){
  const added=['store-operations-manager','sales-representative','warehouse-staff'].includes(p.id);
  if(p.id==='auditor') a.ok(p.permissionKeys.every(k=>k.endsWith('.view')));
  else { for(const k of ['profile.update','attendanceSelf.register','attendanceSelf.punch']) a.ok(p.permissionKeys.includes(k),p.name+': '+k); if(!added) for(const k of ['messages.view','messages.read','messages.send-self']) a.ok(p.permissionKeys.includes(k)); }
  for(const k of ['messages.delete','messages.send-others']) a.ok(!p.permissionKeys.includes(k));
 }
});
