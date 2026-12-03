import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasPermission,canAccessPath,getPermissionForUiAction,filterSidebarSections} from '../../frontend/src/utils/permissions.js';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions});
const base='/hrm/employees';
test('employee list, add route and sidebar check separate grants',()=>{
 const section=[{items:[{subItems:[{path:base},{path:'/hrm/departments'},{path:'/hrm/leaves'}]}]}];
 assert.equal(canAccessPath(base,actor('hrm.employees.view')),true);
 assert.equal(canAccessPath(base+'/add',actor('hrm.employees.view')),false);
 assert.equal(canAccessPath(base+'/add',actor('hrm.employees.create')),true);
 assert.equal(canAccessPath(base,actor('hrm.employees.create')),false);
 assert.equal(canAccessPath(base,actor('hrm.view')),false);
 assert.equal(canAccessPath(base+'/add',actor('hrm.create')),false);
 assert.deepEqual(filterSidebarSections(section,actor('hrm.employees.view'))[0].items[0].subItems,[{path:base}]);
 for(const path of ['/hrm/leaves','/hrm/departments','/hrm/attendance','/hrm/payroll']) assert.equal(canAccessPath(path,actor('hrm.employees.view')),false);
});
test('employee actions and broad grants mirror backend',()=>{
 for(const a of ['view','create','update','delete']) {
  const k=`hrm.employees.${a}`;assert.equal(getPermissionForUiAction(a,base),k);
  assert.equal(hasPermission(k,actor(k)),true);assert.equal(hasPermission(k,actor(`hrm.${a}`)),false);
  for(const b of ['*','hrm.*','hrm.manage']) assert.equal(hasPermission(k,actor(b)),true);
 }
 assert.equal(getPermissionForUiAction('Export',base),'reports.export');
});
test('employee form, add, shift update and linking use scoped permission and options',()=>{
 const app=read('frontend/src/App.jsx');const emp=read('frontend/src/pages/hrm/Employee.jsx');const add=read('frontend/src/components/view/AddEmployeeView.jsx');const cfg=read('frontend/src/pages/hrm/hrmConfigs.jsx');const svc=read('frontend/src/services/hrmService.js');const users=read('frontend/src/pages/userManagement/Users.jsx');
 assert.ok(app.includes('path="/hrm/employees" element={withPermission("hrm.employees.view"'));
 assert.ok(app.includes('path="/hrm/employees/add" element={withPermission("hrm.employees.create"'));
 assert.match(emp,/permission="hrm.employees.create"/);assert.match(emp,/hasPermission\("hrm.employees.update"\)/);assert.match(emp,/getEmployeeOptions\(\)/);assert.doesNotMatch(emp,/getHrmOptions/);
 assert.match(add,/getEmployeeOptions\(\)/);assert.match(add,/if \(!hasPermission\("hrm.employees.create"\)\) return/);assert.doesNotMatch(add,/getHrmOptions/);
 assert.match(cfg,/permissionPrefix: "hrm.employees",\s*getOptions: getEmployeeOptions/);
 assert.match(svc,/api.get\("\/hrm\/employees\/options"\)/);assert.match(users,/can\("hrm.employees.view"\) && can\("hrm.employees.update"\)/);
});
