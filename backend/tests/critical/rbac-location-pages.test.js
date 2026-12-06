const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const read = p => fs.readFileSync(path.join(__dirname, '../../src', p), 'utf8');
const modules = ['warehouses', 'stores'];
const keys = modules.flatMap(m => ['view', 'create', 'update', 'delete'].map(a => `${m}.${a}`));
const user = grants => ({ companyId: 'a', role: { companyId: 'a', status: true, permissions: grants.map(key => ({ permission: { key } })) } });

test('all eight existing location CRUD keys are distinct and independent, with existing broad grant semantics', () => {
  for (const key of keys) assert.equal(PERMISSION_CATALOG.filter(p => p.key === key).length, 1);
  for (const grant of [...keys, 'warehouses.*', 'stores.*', 'warehouses.manage', 'stores.manage', '*', 'stock.view', 'products.create', 'pos.view']) {
    for (const key of keys) {
      const moduleName = key.split('.')[0];
      assert.equal(hasPermission(user([grant]), key), [key, '*', `${moduleName}.*`, `${moduleName}.manage`].includes(grant), `${grant} -> ${key}`);
    }
  }
  assert.equal(hasPermission({ ...user(['*']), role: { ...user(['*']).role, status: false } }, 'stores.view'), false);
  assert.equal(hasPermission({ ...user(['*']), companyId: 'b' }, 'warehouses.view'), false);
});

test('warehouse and store routes retain exact CRUD guards and operational options remain separate', () => {
  for (const [mod, file, singular] of [['warehouses', 'warehouse', 'Warehouse'], ['stores', 'store', 'Store']]) {
    const routes = read(`modules/${file}/${file}.routes.js`);
    for (const [verb, url, action, handler] of [['get', '/', 'view', `get${singular}s`], ['get', '/:id', 'view', `get${singular}ById`], ['post', '/', 'create', `create${singular}`], ['put', '/:id', 'update', `update${singular}`], ['delete', '/:id', 'delete', `delete${singular}`]]) {
      const line = routes.split('\n').find(s => s.startsWith(`router.${verb}("${url}",`));
      assert.ok(line?.startsWith(`router.${verb}("${url}", auth, permission("${mod}.${action}"),`));
      assert.ok(line.endsWith(`${handler});`));
    }
  }
  for (const [mod, endpoint, key] of [['pos','/options','pos.view'], ['purchase','/options','purchases.view'], ['product','/options/create','products.create'], ['stock','/counts/options','stock.count.view'], ['stock','/transfers/options','stock.transfers.view']]) {
    const line = read(`modules/${mod}/${mod}.routes.js`).split('\n').find(s => s.startsWith(`router.get("${endpoint}",`));
    assert.ok(line?.includes(`auth, permission("${key}")`));
    assert.doesNotMatch(line, /permission\("(?:stores|warehouses)\./);
  }
});
