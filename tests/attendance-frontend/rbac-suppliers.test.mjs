import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hasPermission, canAccessPath, canAccessSidebarItem, getPermissionForUiAction } from '../../frontend/src/utils/permissions.js';
const require = createRequire(import.meta.url);
const backend = require('../../backend/src/middleware/permission.middleware.js');
const read = p => fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const keys = ['view','create','update','delete'].map(a => `suppliers.${a}`);

test('supplier CRUD permissions match backend independently, including broad grants', () => {
  for (const grant of [...keys,'suppliers.*','suppliers.manage','*','pos.view','pos.create','settings.view','customers.view','purchases.view','sales.view']) {
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
    assert.equal(canAccessPath('/peoples/suppliers',user),backend.hasPermission(user,'suppliers.view'));
    assert.equal(canAccessSidebarItem({path:'/peoples/suppliers'},user),backend.hasPermission(user,'suppliers.view'));
  }
  for(const action of ['view','create','update','delete']) assert.equal(getPermissionForUiAction(action,'/peoples/suppliers'),`suppliers.${action}`);
});

test('supplier form and mutations enforce independent rights', () => {
  const ui=read('frontend/src/pages/people/Supplier.jsx');
  for(const [action,handler] of [['create','handleAddSave'],['update','handleEditSave'],['delete','handleDelete']]) {
    assert.match(ui,new RegExp(`const ${handler} = async \\([^)]*\\) => \\{\\s*if \\(!hasPermission\\("suppliers\\.${action}"\\)\\)`));
  }
  for(const s of ['open={editOpen && canUpdate}','open={addOpen && canCreate}','{canUpdate && (','{canDelete && (','isVisible={isInventoryReportVisible && canCreate}','permission="suppliers.create"','<ExportsButtons />']) assert.ok(ui.includes(s),s);
});
