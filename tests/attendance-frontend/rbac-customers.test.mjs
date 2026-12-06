import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hasPermission, canAccessPath, canAccessSidebarItem, getPermissionForUiAction } from '../../frontend/src/utils/permissions.js';
const require = createRequire(import.meta.url);
const backend = require('../../backend/src/middleware/permission.middleware.js');
const read = p => fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const keys = ['view','create','update','delete'].map(a => `customers.${a}`);

test('customer CRUD permissions match backend independently, including broad grants', () => {
  for (const grant of [...keys,'customers.*','customers.manage','*','pos.view','pos.create','settings.view','suppliers.view','sales.view']) {
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
    assert.equal(canAccessPath('/peoples/customers',user),backend.hasPermission(user,'customers.view'));
    assert.equal(canAccessSidebarItem({path:'/peoples/customers'},user),backend.hasPermission(user,'customers.view'));
  }
  for(const action of ['view','create','update','delete']) assert.equal(getPermissionForUiAction(action,'/peoples/customers'),`customers.${action}`);
});

test('customer form and mutations enforce independent rights and use scoped custom fields', () => {
  const ui=read('frontend/src/pages/people/Customer.jsx');
  for(const [action,handler] of [['create','handleAddSave'],['update','handleEditSave'],['delete','handleDelete']]) {
    assert.match(ui,new RegExp(`const ${handler} = async \\([^)]*\\) => \\{\\s*if \\(!hasPermission\\("customers\\.${action}"\\)\\)`));
  }
  for(const s of ['open={editOpen && canUpdate}','open={addOpen && canCreate}','{canUpdate && (','{canDelete && (','isVisible={isInventoryReportVisible && canCreate}','permission="customers.create"','await getCustomerOptions()','<ExportsButtons />']) assert.ok(ui.includes(s),s);
  assert.doesNotMatch(ui,/getSettingsPage/);
  assert.match(read('frontend/src/services/customerService.js'),/api.get\("\/customers\/options"\)/);
});
