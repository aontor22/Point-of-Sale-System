"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { permission, hasPermission } = require('../../src/middleware/permission.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const { createResponse, createNext } = require('../helpers/httpMocks');
const { loadWithPrismaMock } = require('../helpers/loadWithPrismaMock');
const read = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
const actor = (...keys) => ({ id: 'u', companyId: 'a', roleType: 'MANAGER', role: { companyId: 'a', status: true, permissions: keys.map(key => ({ permission: { key } })) } });
const NEW = ['view', 'create', 'update', 'delete'].map(x => 'stock.adjustments.' + x);

test('stock adjustment permissions are independent of each other and of every other stock right', () => {
  const others = ['stock.view', 'stock.adjust', 'stock.delete', 'stock.transfer', 'stock.update', 'stock.count.post', 'stock.batches.create', 'stock.batches.delete', 'stock.manage.update', 'products.update', 'products.create', 'reports.export', 'pos.create'];
  for (const grant of NEW) for (const required of NEW) assert.equal(hasPermission(actor(grant), required), grant === required, `${grant} -> ${required}`);
  for (const grant of others) for (const required of NEW) assert.equal(hasPermission(actor(grant), required), false, `${grant} -> ${required}`);
  for (const grant of ['*', 'stock.*', 'stock.manage']) for (const required of NEW) assert.equal(hasPermission(actor(grant), required), true, `${grant} -> ${required}`);
  for (const required of NEW) assert.equal(hasPermission({ roleType: 'SUPER_ADMIN' }, required), true);
  for (const role of [{ status: false, companyId: 'a' }, { status: true, companyId: 'b' }]) assert.equal(hasPermission({ ...actor(NEW[0]), role: { ...actor(NEW[0]).role, ...role } }, NEW[0]), false);
  assert.equal(hasPermission(null, NEW[0]), false);
});

test('the middleware rejects mismatched stock rights with the standard 403 body', () => {
  for (const [grant, required] of [['stock.adjust', 'stock.adjustments.create'], ['stock.adjustments.view', 'stock.adjustments.create'], ['stock.adjustments.create', 'stock.adjustments.update'], ['stock.adjustments.update', 'stock.adjustments.delete'], ['stock.delete', 'stock.adjustments.delete']]) {
    let ran = false, status;
    permission(required)({ user: actor(grant) }, { status(n) { status = n; return this; }, json(body) { assert.equal(body.success, false); assert.equal(body.requiredPermission, required); } }, () => { ran = true; });
    assert.equal(ran, false); assert.equal(status, 403);
  }
  let ran = false; permission('stock.adjustments.delete')({ user: actor('stock.adjustments.delete') }, {}, () => { ran = true; }); assert.equal(ran, true);
});

test('all five adjustment routes use the new guards; transfers, valuation, counts and batches keep their guards', () => {
  const routes = read('src/modules/stock/stock.routes.js');
  for (const [method, url, key] of [['get', '/adjustments/options', 'view'], ['get', '/adjustments', 'view'], ['post', '/adjustments', 'create'], ['put', '/adjustments/:id', 'update'], ['delete', '/adjustments/:id', 'delete']]) {
    assert.ok(routes.includes(`router.${method}("${url}", auth, permission("stock.adjustments.${key}"),`), `${method} ${url}`);
  }
  assert.doesNotMatch(routes, /"\/adjustments[^"]*",\s*auth,\s*permission\("stock\.(view|adjust|delete)"\)/);
  for (const line of ['router.get("/transfers", auth, permission("stock.transfers.view")', 'router.post("/transfers", auth, permission("stock.transfers.create")', 'router.put("/transfers/:id", auth, permission("stock.transfer")', 'router.delete("/transfers/:id", auth, permission("stock.delete")',
    'router.get("/valuation", auth, permission("stock.valuation.view")', 'router.put("/valuation/:id", auth, permission("stock.valuation.revalue")', 'router.post("/valuation/:id/revalue", auth, permission("stock.valuation.revalue")',
    'router.post("/counts/:id/post", auth, permission("stock.count.post")', 'router.post("/batches", auth, permission("stock.batches.create")', 'router.put("/manage/:id", auth, permission("products.update"), permission("stock.manage.update")']) assert.ok(routes.includes(line), line);
});

const makePrisma = calls => {
  const rows = name => async query => { calls[name] = (calls[name] || 0) + 1; calls[name + 'Where'] = query.where; return []; };
  return { product: { findMany: rows('product') }, productBatch: { findMany: rows('batch') }, warehouse: { findMany: rows('warehouse') }, store: { findMany: rows('store') } };
};
const options = async user => {
  const calls = {};
  const { getStockAdjustmentOptions } = loadWithPrismaMock('src/modules/stock/stock.controller.js', makePrisma(calls));
  const res = createResponse(), next = createNext();
  await getStockAdjustmentOptions({ user }, res, next);
  assert.equal(next.calls.length, 0); assert.equal(res.statusCode, 200);
  return { calls, data: res.body?.data ?? res.jsonBody?.data ?? res.payload?.data };
};
test('view-only users receive filter locations but no product or batch choices; writers receive all company-scoped choices', async () => {
  const viewer = await options(actor('stock.adjustments.view'));
  assert.equal(viewer.calls.product, undefined); assert.equal(viewer.calls.batch, undefined);
  assert.deepEqual(viewer.calls.warehouseWhere, { companyId: 'a', status: true }); assert.deepEqual(viewer.calls.storeWhere, { companyId: 'a', status: true });
  assert.deepEqual(viewer.data.products, []); assert.deepEqual(viewer.data.batches, []);
  for (const keys of [['stock.adjustments.create'], ['stock.adjustments.update'], ['stock.*']]) {
    const writer = await options(actor(...keys));
    assert.equal(writer.calls.product, 1); assert.equal(writer.calls.batch, 1);
    assert.deepEqual(writer.calls.productWhere, { companyId: 'a', status: true }); assert.deepEqual(writer.calls.batchWhere, { companyId: 'a', status: true });
  }
  const delOnly = await options(actor('stock.adjustments.delete'));
  assert.equal(delOnly.calls.product, undefined);
});

test('catalog, migration, seed, role SQL and docs add exactly the four adjustment permissions', () => {
  assert.equal(PERMISSION_CATALOG.length, 351); assert.equal(new Set(PERMISSION_CATALOG.map(x => x.key)).size, 351);
  const snapshot = require('../../src/modules/role/permission-catalog.stock-adjustments.v1.json');
  assert.deepEqual(snapshot.map(x => x.key), NEW);
  const sql = read('prisma/migrations/20261204170000_granular_stock_adjustment_permissions/migration.sql');
  assert.match(sql, /\('stock\.adjustments\.view', g\.keys && ARRAY\['stock\.view','stock\.\*','stock\.manage','\*'\]\)/);
  for (const k of ['create', 'update']) assert.match(sql, new RegExp(`\\('stock\\.adjustments\\.${k}', g\\.keys && ARRAY\\['stock\\.adjust','stock\\.\\*','stock\\.manage','\\*'\\]\\)`));
  assert.match(sql, /\('stock\.adjustments\.delete', g\.keys && ARRAY\['stock\.delete','stock\.\*','stock\.manage','\*'\]\)/);
  assert.match(sql, /ON CONFLICT \("key"\) DO NOTHING/); assert.match(sql, /ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);
  assert.match(sql, /UPDATE "User" SET "authVersion" = "authVersion" \+ 1/); assert.doesNotMatch(sql, /DELETE FROM|DROP TABLE|ALTER TABLE|UPDATE "Permission"/);
  const seed = read('prisma/seed.js'); for (const k of NEW) assert.ok(seed.includes(`"${k}"]`), k);
  const roles = read('src/scripts/role_permission_seed.sql'); for (const k of NEW) assert.ok(roles.includes(`'${k}'`), k);
  const docs = read('src/docs/api.docs.js');
  for (const [p, m, k] of [['/stock/adjustments/options', 'get', 'view'], ['/stock/adjustments', 'get', 'view'], ['/stock/adjustments', 'post', 'create'], ['/stock/adjustments/{id}', 'put', 'update'], ['/stock/adjustments/{id}', 'delete', 'delete']]) {
    const i = docs.indexOf(`    "${p}": {`), j = docs.indexOf('\n    "/', i + 10), blk = docs.slice(i, j);
    const o = blk.indexOf(`      "${m}": {`), e = blk.indexOf('\n      "', o + 12), seg = blk.slice(o, e < 0 ? undefined : e);
    assert.match(seg, new RegExp(`"description": "Requires stock\\.adjustments\\.${k}\\.`), `${m} ${p} description`);
    assert.ok(seg.includes(`Forbidden - requires stock.adjustments.${k}`), `${m} ${p} 403`);
    assert.doesNotMatch(seg, /Requires stock\.(view|adjust|delete)\b/, `${m} ${p} stale wording`);
  }
});

const transferOptions = async user => {
  const calls = {};
  const { getStockTransferOptions } = loadWithPrismaMock('src/modules/stock/stock.controller.js', makePrisma(calls));
  const res = createResponse(), next = createNext();
  await getStockTransferOptions({ user }, res, next);
  assert.equal(next.calls.length, 0); assert.equal(res.statusCode, 200);
  return { calls, data: res.body?.data ?? res.jsonBody?.data ?? res.payload?.data };
};
test('stock transfer options are a dedicated company-scoped lookup that never depends on adjustment rights', async () => {
  for (const user of [actor('stock.view', 'stock.transfer'), actor('stock.transfer'), actor('stock.view', 'stock.transfer', 'stock.adjustments.view')]) {
    const { calls, data } = await transferOptions(user);
    assert.equal(calls.product, 1); assert.equal(calls.batch, 1); assert.equal(calls.warehouse, 1); assert.equal(calls.store, 1);
    for (const key of ['product', 'batch', 'warehouse', 'store']) assert.deepEqual(calls[key + 'Where'], { companyId: 'a', status: true }, key);
    assert.deepEqual(Object.keys(data).sort(), ['batches', 'products', 'stores', 'warehouses']);
  }
  const routes = read('src/modules/stock/stock.routes.js');
  assert.ok(routes.includes('router.get("/transfers/options", auth, permission("stock.transfers.view"), permission("stock.transfers.create"), getStockTransferOptions);'));
  assert.ok(routes.indexOf('"/transfers/options"') < routes.indexOf('router.get("/transfers", auth'));
  const controller = read('src/modules/stock/stock.controller.js');
  const block = controller.slice(controller.indexOf('const getStockTransferOptions'), controller.indexOf('const getStockAdjustments'));
  assert.doesNotMatch(block, /hasPermission|stock\.adjustments/);
});

test('adjustment rights never grant transfer rights, and transfer rights never grant adjustment rights', () => {
  const adjustment = ['stock.adjustments.view', 'stock.adjustments.create', 'stock.adjustments.update', 'stock.adjustments.delete'];
  const transferGuards = ['stock.transfers.view', 'stock.transfers.create'];
  for (const grant of adjustment) for (const required of transferGuards) assert.equal(hasPermission(actor(grant), required), false, `${grant} -> ${required}`);
  for (const grant of ['stock.view', 'stock.transfer', 'stock.delete', ...transferGuards, 'stock.transfers.export']) for (const required of adjustment) assert.equal(hasPermission(actor(grant), required), false, `${grant} -> ${required}`);
  const run = (user, keys) => { const seen = []; let reached = false; const chain = keys.map(k => permission(k));
    const step = i => i === chain.length ? (reached = true) : chain[i]({ user }, { status() { return this; }, json(body) { seen.push(body.requiredPermission); } }, () => step(i + 1));
    step(0); return { reached, seen }; };
  assert.deepEqual(run(actor('stock.transfers.view'), ['stock.transfers.view', 'stock.transfers.create']), { reached: false, seen: ['stock.transfers.create'] });
  assert.deepEqual(run(actor('stock.transfers.create'), ['stock.transfers.view', 'stock.transfers.create']), { reached: false, seen: ['stock.transfers.view'] });
  assert.deepEqual(run(actor(...adjustment), ['stock.transfers.view', 'stock.transfers.create']), { reached: false, seen: ['stock.transfers.view'] });
  assert.equal(run(actor('stock.transfers.view', 'stock.transfers.create'), ['stock.transfers.view', 'stock.transfers.create']).reached, true);
});

test('cross-module dependency: only the adjustment page uses the adjustment lookup and the transfer page uses its own', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = walk(path.join(__dirname, '../../../frontend/src')).filter(f => /\.(js|jsx)$/.test(f));
  const users = (name) => files.filter(f => fs.readFileSync(f, 'utf8').includes(name)).map(f => path.basename(f)).sort();
  assert.deepEqual(users('getStockAdjustmentOptions'), ['stockService.js', 'useStockAdjustment.js']);
  assert.deepEqual(users('getStockTransferOptions'), ['stockService.js', 'useStockTransfer.js']);
  const service = fs.readFileSync(path.join(__dirname, '../../../frontend/src/services/stockService.js'), 'utf8');
  assert.ok(service.includes('api.get("/stock/transfers/options")')); assert.ok(service.includes('api.get("/stock/adjustments/options")'));
  for (const url of ['/stock/transfers/options']) assert.ok(read('src/docs/api.docs.js').includes(`"${url}": {`));
});
