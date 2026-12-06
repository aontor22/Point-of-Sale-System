const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const read = p => fs.readFileSync(path.join(__dirname, '../../src', p), 'utf8');
const keys = ['view','create','update','delete'].map(a => `billers.${a}`);
const user = key => ({ companyId:'a', role:{ companyId:'a', status:true, permissions:[{permission:{key}}] } });

test('existing biller CRUD keys remain independent with backend broad grants', () => {
  for (const key of keys) assert.equal(PERMISSION_CATALOG.filter(p => p.key === key).length, 1);
  for (const grant of [...keys, 'billers.*', 'billers.manage', '*', 'pos.view', 'pos.create', 'sales.view', 'settings.view', 'customers.view','purchases.view']) {
    for (const key of keys) assert.equal(hasPermission(user(grant), key), [key,'billers.*','billers.manage','*'].includes(grant));
  }
  assert.equal(hasPermission({...user('*'), companyId:'b'}, 'billers.view'), false);
});

test('biller CRUD route guards and soft deletion remain intact', () => {
  const routes = read('modules/biller/biller.routes.js');
  for (const [verb,url,action,handler] of [['get','/','view','getBillers'],['get','/:id','view','getBillerById'],['post','/','create','createBiller'],['put','/:id','update','updateBiller'],['delete','/:id','delete','deleteBiller']]) {
    const line = routes.split('\n').find(s => s.startsWith(`router.${verb}("${url}",`));
    assert.ok(line?.startsWith(`router.${verb}("${url}", auth, permission("billers.${action}"),`));
    assert.ok(line.endsWith(`${handler});`));
  }
  const controller=read('modules/biller/biller.controller.js');
  assert.match(controller,/where: \{ id, companyId, deletedAt: null \}/);
  assert.match(controller,/deletedAt: new Date\(\)/);
});
