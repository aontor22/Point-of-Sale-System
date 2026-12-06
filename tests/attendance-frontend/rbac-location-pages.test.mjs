import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hasPermission, canAccessPath, canAccessSidebarItem, getPermissionForUiAction } from '../../frontend/src/utils/permissions.js';
const require = createRequire(import.meta.url);
const backend = require('../../backend/src/middleware/permission.middleware.js');
const modules = [['stores', 'Store'], ['warehouses', 'WareHouse']];
const keys = modules.flatMap(([m]) => ['view','create','update','delete'].map(a => `${m}.${a}`));
const read = p => fs.readFileSync(new URL('../../'+p, import.meta.url), 'utf8');

test('location CRUD permission parity, independent page access and sidebar', () => {
  for (const grant of [...keys, 'warehouses.*', 'stores.*', 'warehouses.manage', 'stores.manage', '*', 'stock.view', 'pos.view', 'products.create']) {
    const user = {companyId:'a', permissions:[grant], role:{companyId:'a', status:true, permissions:[{permission:{key:grant}}]}};
    for (const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
    for (const [mod] of modules) {
      const path = `/peoples/${mod}`;
      const allowed = backend.hasPermission(user,`${mod}.view`);
      assert.equal(canAccessPath(path,user),allowed);
      assert.equal(canAccessSidebarItem({path},user),allowed);
      for (const action of ['view','create','update','delete']) assert.equal(getPermissionForUiAction(action,path),`${mod}.${action}`);
    }
  }
});

test('location mutation controls, event handlers and modal access enforce exact grants', () => {
  for (const [mod, page] of modules) {
    const ui = read(`frontend/src/pages/people/${page}.jsx`);
    for (const [action, handler] of [['create','handleAddSave'],['update','handleEditSave'],['delete','handleDelete']]) {
      assert.ok(ui.includes(`hasPermission("${mod}.${action}")`));
      assert.ok(ui.match(new RegExp(`const ${handler} = async \\([^)]*\\) => \\{\\s*if \\(!hasPermission\\("${mod}\\.${action}"\\)\\)`)));
    }
    for (const value of ['open={editOpen && canUpdate}','open={addOpen && canCreate}','{canUpdate && (','{canDelete && (','isVisible={isInventoryReportVisible && canCreate}']) assert.ok(ui.includes(value),value);
    assert.ok(ui.includes(`permission="${mod}.create"`));
    assert.ok(ui.includes('<ExportsButtons />')); // existing placeholders are not implemented as an export feature here
  }
});
