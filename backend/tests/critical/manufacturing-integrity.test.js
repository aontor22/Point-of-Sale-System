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
  "backend/prisma/migrations/20260730220000_add_bom_and_manufacturing/migration.sql"
);
const partialMigrationSource = read(
  "backend/prisma/migrations/20260801090000_add_partial_manufacturing_completions/migration.sql"
);
const routeSource = read("backend/src/modules/manufacturing/manufacturing.routes.js");
const controllerSource = read(
  "backend/src/modules/manufacturing/manufacturing.controller.js"
);
const serviceSource = read(
  "backend/src/modules/manufacturing/manufacturing.service.js"
);
const routesIndexSource = read("backend/src/routes/index.js");
const backupSource = read("backend/src/modules/backup/backup.controller.js");
const seedSource = read("backend/prisma/seed.js");
const roleSeedSource = read("backend/src/scripts/role_permission_seed.sql");
const appSource = read("src/App.jsx");
const sidebarSource = read("src/data/SidebarData.js");
const permissionSource = read("src/utils/permissions.js");
const frontendServiceSource = read("src/services/manufacturingService.js");
const frontendPageSource = read("src/pages/manufacturing/Manufacturing.jsx");

const loadService = (prisma = {}) =>
  loadWithPrismaMock("src/modules/manufacturing/manufacturing.service.js", prisma);

test("Phase 14C schema and migration define auditable BOM and manufacturing entities", () => {
  assert.match(
    schemaSource,
    /enum BomStatus[\s\S]*DRAFT[\s\S]*ACTIVE[\s\S]*INACTIVE[\s\S]*ARCHIVED/
  );
  assert.match(
    schemaSource,
    /enum ManufacturingOrderStatus[\s\S]*DRAFT[\s\S]*RELEASED[\s\S]*IN_PROGRESS[\s\S]*COMPLETED[\s\S]*CANCELLED/
  );
  assert.match(
    schemaSource,
    /enum StockMovementType[\s\S]*MANUFACTURING_IN[\s\S]*MANUFACTURING_OUT/
  );
  for (const model of [
    "BillOfMaterial",
    "BillOfMaterialItem",
    "ManufacturingOrder",
    "ManufacturingMaterial",
    "ManufacturingOutput",
    "ManufacturingEvent",
  ]) {
    assert.match(schemaSource, new RegExp(`model ${model} \\{`));
    assert.match(migrationSource, new RegExp(`CREATE TABLE "${model}"`));
  }
  assert.match(schemaSource, /@@unique\(\[companyId, code, version\]\)/);
  assert.match(schemaSource, /@@unique\(\[companyId, createRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[companyId, completeRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[manufacturingOrderId, productBatchId\]\)/);
  assert.match(migrationSource, /ManufacturingOrder_exactly_one_location_check/);
  assert.match(migrationSource, /BillOfMaterial_one_active_product_key/);
  assert.match(migrationSource, /ManufacturingOrder_planned_positive_check/);
  assert.match(migrationSource, /ManufacturingMaterial_consumed_range_check/);
});

test("Phase 14D persists immutable completion runs and exact material snapshots", () => {
  for (const model of [
    "ManufacturingCompletion",
    "ManufacturingCompletionMaterial",
  ]) {
    assert.match(schemaSource, new RegExp(`model ${model} \\{`));
    assert.match(partialMigrationSource, new RegExp(`CREATE TABLE "${model}"`));
  }
  assert.match(schemaSource, /@@unique\(\[companyId, requestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[manufacturingOrderId, sequence\]\)/);
  assert.match(partialMigrationSource, /ManufacturingCompletion_quantity_positive_check/);
  assert.match(partialMigrationSource, /ManufacturingCompletionMaterial_quantity_positive_check/);
  assert.match(partialMigrationSource, /ON DELETE RESTRICT/);
});

test("permissions and routes separate viewing, BOM management, order management and completion", () => {
  for (const permission of [
    "manufacturing.view",
    "manufacturing.bom.manage",
    "manufacturing.order.manage",
    "manufacturing.complete",
  ]) {
    assert.match(migrationSource, new RegExp(permission.replaceAll(".", "\\.")));
    assert.match(seedSource, new RegExp(permission.replaceAll(".", "\\.")));
    assert.match(roleSeedSource, new RegExp(permission.replaceAll(".", "\\.")));
  }
  assert.match(routeSource, /"\/options"[\s\S]*"manufacturing\.view"/);
  assert.match(routeSource, /router\.post\("\/boms"[\s\S]*"manufacturing\.bom\.manage"/);
  assert.match(routeSource, /"\/orders\/:id\/release"[\s\S]*"manufacturing\.order\.manage"/);
  assert.match(routeSource, /"\/orders\/:id\/complete"[\s\S]*"manufacturing\.complete"/);
  assert.match(routesIndexSource, /router\.use\("\/manufacturing"/);
  assert.match(controllerSource, /Idempotency-Key/);
  assert.match(controllerSource, /Export format must be xlsx or csv/);
});

test("component requirements include yield and wastage and round up safely", () => {
  const { componentRequirement } = loadService();
  assert.equal(
    componentRequirement({ quantity: 2, wastagePercent: 0 }, 10, 5),
    4
  );
  assert.equal(
    componentRequirement({ quantity: 3, wastagePercent: 10 }, 10, 4),
    9
  );
  assert.equal(
    componentRequirement({ quantity: 1, wastagePercent: 2.5 }, 3, 2),
    2
  );
});

test("partial completion consumes only the cumulative BOM increment across released batches", () => {
  const { buildPartialMaterialPlan } = loadService();
  const item = {
    componentProductId: "component-a",
    quantity: 2,
    wastagePercent: 0,
    componentProduct: { name: "Component A" },
  };
  const materials = [
    {
      id: "material-a",
      componentProductId: "component-a",
      plannedQuantity: 5,
      consumedQuantity: 4,
    },
    {
      id: "material-b",
      componentProductId: "component-a",
      plannedQuantity: 5,
      consumedQuantity: 0,
    },
  ];
  const result = buildPartialMaterialPlan({
    bomItems: [item],
    materials,
    completedQuantity: 2,
    completionQuantity: 2,
    plannedQuantity: 5,
    yieldQuantity: 1,
  });
  assert.equal(result.targetCompletedQuantity, 4);
  assert.deepEqual(
    result.allocations.map(({ material, quantity }) => [material.id, quantity]),
    [["material-a", 1], ["material-b", 3]]
  );
  assert.throws(
    () => buildPartialMaterialPlan({
      bomItems: [item],
      materials,
      completedQuantity: 4,
      completionQuantity: 2,
      plannedQuantity: 5,
      yieldQuantity: 1,
    }),
    /exceeds the remaining planned output/
  );
});

test("material batch ordering follows FEFO then FIFO without mutating input", () => {
  const { sortFifoBatches } = loadService();
  const input = [
    {
      id: "late-expiry",
      expiryDate: new Date("2026-12-31T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: "no-expiry-old",
      expiryDate: null,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
    },
    {
      id: "early-expiry",
      expiryDate: new Date("2026-08-01T00:00:00.000Z"),
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    },
    {
      id: "no-expiry-new",
      expiryDate: null,
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    },
  ];
  const result = sortFifoBatches(input);
  assert.deepEqual(
    result.map((row) => row.id),
    ["early-expiry", "late-expiry", "no-expiry-old", "no-expiry-new"]
  );
  assert.equal(input[0].id, "late-expiry");
});

test("BOM activation blocks cycles and keeps one active revision per finished product", () => {
  assert.match(serviceSource, /assertNoBomCycle/);
  assert.match(serviceSource, /Activating this BOM would create a manufacturing cycle/);
  assert.match(serviceSource, /finishedProductId:\s*existing\.finishedProductId[\s\S]*status:\s*"ACTIVE"/);
  assert.match(serviceSource, /data:\s*\{ status:\s*"INACTIVE" \}/);
  assert.match(serviceSource, /Only draft BOM revisions can be edited/);
  assert.match(serviceSource, /A BOM used by a manufacturing order cannot be deleted/);
});

test("release plans exact company-scoped location batches without changing stock", () => {
  assert.match(serviceSource, /const releaseOrder/);
  assert.match(serviceSource, /status:\s*"ACTIVE"[\s\S]*quantity:\s*\{ gt:\s*0 \}[\s\S]*\.\.\.locationWhere\(existing\)/);
  assert.match(serviceSource, /const batches = sortFifoBatches\(rawBatches\)/);
  assert.match(serviceSource, /snapshotBatchQuantity:\s*Number\(batch\.quantity\)/);
  assert.match(serviceSource, /snapshotBatchUpdatedAt:\s*batch\.updatedAt/);
  assert.match(serviceSource, /tx\.manufacturingMaterial\.createMany/);
  const releaseBlock = serviceSource.slice(
    serviceSource.indexOf("const releaseOrder"),
    serviceSource.indexOf("const makeAccountLine")
  );
  assert.doesNotMatch(releaseBlock, /productBatch\.update/);
  assert.doesNotMatch(releaseBlock, /stockMovement\.create/);
});

test("completion is serializable, idempotent and posts component/output inventory atomically", () => {
  assert.match(serviceSource, /isolationLevel:\s*"Serializable"/);
  assert.match(serviceSource, /error\?\.code !== "P2034"/);
  assert.match(serviceSource, /completeRequestId:\s*requestId/);
  assert.match(serviceSource, /tx\.manufacturingCompletion\.findFirst/);
  assert.match(serviceSource, /buildPartialMaterialPlan/);
  assert.match(serviceSource, /"IN_PROGRESS"/);
  assert.match(serviceSource, /assertNoOpenStockCount/);
  assert.match(serviceSource, /quantity:\s*\{ decrement:\s*quantity \}/);
  assert.match(serviceSource, /type:\s*"MANUFACTURING_OUT"/);
  assert.match(serviceSource, /quantity:\s*\{ increment:\s*outputQuantity \}/);
  assert.match(serviceSource, /type:\s*"MANUFACTURING_IN"/);
  assert.match(serviceSource, /tx\.manufacturingOutput\.create/);
  assert.match(serviceSource, /tx\.manufacturingOutput\.update/);
  assert.match(serviceSource, /tx\.manufacturingCompletionMaterial\.createMany/);
  assert.match(serviceSource, /accounting\.postSourceEntryTx/);
  assert.match(serviceSource, /sourceType:\s*"MANUFACTURING"/);
  assert.match(serviceSource, /sourceId:\s*completionId/);
  assert.match(serviceSource, /"ORDER_PARTIAL_COMPLETE"/);
});

test("completion validates exact company, product, location and available stock", () => {
  assert.match(
    serviceSource,
    /id:\s*material\.productBatchId,[\s\S]*companyId,[\s\S]*productId:\s*material\.componentProductId,[\s\S]*\.\.\.locationWhere\(order\)/
  );
  assert.match(serviceSource, /Number\(batch\.quantity \|\| 0\) < quantity/);
  assert.match(serviceSource, /quantity:\s*\{ gte:\s*quantity \}/);
  assert.match(serviceSource, /Component product aggregate stock is lower than its batch stock/);
  assert.match(serviceSource, /Active warehouse not found/);
  assert.match(serviceSource, /Active store not found/);
});

test("frontend exposes BOM and order lifecycle with explicit permissions", () => {
  assert.match(appSource, /Manufacturing/);
  assert.match(appSource, /path="\/manufacturing"/);
  assert.match(sidebarSource, /BOM & Manufacturing/);
  assert.match(sidebarSource, /permission:\s*"manufacturing\.view"/);
  assert.match(permissionSource, /"\/manufacturing":\s*"manufacturing\.view"/);
  assert.match(frontendServiceSource, /\/manufacturing\/boms/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{id\}\/release/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{id\}\/complete/);
  assert.match(frontendServiceSource, /Idempotency-Key/);
  assert.match(frontendPageSource, /New Bill of Material/);
  assert.match(frontendPageSource, /New Manufacturing Order/);
  assert.match(frontendPageSource, /Release Order/);
  assert.match(frontendPageSource, /Post Production/);
  assert.match(frontendPageSource, /Production Runs/);
  assert.match(frontendPageSource, /\["RELEASED", "IN_PROGRESS"\]/);
  assert.match(frontendPageSource, /manufacturing\.bom\.manage/);
  assert.match(frontendPageSource, /manufacturing\.order\.manage/);
  assert.match(frontendPageSource, /manufacturing\.complete/);
  assert.doesNotMatch(frontendPageSource, /window\.prompt/);
});

test("company backup includes BOM definitions and manufacturing execution history", () => {
  assert.match(backupSource, /prisma\.billOfMaterial\.findMany/);
  assert.match(backupSource, /prisma\.manufacturingOrder\.findMany/);
  assert.match(backupSource, /manufacturing:\s*\{/);
  assert.match(backupSource, /billsOfMaterial/);
  assert.match(backupSource, /manufacturingOrders/);
  assert.match(backupSource, /materials:\s*\{ orderBy:/);
  assert.match(backupSource, /completions:\s*\{/);
  assert.match(backupSource, /events:\s*\{ orderBy:/);
});

test("releasing an order allocates FEFO batches and records snapshots without stock writes", async () => {
  const snapshotA = new Date("2026-07-30T08:00:00.000Z");
  const snapshotB = new Date("2026-07-30T09:00:00.000Z");
  const calls = { materials: [], events: [], audits: [], transactionOptions: null };
  const bom = {
    id: "bom-a",
    companyId: "company-a",
    code: "BOM-A",
    name: "Finished A",
    version: 1,
    finishedProductId: "finished-a",
    yieldQuantity: 1,
    status: "ACTIVE",
    items: [
      {
        id: "bom-item-a",
        componentProductId: "component-a",
        quantity: 3,
        wastagePercent: 0,
        sortOrder: 0,
        componentProduct: {
          id: "component-a",
          name: "Component A",
          sku: "COMP-A",
          itemCode: null,
          quantity: 10,
          costPrice: 2,
          price: 3,
          status: true,
        },
      },
    ],
    finishedProduct: {
      id: "finished-a",
      name: "Finished A",
      sku: "FIN-A",
      itemCode: null,
      quantity: 0,
      costPrice: 0,
      price: 15,
      status: true,
    },
    createdBy: null,
  };
  const order = {
    id: "order-a",
    companyId: "company-a",
    orderNo: "MO-A",
    bomId: "bom-a",
    finishedProductId: "finished-a",
    warehouseId: "warehouse-a",
    storeId: null,
    status: "DRAFT",
    plannedQuantity: 1,
    completedQuantity: 0,
    totalMaterialCost: 0,
    outputUnitCost: 0,
    bom,
    finishedProduct: bom.finishedProduct,
    warehouse: { id: "warehouse-a", name: "Main Warehouse", status: true },
    store: null,
    createdBy: null,
    releasedBy: null,
    completedBy: null,
    cancelledBy: null,
    materials: [],
    output: null,
    events: [],
  };
  const released = {
    ...order,
    status: "RELEASED",
    materials: calls.materials,
  };
  const tx = {
    manufacturingOrder: {
      findFirst: async () => order,
      update: async () => ({ ...order, status: "RELEASED" }),
      findUnique: async () => released,
    },
    warehouse: {
      findFirst: async () => ({ id: "warehouse-a", name: "Main Warehouse" }),
    },
    manufacturingMaterial: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async ({ data }) => {
        calls.materials.push(...data);
        return { count: data.length };
      },
    },
    productBatch: {
      findMany: async () => [
        {
          id: "batch-late",
          batchNo: "LATE",
          quantity: 2,
          costPrice: 2,
          expiryDate: new Date("2026-12-01T00:00:00.000Z"),
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: snapshotB,
        },
        {
          id: "batch-early",
          batchNo: "EARLY",
          quantity: 2,
          costPrice: 2,
          expiryDate: new Date("2026-08-01T00:00:00.000Z"),
          createdAt: new Date("2026-02-01T00:00:00.000Z"),
          updatedAt: snapshotA,
        },
      ],
      update: async () => {
        throw new Error("Release must not mutate batch stock");
      },
    },
    stockMovement: {
      create: async () => {
        throw new Error("Release must not create stock movements");
      },
    },
    manufacturingEvent: {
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
    $transaction: async (work, options) => {
      calls.transactionOptions = options;
      return work(tx);
    },
  };
  const service = loadService(prisma);
  const result = await service.releaseOrder({
    companyId: "company-a",
    userId: "user-a",
    id: "order-a",
  });
  assert.equal(result.duplicate, false);
  assert.equal(calls.transactionOptions.isolationLevel, "Serializable");
  assert.equal(calls.materials.length, 2);
  assert.deepEqual(
    calls.materials.map((row) => [row.productBatchId, row.plannedQuantity]),
    [["batch-early", 2], ["batch-late", 1]]
  );
  assert.equal(calls.materials[0].snapshotBatchUpdatedAt, snapshotA);
  assert.equal(calls.events[0].action, "RELEASE");
  assert.equal(calls.audits[0].action, "ORDER_RELEASE");
});

test("completing an order consumes components, creates output and posts a balanced journal", async () => {
  const backendRoot = path.resolve(projectRoot, "backend");
  const accountingPath = path.join(
    backendRoot,
    "src/modules/finance/accounting.service.js"
  );
  const captured = {
    movements: [],
    journal: null,
    productUpdates: [],
    batchUpdates: [],
    output: null,
    completion: null,
    completionMaterials: [],
    orderUpdate: null,
    transactionOptions: null,
  };
  require.cache[accountingPath] = {
    id: accountingPath,
    filename: accountingPath,
    loaded: true,
    exports: {
      ensureDefaultAccounts: async () => [
        {
          id: "inventory-account",
          systemKey: "INVENTORY",
          accountType: "INVENTORY",
          code: "1200",
          name: "Inventory",
        },
      ],
      postSourceEntryTx: async (_tx, payload) => {
        captured.journal = payload;
        return { id: "journal-a" };
      },
    },
    children: [],
    paths: [],
  };

  const componentProduct = {
    id: "component-a",
    name: "Component A",
    sku: "COMP-A",
    itemCode: null,
    quantity: 10,
    costPrice: 2,
    price: 3,
    status: true,
  };
  const finishedProduct = {
    id: "finished-a",
    name: "Finished A",
    sku: "FIN-A",
    itemCode: null,
    quantity: 1,
    costPrice: 10,
    price: 20,
    status: true,
  };
  const material = {
    id: "material-a",
    companyId: "company-a",
    manufacturingOrderId: "order-a",
    componentProductId: "component-a",
    productBatchId: "component-batch-a",
    plannedQuantity: 3,
    consumedQuantity: 0,
    unitCost: 0,
    totalCost: 0,
    snapshotBatchQuantity: 5,
    snapshotBatchUpdatedAt: new Date("2026-07-30T08:00:00.000Z"),
    componentProduct,
    productBatch: {
      id: "component-batch-a",
      batchNo: "COMP-BATCH",
      quantity: 5,
      costPrice: 2,
      expiryDate: null,
      warehouseId: "warehouse-a",
      storeId: null,
      status: true,
      updatedAt: new Date("2026-07-30T08:00:00.000Z"),
    },
  };
  const order = {
    id: "order-a",
    companyId: "company-a",
    orderNo: "MO-A",
    bomId: "bom-a",
    finishedProductId: "finished-a",
    warehouseId: "warehouse-a",
    storeId: null,
    status: "RELEASED",
    plannedQuantity: 2,
    completedQuantity: 0,
    outputBatchNo: "FIN-BATCH",
    manufacturedDate: null,
    expiryDate: null,
    totalMaterialCost: 0,
    outputUnitCost: 0,
    bom: {
      id: "bom-a",
      code: "BOM-A",
      name: "Finished A",
      version: 1,
      finishedProductId: "finished-a",
      yieldQuantity: 2,
      status: "ACTIVE",
      items: [
        {
          id: "bom-item-a",
          componentProductId: "component-a",
          quantity: 3,
          wastagePercent: 0,
          componentProduct,
        },
      ],
      finishedProduct,
      createdBy: null,
    },
    finishedProduct,
    warehouse: { id: "warehouse-a", name: "Main Warehouse", status: true },
    store: null,
    createdBy: null,
    releasedBy: null,
    completedBy: null,
    cancelledBy: null,
    materials: [material],
    output: null,
    completions: [],
    events: [],
  };
  const outputBatch = {
    id: "output-batch-a",
    batchNo: "FIN-BATCH",
    quantity: 2,
    costPrice: 3,
    warehouseId: "warehouse-a",
    storeId: null,
    manufacturedDate: new Date("2026-07-30T00:00:00.000Z"),
    expiryDate: null,
  };
  const completedOrder = {
    ...order,
    status: "COMPLETED",
    completedQuantity: 2,
    totalMaterialCost: 6,
    outputUnitCost: 3,
    output: {
      id: "output-a",
      productId: "finished-a",
      productBatchId: "output-batch-a",
      quantity: 2,
      unitCost: 3,
      totalCost: 6,
      product: { ...finishedProduct, quantity: 3, costPrice: 16 / 3 },
      productBatch: outputBatch,
    },
  };
  let manufacturingFindCalls = 0;
  let productBatchFindCalls = 0;
  const tx = {
    manufacturingOrder: {
      findFirst: async ({ where }) => {
        manufacturingFindCalls += 1;
        return where.id === "order-a" ? order : null;
      },
      update: async ({ data }) => {
        captured.orderUpdate = data;
        return { ...order, ...data };
      },
      findUnique: async () => completedOrder,
    },
    stockCount: { findFirst: async () => null },
    productBatch: {
      findFirst: async ({ where }) => {
        productBatchFindCalls += 1;
        if (where.id === "component-batch-a") {
          return {
            id: "component-batch-a",
            batchNo: "COMP-BATCH",
            quantity: 5,
            costPrice: 2,
            companyId: "company-a",
            productId: "component-a",
            warehouseId: "warehouse-a",
            storeId: null,
            status: true,
          };
        }
        return null;
      },
      update: async ({ where, data }) => {
        captured.batchUpdates.push({ where, data });
        return { id: where.id, ...data };
      },
      updateMany: async ({ where, data }) => {
        captured.batchUpdates.push({ where, data, many: true });
        return { count: 1 };
      },
      create: async ({ data }) => ({ id: "output-batch-a", ...data }),
    },
    product: {
      updateMany: async ({ where, data }) => {
        captured.productUpdates.push({ where, data, many: true });
        return { count: 1 };
      },
      findFirst: async () => finishedProduct,
      update: async ({ where, data }) => {
        captured.productUpdates.push({ where, data, many: false });
        return { ...finishedProduct, ...data };
      },
    },
    manufacturingMaterial: {
      update: async ({ data }) => ({ ...material, ...data }),
    },
    stockMovement: {
      create: async ({ data }) => {
        captured.movements.push(data);
        return data;
      },
    },
    manufacturingOutput: {
      create: async ({ data }) => {
        captured.output = data;
        return data;
      },
    },
    manufacturingCompletion: {
      findFirst: async () => null,
      create: async ({ data }) => {
        captured.completion = data;
        return data;
      },
    },
    manufacturingCompletionMaterial: {
      createMany: async ({ data }) => {
        captured.completionMaterials.push(...data);
        return { count: data.length };
      },
    },
    manufacturingEvent: { create: async ({ data }) => data },
    auditLog: { create: async ({ data }) => data },
  };
  const prisma = {
    ...tx,
    $transaction: async (work, options) => {
      captured.transactionOptions = options;
      return work(tx);
    },
  };
  const service = loadService(prisma);
  const result = await service.completeOrder({
    companyId: "company-a",
    userId: "user-a",
    id: "order-a",
    payload: {
      requestId: "COMPLETE:order-a",
      completedQuantity: 2,
      outputBatchNo: "FIN-BATCH",
      manufacturedDate: "2026-07-30",
    },
  });

  assert.equal(result.duplicate, false);
  assert.equal(captured.transactionOptions.isolationLevel, "Serializable");
  assert.equal(manufacturingFindCalls, 1);
  assert.equal(productBatchFindCalls, 2);
  assert.deepEqual(
    captured.movements.map((row) => [row.type, row.quantity]),
    [["MANUFACTURING_OUT", 3], ["MANUFACTURING_IN", 2]]
  );
  assert.equal(captured.output.quantity, 2);
  assert.equal(captured.output.totalCost, 6);
  assert.equal(captured.completion.quantity, 2);
  assert.equal(captured.completion.statusAfter, "COMPLETED");
  assert.equal(captured.completionMaterials[0].quantity, 3);
  assert.equal(captured.orderUpdate.status, "COMPLETED");
  assert.equal(captured.orderUpdate.totalMaterialCost, 6);
  assert.ok(captured.orderUpdate.completeRequestId);
  assert.equal(captured.journal.sourceType, "MANUFACTURING");
  assert.equal(captured.journal.lines.length, 2);
  assert.equal(
    captured.journal.lines.reduce((sum, row) => sum + row.debit, 0),
    captured.journal.lines.reduce((sum, row) => sum + row.credit, 0)
  );
});
