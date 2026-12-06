import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const req=createRequire(import.meta.url),backend=req('../../backend/src/middleware/permission.middleware.js');
const keys=req('../../backend/src/modules/role/permission-catalog.manufacturing.v1.json').map(x=>x.key);
const actor=(...keys)=>({companyId:'a',roleType:'MANAGER',permissions:keys,role:{companyId:'a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('manufacturing permissions, page and sidebar match independent backend grants',()=>{
 for(const grant of [...keys,'manufacturing.complete','manufacturing.reverse','manufacturing.view','manufacturing.bom.manage','manufacturing.order.manage','manufacturing.*','manufacturing.manage','*','reports.export','stock.view']){
  const user=actor(grant);for(const key of [...keys,'manufacturing.complete','manufacturing.reverse'])assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  const view=backend.hasPermission(user,'manufacturing.bom.view')||backend.hasPermission(user,'manufacturing.order.view');
  assert.equal(canAccessPath('/manufacturing',user),view);assert.equal(canAccessSidebarItem({path:'/manufacturing',permission:['manufacturing.bom.view','manufacturing.order.view']},user),view);
 }
 assert.equal(getPermissionForUiAction('Export XLSX','/manufacturing'),'manufacturing.order.export');assert.equal(hasPermission([],actor('*')),false);
});
test('manufacturing tab data, modal and handler actions are independently guarded',()=>{
 const page=read('frontend/src/pages/manufacturing/Manufacturing.jsx');
 for(const key of ['bom.create','bom.update','order.create','order.release','order.replan','order.cancel','order.delete','order.export','complete','reverse'])assert.ok(page.includes(`allowed("${key}")`),key);
 assert.ok(page.includes('allowed(`bom.${type}`)'));assert.ok(page.includes('allowed(bomEditingId ? "bom.update" : "bom.create")'));
 assert.ok(page.includes('if (!hasPermission("manufacturing.bom.view")) return;'));assert.ok(page.includes('if (!hasPermission("manufacturing.order.view")) return;'));
 for(const name of ['canViewBom','canViewOrder'])assert.ok(page.includes(`{${name} ? <TabsTrigger`)&&page.includes(`{${name} ? <TabsContent`));
 assert.ok(page.includes('current?.companyId !== owner.companyId || !allowed("order.export")'));
 assert.ok(page.includes('open={bomOpen && (bomEditingId ? canBomUpdate : canBomCreate)}'));
 assert.ok(read('frontend/src/App.jsx').includes('withPermission(["manufacturing.bom.view", "manufacturing.order.view"], <Manufacturing />)'));
});
