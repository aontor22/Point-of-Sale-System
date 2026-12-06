"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

const schemaSource = read("backend/prisma/schema.prisma");
const migrationSource = read(
  "backend/prisma/migrations/20260729100000_add_physical_stock_counts/migration.sql"
);
const routeSource = read("backend/src/modules/stock/stock.routes.js");
const controllerSource = read(
  "backend/src/modules/stock/stockCount.controller.js"
);
const serviceSource = read("backend/src/modules/stock/stockCount.service.js");
const frontendServiceSource = read("frontend/src/services/stockCountService.js");
const frontendPageSource = read("frontend/src/pages/stock/PhysicalStockCount.jsx");
const appSource = read("frontend/src/App.jsx");
const sidebarSource = read("frontend/src/data/SidebarData.js");
const permissionSource = read("frontend/src/utils/permissions.js");
const backupSource = read("backend/src/modules/backup/backup.controller.js");

const loadService = (prisma) =>
  loadWithPrismaMock("src/modules/stock/stockCount.service.js", prisma);

test("Prisma schema and migration define company-scoped batch-level stock counts", () => {
  assert.match(schemaSource, /enum StockCountStatus[\s\S]*DRAFT[\s\S]*POSTED[\s\S]*CANCELLED/);
  assert.match(schemaSource, /model StockCount \{/);
  assert.match(schemaSource, /model StockCountItem \{/);
  assert.match(schemaSource, /model StockCountEvent \{/);
  assert.match(schemaSource, /@@unique\(\[companyId, countNo\]\)/);
  assert.match(schemaSource, /@@unique\(\[companyId, createRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[companyId, postRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[stockCountId, lineKey\]\)/);
  assert.match(schemaSource, /snapshotBatchUpdatedAt DateTime\?/);
  assert.match(
    migrationSource,
    /StockCount_exactly_one_location_check[\s\S]*warehouseId[\s\S]*storeId/
  );
  assert.match(migrationSource, /StockCount_one_open_warehouse_key/);
  assert.match(migrationSource, /StockCount_one_open_store_key/);
  assert.match(migrationSource, /stock\.count\.view/);
  assert.match(migrationSource, /stock\.count\.manage/);
  assert.match(migrationSource, /stock\.count\.approve/);
  assert.match(migrationSource, /stock\.count\.post/);
});

test("routes enforce separate view, record, submit, review, cancel, export and post permissions", () => {
  for (const route of [
    'router.get("/counts/options", auth, permission("stock.count.view"), getStockCountOptions);',
    'router.post("/counts", auth, permission("stock.count.create"), createStockCount);',
    'router.post("/counts/:id/start", auth, permission("stock.count.record"), startStockCount);',
    'router.post("/counts/:id/submit", auth, permission("stock.count.submit"), submitStockCount);',
    'router.post("/counts/:id/approve", auth, permission("stock.count.approve"), approveStockCount);',
    'router.post("/counts/:id/reopen", auth, permission("stock.count.reopen"), reopenStockCount);',
    'router.post("/counts/:id/post", auth, permission("stock.count.post"), postStockCount);',
    'router.post("/counts/:id/cancel", auth, permission("stock.count.cancel"), cancelStockCount);',
    'router.get("/counts/:id/export", auth, permission("stock.count.view"), permission("stock.count.export"), exportStockCount);',
  ]) assert.ok(routeSource.includes(route), route);
  assert.match(controllerSource, /Idempotency-Key/);
  assert.match(
    controllerSource,
    /createStockCount[\s\S]*req\.body\?\.requestId[\s\S]*Idempotency-Key/
  );
  assert.match(controllerSource, /format must be xlsx or csv/i);
  assert.match(
    serviceSource,
    /getStockCountOptions[\s\S]*prisma\.product\.findMany/
  );
});

test("service freezes inventory and posts through conflict-safe serializable logic", () => {
  assert.match(serviceSource, /isolationLevel:\s*"Serializable"/);
  assert.match(serviceSource, /error\?\.code !== "P2034"/);
  assert.match(serviceSource, /MAX_SNAPSHOT_ITEMS = 5000/);
  assert.match(serviceSource, /MAX_EXPORT_ITEMS = 10000/);
  assert.match(serviceSource, /snapshotBatchUpdatedAt:\s*batch\.updatedAt/);
  assert.match(serviceSource, /quantity:\s*system,[\s\S]*updatedAt:\s*item\.snapshotBatchUpdatedAt/);
  assert.match(serviceSource, /Stock changed after the count snapshot/);
  assert.match(serviceSource, /variance > 0 \? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT"/);
  assert.match(serviceSource, /tx\.stockAdjustment\.createMany/);
  assert.match(serviceSource, /tx\.stockMovement\.createMany/);
  assert.match(serviceSource, /tx\.auditLog\.create/);
  assert.match(
    serviceSource,
    /where:\s*\{ id: productId, companyId, status: true \}/
  );
});

test("frontend exposes the complete lifecycle without allowing manual inventory posting", () => {
  assert.match(appSource, /PhysicalStockCount/);
  assert.match(appSource, /\/stock\/physical-count/);
  assert.match(sidebarSource, /Physical Stock Count/);
  assert.match(permissionSource, /"\/stock\/physical-count": "stock\.count\.view"/);
  assert.match(frontendServiceSource, /\/stock\/counts\/\$\{id\}\/post/);
  assert.match(frontendServiceSource, /Idempotency-Key/);
  assert.match(frontendServiceSource, /\/stock\/counts\/\$\{id\}\/cancel/);
  assert.match(frontendPageSource, /Post Reconciliation/);
  assert.match(frontendPageSource, /Return for Correction/);
  assert.match(frontendPageSource, /Cancel Count/);
  assert.match(frontendPageSource, /Add Unexpected \/ Untracked Stock/);
  assert.doesNotMatch(frontendPageSource, /window\.prompt/);
  assert.match(frontendPageSource, /Cancellation Note \*/);
  assert.doesNotMatch(frontendPageSource, /getStockAdjustmentOptions/);
  assert.match(frontendPageSource, /Scan Barcode \/ SKU \/ Batch/);
});

test("company backups include count sessions, items and lifecycle events", () => {
  assert.match(backupSource, /stockCounts:/);
  assert.match(backupSource, /stockCountItems:/);
  assert.match(backupSource, /stockCountEvents:/);
  assert.match(backupSource, /prisma\.stockCount\.findMany/);
  assert.match(backupSource, /items:\s*\{ orderBy:/);
  assert.match(backupSource, /events:\s*\{ orderBy:/);
});


test("stock-count options are company scoped and avoid loading the full batch catalogue", async () => {
  const calls = [];
  const prisma = {
    warehouse: {
      findMany: async (query) => {
        calls.push(["warehouse", query]);
        return [{ id: "warehouse-a", name: "Main Warehouse" }];
      },
    },
    store: {
      findMany: async (query) => {
        calls.push(["store", query]);
        return [{ id: "store-a", name: "Main Store" }];
      },
    },
    product: {
      findMany: async (query) => {
        calls.push(["product", query]);
        return [{ id: "product-a", name: "Product A", sku: "SKU-A", itemCode: null }];
      },
    },
    productBatch: {
      findMany: async () => {
        throw new Error("Options must not load the entire batch catalogue");
      },
    },
  };
  const service = loadService(prisma);
  const result = await service.getStockCountOptions({ companyId: "company-a" });

  assert.equal(result.warehouses.length, 1);
  assert.equal(result.stores.length, 1);
  assert.equal(result.products.length, 1);
  assert.deepEqual(
    calls.map(([name, query]) => [name, query.where]),
    [
      ["warehouse", { companyId: "company-a", status: true }],
      ["store", { companyId: "company-a", status: true }],
      ["product", { companyId: "company-a", status: true }],
    ]
  );
});

test("creating a count snapshots active batches atomically and idempotently", async () => {
  const calls = {
    transactionOptions: null,
    itemRows: [],
    events: [],
  };
  const snapshotTime = new Date("2026-07-29T08:00:00.000Z");
  const tx = {
    stockCount: {
      findFirst: async (query) => {
        if (query.where?.createRequestId) return null;
        if (query.where?.status?.in) return null;
        return null;
      },
      create: async ({ data }) => ({
        id: "count-a",
        ...data,
        warehouse: { id: "warehouse-a", name: "Main Warehouse", status: true },
        store: null,
        createdBy: null,
        startedBy: null,
        submittedBy: null,
        approvedBy: null,
        postedBy: null,
      }),
    },
    warehouse: {
      findFirst: async () => ({ id: "warehouse-a", name: "Main Warehouse" }),
    },
    productBatch: {
      count: async () => 1,
      findMany: async () => [
        {
          id: "batch-a",
          productId: "product-a",
          batchNo: "BATCH-A",
          quantity: 7,
          costPrice: 5,
          updatedAt: snapshotTime,
        },
      ],
    },
    stockCountItem: {
      createMany: async ({ data }) => {
        calls.itemRows.push(...data);
        return { count: data.length };
      },
    },
    stockCountEvent: {
      create: async ({ data }) => {
        calls.events.push(data);
        return data;
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work, options) => {
      calls.transactionOptions = options;
      return work(tx);
    },
  };

  const service = loadService(prisma);
  const result = await service.createStockCount({
    companyId: "company-a",
    userId: "user-a",
    payload: {
      warehouseId: "warehouse-a",
      requestId: "CREATE:count-a",
      notes: "Annual count",
    },
  });

  assert.equal(result.duplicate, false);
  assert.equal(result.stockCount.locationType, "WAREHOUSE");
  assert.equal(calls.transactionOptions.isolationLevel, "Serializable");
  assert.equal(calls.itemRows.length, 1);
  assert.equal(calls.itemRows[0].lineKey, "BATCH:batch-a");
  assert.equal(calls.itemRows[0].systemQuantity, 7);
  assert.equal(calls.itemRows[0].countedQuantity, null);
  assert.equal(calls.itemRows[0].snapshotBatchUpdatedAt, snapshotTime);
  assert.equal(calls.events[0].action, "CREATE");
});

test("posting a shortage updates batch, aggregate stock and audit history in one transaction", async () => {
  const updatedAt = new Date("2026-07-29T09:00:00.000Z");
  const calls = {
    transactionOptions: null,
    batchUpdates: [],
    productUpdates: [],
    adjustmentRows: [],
    movementRows: [],
    events: [],
    audits: [],
  };
  const approvedSession = {
    id: "count-a",
    companyId: "company-a",
    warehouseId: "warehouse-a",
    storeId: null,
    countNo: "SC-20260729-TEST0001",
    status: "APPROVED",
    postRequestId: null,
    postRequestHash: null,
    items: [
      {
        id: "item-a",
        companyId: "company-a",
        productId: "product-a",
        productBatchId: "batch-a",
        batchNo: "BATCH-A",
        systemQuantity: 5,
        countedQuantity: 3,
        varianceQuantity: -2,
        unitCost: 10,
        reason: "Damaged stock",
        snapshotBatchUpdatedAt: updatedAt,
        product: {
          id: "product-a",
          name: "Product A",
          sku: "SKU-A",
          price: 15,
          status: true,
        },
      },
    ],
  };
  const tx = {
    stockCount: {
      findFirst: async () => approvedSession,
      update: async ({ data }) => ({ ...approvedSession, ...data }),
    },
    productBatch: {
      findMany: async () => [
        {
          id: "batch-a",
          productId: "product-a",
          batchNo: "BATCH-A",
          quantity: 5,
          updatedAt,
        },
      ],
      updateMany: async (query) => {
        calls.batchUpdates.push(query);
        return { count: 1 };
      },
      findFirst: async () => null,
      create: async () => {
        throw new Error("A shortage must not create a batch");
      },
    },
    product: {
      update: async (query) => {
        calls.productUpdates.push(query);
        return {};
      },
      updateMany: async (query) => {
        calls.productUpdates.push(query);
        return { count: 1 };
      },
    },
    stockAdjustment: {
      createMany: async ({ data }) => {
        calls.adjustmentRows.push(...data);
        return { count: data.length };
      },
    },
    stockMovement: {
      createMany: async ({ data }) => {
        calls.movementRows.push(...data);
        return { count: data.length };
      },
    },
    stockCountEvent: {
      create: async ({ data }) => {
        calls.events.push(data);
        return data;
      },
    },
    stockCountItem: { update: async () => ({}) },
    auditLog: {
      create: async ({ data }) => {
        calls.audits.push(data);
        return data;
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work, options) => {
      calls.transactionOptions = options;
      return work(tx);
    },
  };

  const service = loadService(prisma);
  const result = await service.postStockCount({
    companyId: "company-a",
    userId: "user-a",
    id: "count-a",
    payload: { requestId: "POST:count-a" },
  });

  assert.equal(result.duplicate, false);
  assert.equal(result.stockCount.status, "POSTED");
  assert.equal(calls.transactionOptions.isolationLevel, "Serializable");
  assert.equal(calls.batchUpdates.length, 1);
  assert.equal(calls.batchUpdates[0].data.quantity, 3);
  assert.equal(calls.productUpdates.length, 1);
  assert.equal(calls.productUpdates[0].data.quantity.decrement, 2);
  assert.equal(calls.adjustmentRows[0].type, "DECREASE");
  assert.equal(calls.adjustmentRows[0].quantity, 2);
  assert.equal(calls.movementRows[0].type, "ADJUSTMENT_OUT");
  assert.equal(calls.movementRows[0].quantity, 2);
  assert.equal(calls.events.at(-1).action, "POST");
  assert.equal(calls.audits[0].entityType, "StockCount");
});

test("cancelling a draft count records lifecycle history without touching inventory", async () => {
  const calls = {
    events: [],
    stockWrites: 0,
  };
  const draftSession = {
    id: "count-cancel",
    companyId: "company-a",
    warehouseId: "warehouse-a",
    storeId: null,
    countNo: "SC-CANCEL",
    status: "DRAFT",
  };
  const tx = {
    stockCount: {
      findFirst: async () => draftSession,
      update: async ({ data }) => ({ ...draftSession, ...data }),
    },
    stockCountEvent: {
      create: async ({ data }) => {
        calls.events.push(data);
        return data;
      },
    },
    productBatch: {
      updateMany: async () => {
        calls.stockWrites += 1;
        return { count: 1 };
      },
    },
    product: {
      updateMany: async () => {
        calls.stockWrites += 1;
        return { count: 1 };
      },
    },
    stockAdjustment: {
      createMany: async () => {
        calls.stockWrites += 1;
        return { count: 0 };
      },
    },
    stockMovement: {
      createMany: async () => {
        calls.stockWrites += 1;
        return { count: 0 };
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work) => work(tx),
  };

  const service = loadService(prisma);
  const result = await service.cancelStockCount({
    companyId: "company-a",
    userId: "user-a",
    id: "count-cancel",
    payload: { note: "Duplicate count session" },
  });

  assert.equal(result.duplicate, false);
  assert.equal(result.stockCount.status, "CANCELLED");
  assert.equal(calls.stockWrites, 0);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].action, "CANCEL");
  assert.equal(calls.events[0].fromStatus, "DRAFT");
  assert.equal(calls.events[0].toStatus, "CANCELLED");
  assert.equal(calls.events[0].note, "Duplicate count session");
});

test("posting rejects a batch changed after snapshot before any inventory write", async () => {
  const snapshotAt = new Date("2026-07-29T09:00:00.000Z");
  const changedAt = new Date("2026-07-29T09:05:00.000Z");
  let writes = 0;
  const session = {
    id: "count-conflict",
    companyId: "company-a",
    warehouseId: "warehouse-a",
    storeId: null,
    countNo: "SC-CONFLICT",
    status: "APPROVED",
    postRequestId: null,
    postRequestHash: null,
    items: [
      {
        id: "item-a",
        productId: "product-a",
        productBatchId: "batch-a",
        batchNo: "BATCH-A",
        systemQuantity: 5,
        countedQuantity: 4,
        varianceQuantity: -1,
        unitCost: 10,
        reason: "Missing unit",
        snapshotBatchUpdatedAt: snapshotAt,
        product: {
          id: "product-a",
          name: "Product A",
          sku: "SKU-A",
          price: 15,
          status: true,
        },
      },
    ],
  };
  const tx = {
    stockCount: {
      findFirst: async () => session,
      update: async () => {
        writes += 1;
        return session;
      },
    },
    productBatch: {
      findMany: async () => [
        {
          id: "batch-a",
          productId: "product-a",
          batchNo: "BATCH-A",
          quantity: 5,
          updatedAt: changedAt,
        },
      ],
      updateMany: async () => {
        writes += 1;
        return { count: 1 };
      },
    },
    product: {
      updateMany: async () => {
        writes += 1;
        return { count: 1 };
      },
    },
    stockAdjustment: {
      createMany: async () => {
        writes += 1;
        return { count: 1 };
      },
    },
    stockMovement: {
      createMany: async () => {
        writes += 1;
        return { count: 1 };
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work) => work(tx),
  };

  const service = loadService(prisma);
  await assert.rejects(
    service.postStockCount({
      companyId: "company-a",
      userId: "user-a",
      id: "count-conflict",
      payload: { requestId: "POST:conflict" },
    }),
    /changed after the count snapshot/
  );
  assert.equal(writes, 0);
});

test("posting unexpected excess creates one batch and matching inbound audit rows", async () => {
  const calls = {
    batchCreates: [],
    itemUpdates: [],
    productUpdates: [],
    adjustments: [],
    movements: [],
    events: [],
    audits: [],
  };
  const session = {
    id: "count-excess",
    companyId: "company-a",
    warehouseId: "warehouse-a",
    storeId: null,
    countNo: "SC-EXCESS",
    status: "APPROVED",
    postRequestId: null,
    postRequestHash: null,
    items: [
      {
        id: "item-new",
        productId: "product-a",
        productBatchId: null,
        batchNo: "FOUND-001",
        systemQuantity: 0,
        countedQuantity: 4,
        varianceQuantity: 4,
        unitCost: 12.5,
        reason: "Unrecorded opening stock",
        snapshotBatchUpdatedAt: null,
        product: {
          id: "product-a",
          name: "Product A",
          sku: "SKU-A",
          price: 20,
          status: true,
        },
      },
    ],
  };
  const createdAt = new Date("2026-07-29T10:00:00.000Z");
  const tx = {
    stockCount: {
      findFirst: async () => session,
      update: async ({ data }) => ({ ...session, ...data }),
    },
    productBatch: {
      findMany: async () => [],
      findFirst: async () => null,
      create: async ({ data }) => {
        calls.batchCreates.push(data);
        return { id: "batch-new", ...data, updatedAt: createdAt };
      },
    },
    stockCountItem: {
      update: async (query) => {
        calls.itemUpdates.push(query);
        return {};
      },
    },
    product: {
      updateMany: async (query) => {
        calls.productUpdates.push(query);
        return { count: 1 };
      },
    },
    stockAdjustment: {
      createMany: async ({ data }) => {
        calls.adjustments.push(...data);
        return { count: data.length };
      },
    },
    stockMovement: {
      createMany: async ({ data }) => {
        calls.movements.push(...data);
        return { count: data.length };
      },
    },
    stockCountEvent: {
      create: async ({ data }) => {
        calls.events.push(data);
        return data;
      },
    },
    auditLog: {
      create: async ({ data }) => {
        calls.audits.push(data);
        return data;
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work) => work(tx),
  };

  const service = loadService(prisma);
  const result = await service.postStockCount({
    companyId: "company-a",
    userId: "user-a",
    id: "count-excess",
    payload: { requestId: "POST:excess" },
  });

  assert.equal(result.stockCount.status, "POSTED");
  assert.equal(calls.batchCreates.length, 1);
  assert.equal(calls.batchCreates[0].batchNo, "FOUND-001");
  assert.equal(calls.batchCreates[0].quantity, 4);
  assert.equal(calls.itemUpdates[0].data.productBatchId, "batch-new");
  assert.equal(calls.productUpdates[0].where.companyId, "company-a");
  assert.equal(calls.productUpdates[0].where.status, true);
  assert.equal(calls.productUpdates[0].data.quantity.increment, 4);
  assert.equal(calls.adjustments[0].type, "INCREASE");
  assert.equal(calls.adjustments[0].productBatchId, "batch-new");
  assert.equal(calls.movements[0].type, "ADJUSTMENT_IN");
  assert.equal(calls.movements[0].quantity, 4);
  assert.equal(calls.events.at(-1).action, "POST");
  assert.equal(calls.audits.length, 1);
});
