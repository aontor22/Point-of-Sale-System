const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const read = p => fs.readFileSync(path.join(__dirname, '../../src', p), 'utf8');
const keys = ['view','create','update','delete'].map(a => `suppliers.${a}`);
const user = key => ({ companyId:'a', role:{ companyId:'a', status:true, permissions:[{permission:{key}}] } });

test('existing supplier CRUD keys remain independent with backend broad grants', () => {
  for (const key of keys) assert.equal(PERMISSION_CATALOG.filter(p => p.key === key).length, 1);
  for (const grant of [...keys, 'suppliers.*', 'suppliers.manage', '*', 'pos.view', 'pos.create', 'sales.view', 'settings.view', 'customers.view','purchases.view']) {
    for (const key of keys) assert.equal(hasPermission(user(grant), key), [key,'suppliers.*','suppliers.manage','*'].includes(grant));
  }
  assert.equal(hasPermission({...user('*'), companyId:'b'}, 'suppliers.view'), false);
});

test('supplier CRUD and purchase lookup routes keep separate guards', () => {
  const routes = read('modules/supplier/supplier.routes.js');
  for (const [verb,url,action,handler] of [['get','/','view','getSuppliers'],['get','/:id','view','getSupplierById'],['post','/','create','createSupplier'],['put','/:id','update','updateSupplier'],['delete','/:id','delete','deleteSupplier']]) {
    const line = routes.split('\n').find(s => s.startsWith(`router.${verb}("${url}",`));
    assert.ok(line?.startsWith(`router.${verb}("${url}", auth, permission("suppliers.${action}"),`));
    assert.ok(line.endsWith(`${handler});`));
  }
  const purchase = read('modules/purchase/purchase.routes.js');
  for (const [url,grant] of [['/options','purchases.view'],['/orders/options','purchases.orders.view'],['/returns/options','purchases.returns.view']]) {
    assert.ok(purchase.includes(`router.get("${url}", auth, permission("${grant}"),`));
  }
  assert.match(read('modules/purchase/purchase-options.service.js'), /where: \{ companyId \}/);
  const controller = read('modules/supplier/supplier.controller.js');
  assert.match(controller,/Opening balance cannot change after ledger activity/);
  assert.match(controller,/This supplier has ledger activity/);
});
