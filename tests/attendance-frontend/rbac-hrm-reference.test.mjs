import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasPermission,canAccessPath,getPermissionForUiAction,filterSidebarSections} from '../../frontend/src/utils/permissions.js';
const paths={departments:'departments',designation:'designations',shifts:'shifts',holidays:'holidays'};
const user=permissions=>({roleType:'MANAGER',companyId:'c',permissions});
const actions=['view','create','update','delete'];
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('each HRM reference page and sidebar is independently controlled',()=>{
 const sections=[{items:[{subItems:Object.keys(paths).map(p=>({path:`/hrm/${p}`}))}]}];
 for(const [url,resource] of Object.entries(paths)) {
  const actor=user([`hrm.${resource}.view`]);
  for(const path of Object.keys(paths)) assert.equal(canAccessPath(`/hrm/${path}`,actor),url===path);
  assert.equal(canAccessPath('/hrm/employees',actor),false);
  assert.equal(canAccessPath('/hrm/payroll',actor),false);
  assert.deepEqual(filterSidebarSections(sections,actor)[0].items[0].subItems,[{path:`/hrm/${url}`}]);
  assert.equal(canAccessPath(`/hrm/${url}`,user(['hrm.view'])),false);
 }
});
test('granular action labels, exact grants and legacy wildcard match backend behavior',()=>{
 for(const [url,resource] of Object.entries(paths)) for(const action of actions) {
  const key=`hrm.${resource}.${action}`;
  assert.equal(getPermissionForUiAction(action,`/hrm/${url}`),key);
  assert.equal(hasPermission(key,user([key])),true);
  assert.equal(hasPermission(key,user([`hrm.${action}`])),false);
  for(const broad of ['*','hrm.*','hrm.manage']) assert.equal(hasPermission(key,user([broad])),true);
 }
});
test('reference forms use explicit permissions and do not fetch broad employee options',()=>{
 const cfg=read('frontend/src/pages/hrm/hrmConfigs.jsx');
 const table=read('frontend/src/pages/hrm/HrmTablePage.jsx');
 const app=read('frontend/src/App.jsx');
 for(const [url,r] of Object.entries(paths)) {
  const block=cfg.split(`  ${r}: {`)[1].split('\n  },')[0];
  assert.ok(block.includes(`permissionPrefix: "hrm.${r}"`));
  assert.doesNotMatch(block,/getOptions/);
  assert.ok(app.includes(`path="/hrm/${url}" element={withPermission("hrm.${r}.view"`));
 }
 assert.match(table,/config.createItem && canCreate/);
 assert.match(table,/config.updateItem && !isRowLocked\?\.\(row\) && canUpdate/);
 assert.match(table,/config.deleteItem && !isRowLocked\?\.\(row\) && canDelete/);
 assert.match(table,/if \(\(!config.createItem \|\| !canCreate\)/);
 assert.match(table,/if \(\(!config.updateItem \|\| !canUpdate\)/);
 assert.match(table,/if \(!config.deleteItem \|\| isRowLocked\?\.\(item\) \|\| !canDelete/);
});
