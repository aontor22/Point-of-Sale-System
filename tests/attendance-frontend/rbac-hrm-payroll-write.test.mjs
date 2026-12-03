import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasPermission,canAccessPath,getPermissionForUiAction,filterSidebarSections} from '../../frontend/src/utils/permissions.js';
const url='/hrm/payroll';const user=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions});
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('payroll view, sidebar and CRUD actions use exact independent grants',()=>{
 const paths=[url,'/hrm/employees','/hrm/attendance','/hrm/leaves'];
 const sections=[{items:[{subItems:paths.map(path=>({path}))}]}];
 for(const a of ['view','create','update','delete']){
  const key=`hrm.payroll.${a}`;const actor=user(key);
  assert.equal(getPermissionForUiAction(a,url),key);
  assert.equal(canAccessPath(url,actor),a==='view');
  assert.equal(hasPermission(key,user(`hrm.${a}`)),false);
  assert.equal(hasPermission(key,user("hrm.payroll.manage")),false);
  for(const b of ['view','create','update','delete'])assert.equal(hasPermission(`hrm.payroll.${b}`,actor),a===b);
  for(const p of paths.slice(1))assert.equal(canAccessPath(p,actor),false);
 }
 assert.deepEqual(filterSidebarSections(sections,user('hrm.payroll.view'))[0].items[0].subItems,[{path:url}]);
 assert.equal(canAccessPath(url,user('hrm.view')),false);
});
test('payroll table uses its own options endpoint and shared explicit action guards',()=>{
 const cfg=read('frontend/src/pages/hrm/hrmConfigs.jsx').split('  payroll: {')[1].split('\n  },')[0];
 assert.ok(cfg.includes('permissionPrefix: "hrm.payroll"'));assert.ok(cfg.includes('getOptions: getPayrollOptions'));assert.doesNotMatch(cfg,/getHrmOptions/);
 assert.ok(read('frontend/src/App.jsx').includes('path="/hrm/payroll" element={withPermission("hrm.payroll.view"'));
 assert.ok(read('frontend/src/services/hrmService.js').includes('api.get("/hrm/payroll/options")'));
 const table=read('frontend/src/pages/hrm/HrmTablePage.jsx');for(const a of ['Create','Update','Delete'])assert.ok(table.includes(`can${a}`));
});
