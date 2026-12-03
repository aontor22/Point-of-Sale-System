import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasPermission,canAccessPath,getPermissionForUiAction,filterSidebarSections} from '../../frontend/src/utils/permissions.js';
const url='/hrm/leaves';const user=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions});
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('leave view, sidebar and CRUD actions use exact independent grants',()=>{
 const paths=[url,'/hrm/employees','/hrm/attendance','/hrm/payroll'];
 const sections=[{items:[{subItems:paths.map(path=>({path}))}]}];
 for(const a of ['view','create','update','delete']){
  const key=`hrm.leaves.${a}`;const actor=user(key);
  assert.equal(getPermissionForUiAction(a,url),key);
  assert.equal(canAccessPath(url,actor),a==='view');
  assert.equal(hasPermission(key,user(`hrm.${a}`)),false);
  for(const b of ['view','create','update','delete'])assert.equal(hasPermission(`hrm.leaves.${b}`,actor),a===b);
  for(const p of paths.slice(1))assert.equal(canAccessPath(p,actor),false);
 }
 assert.deepEqual(filterSidebarSections(sections,user('hrm.leaves.view'))[0].items[0].subItems,[{path:url}]);
 assert.equal(canAccessPath(url,user('hrm.view')),false);
});
test('leave table uses its own options endpoint and shared explicit action guards',()=>{
 const cfg=read('frontend/src/pages/hrm/hrmConfigs.jsx').split('  leaves: {')[1].split('\n  },')[0];
 assert.ok(cfg.includes('permissionPrefix: "hrm.leaves"'));assert.ok(cfg.includes('getOptions: getLeaveOptions'));assert.doesNotMatch(cfg,/getHrmOptions/);
 assert.ok(read('frontend/src/App.jsx').includes('path="/hrm/leaves" element={withPermission("hrm.leaves.view"'));
 assert.ok(read('frontend/src/services/hrmService.js').includes('api.get("/hrm/leaves/options")'));
 const table=read('frontend/src/pages/hrm/HrmTablePage.jsx');for(const a of ['Create','Update','Delete'])assert.ok(table.includes(`can${a}`));
});
