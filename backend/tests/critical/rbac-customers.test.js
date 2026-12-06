const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const read = p => fs.readFileSync(path.join(__dirname, '../../src', p), 'utf8');
const keys = ['view','create','update','delete'].map(a => `customers.${a}`);
const user = key => ({ companyId:'a', role:{ companyId:'a', status:true, permissions:[{permission:{key}}] } });

test('existing customer CRUD keys remain independent with backend broad grants', () => {
  for (const key of keys) assert.equal(PERMISSION_CATALOG.filter(p => p.key === key).length, 1);
  for (const grant of [...keys, 'customers.*', 'customers.manage', '*', 'pos.view', 'pos.create', 'sales.view', 'settings.view', 'suppliers.view']) {
    for (const key of keys) assert.equal(hasPermission(user(grant), key), [key,'customers.*','customers.manage','*'].includes(grant));
  }
  assert.equal(hasPermission({...user('*'), companyId:'b'}, 'customers.view'), false);
});

test('customer CRUD, scoped options and existing POS lookups keep separate guards', () => {
  const routes = read('modules/customer/customer.routes.js');
  for (const [verb,url,action,handler] of [['get','/','view','getCustomers'],['get','/options','view','getCustomerOptions'],['get','/:id','view','getCustomerById'],['post','/','create','createCustomer'],['put','/:id','update','updateCustomer'],['delete','/:id','delete','deleteCustomer']]) {
    const line = routes.split('\n').find(s => s.startsWith(`router.${verb}("${url}",`));
    assert.ok(line?.startsWith(`router.${verb}("${url}", auth, permission("customers.${action}"),`));
    assert.ok(line.endsWith(`${handler});`));
  }
  assert.ok(routes.indexOf('router.get("/options"') < routes.indexOf('router.get("/:id"'));
  const controller = read('modules/customer/customer.controller.js');
  const options = controller.slice(controller.indexOf('const getCustomerOptions'),controller.indexOf('const getCustomers'));
  assert.match(options,/getCustomFieldPolicy\(req.user.companyId, "customer"\)/);
  assert.match(options,/data: \{ enableCustomFields: policy.enabled, customerCustomField: policy.label \}/);
  assert.match(read('modules/pos/pos.routes.js'), /router.get\("\/options", auth, permission\("pos.view"\)/);
  assert.match(controller,/Opening balance cannot change after ledger activity/);
  assert.match(controller,/This customer has ledger activity/);
});
