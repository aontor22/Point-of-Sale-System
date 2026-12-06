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
const reversalMigrationSource = read(
  "backend/prisma/migrations/20260801130000_add_manufacturing_run_reversal/migration.sql"
);
const reversalSnapshotMigrationSource = read(
  "backend/prisma/migrations/20260801150000_add_manufacturing_pre_run_snapshots/migration.sql"
);
const replanMigrationSource = read(
  "backend/prisma/migrations/20260802090000_add_manufacturing_material_replanning/migration.sql"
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
const appSource = read("frontend/src/App.jsx");
const sidebarSource = read("frontend/src/data/SidebarData.js");
const permissionSource = read("frontend/src/utils/permissions.js");
const frontendServiceSource = read("frontend/src/services/manufacturingService.js");
const frontendPageSource = read("frontend/src/pages/manufacturing/Manufacturing.jsx");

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

test("Phase 14E stores immutable and idempotent production-run reversals", () => {
  assert.match(schemaSource, /MANUFACTURING_REVERSAL_IN/);
  assert.match(schemaSource, /MANUFACTURING_REVERSAL_OUT/);
  assert.match(schemaSource, /reversalRequestId\s+String\?/);
  assert.match(schemaSource, /reversalRequestHash\s+String\?/);
  assert.match(schemaSource, /reversalReason\s+String\?/);
  assert.match(schemaSource, /reversedAt\s+DateTime\?/);
  assert.match(schemaSource, /outputBatchQuantityBefore\s+Int\?/);
  assert.match(schemaSource, /outputBatchCostBefore\s+Decimal\?/);
  assert.match(schemaSource, /finishedProductQuantityBefore\s+Int\?/);
  assert.match(schemaSource, /finishedProductCostBefore\s+Decimal\?/);
  assert.match(schemaSource, /outputBatchQuantityAfter\s+Int\?/);
  assert.match(schemaSource, /finishedProductCostAfter\s+Decimal\?/);
  assert.match(schemaSource, /batchQuantityAfter\s+Int\?/);
  assert.match(schemaSource, /productQuantityAfter\s+Int\?/);
  assert.match(schemaSource, /@@unique\(\[companyId, reversalRequestId\]\)/);
  assert.match(reversalMigrationSource, /ManufacturingCompletion_post_state_check/);
  assert.match(reversalMigrationSource, /ManufacturingCompletionMaterial_post_state_check/);
  assert.match(reversalMigrationSource, /ManufacturingCompletion_reversal_state_check/);
  assert.match(reversalMigrationSource, /ManufacturingCompletion_reversedById_fkey/);
  assert.match(reversalMigrationSource, /manufacturing\.reverse/);
  assert.match(
    reversalSnapshotMigrationSource,
    /ManufacturingCompletion_pre_state_check/
  );
  assert.match(
    reversalSnapshotMigrationSource,
    /"outputBatchQuantityAfter" = "outputBatchQuantityBefore" \+ "quantity"/
  );
});

test("Phase 14F stores current allocation revisions and immutable material replans", () => {
  assert.match(schemaSource, /model ManufacturingMaterialReplan \{/);
  assert.match(schemaSource, /isActiveAllocation\s+Boolean\s+@default\(true\)/);
  assert.match(schemaSource, /allocationRevision\s+Int\s+@default\(1\)/);
  assert.match(schemaSource, /allocationPosition\s+Int\s+@default\(0\)/);
  assert.match(schemaSource, /beforePlan\s+Json/);
  assert.match(schemaSource, /afterPlan\s+Json/);
  assert.match(schemaSource, /@@unique\(\[companyId, requestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[manufacturingOrderId, sequence\]\)/);
  assert.match(replanMigrationSource, /CREATE TABLE "ManufacturingMaterialReplan"/);
  assert.match(replanMigrationSource, /ManufacturingMaterial_allocation_revision_positive_check/);
  assert.match(replanMigrationSource, /ManufacturingMaterial_allocation_position_non_negative_check/);
  assert.match(replanMigrationSource, /ManufacturingMaterialReplan_plan_json_check/);
  assert.match(replanMigrationSource, /JSONB_TYPEOF\("beforePlan"\) = 'array'/);
  assert.match(replanMigrationSource, /ON DELETE RESTRICT/);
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
  assert.match(reversalMigrationSource, /manufacturing\.reverse/);
  assert.match(seedSource, /manufacturing\.reverse/);
  assert.match(roleSeedSource, /manufacturing\.reverse/);
  assert.match(routeSource, /"\/options", auth, anyPermission\(\["manufacturing\.bom\.view", "manufacturing\.order\.view"\]\)/);
  assert.match(routeSource, /router\.post\("\/boms", auth, permission\("manufacturing\.bom\.create"\)/);
  assert.match(routeSource, /"\/orders\/:id\/release", auth, permission\("manufacturing\.order\.release"\)/);
  assert.match(routeSource, /"\/orders\/:id\/replan-materials", auth, permission\("manufacturing\.order\.replan"\)/);
  assert.match(routeSource, /"\/orders\/:id\/complete"[\s\S]*"manufacturing\.complete"/);
  assert.match(routeSource, /"\/orders\/:id\/completions\/:completionId\/reverse"[\s\S]*"manufacturing\.reverse"/);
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

test("material replanning preserves consumed history and reallocates only the remainder in FEFO order", () => {
  const { buildRemainingMaterialPlan } = loadService();
  const item = {
    componentProductId: "component-a",
    quantity: 2,
    wastagePercent: 0,
    componentProduct: { name: "Component A" },
  };
  const result = buildRemainingMaterialPlan({
    bomItems: [item],
    materials: [
      {
        componentProductId: "component-a",
        plannedQuantity: 5,
        consumedQuantity: 4,
        isActiveAllocation: false,
      },
    ],
    batchesByProduct: new Map([
      [
        "component-a",
        [
          {
            id: "later",
            quantity: 4,
            expiryDate: new Date("2027-01-01T00:00:00.000Z"),
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
          },
          {
            id: "early",
            quantity: 3,
            expiryDate: new Date("2026-09-01T00:00:00.000Z"),
            createdAt: new Date("2026-02-01T00:00:00.000Z"),
          },
        ],
      ],
    ]),
    plannedQuantity: 5,
    yieldQuantity: 1,
  });
  assert.deepEqual(
    result.map((row) => [row.batch.id, row.quantity, row.allocationPosition]),
    [["early", 3, 0], ["later", 3, 1]]
  );
});

test("material replanning reports exact shortages and completion ignores historical allocations", () => {
  const service = loadService();
  const item = {
    componentProductId: "component-a",
    quantity: 2,
    wastagePercent: 0,
    componentProduct: { name: "Component A" },
  };
  assert.throws(
    () =>
      service.buildRemainingMaterialPlan({
        bomItems: [item],
        materials: [{ componentProductId: "component-a", consumedQuantity: 4 }],
        batchesByProduct: new Map([
          ["component-a", [{ id: "only", quantity: 2, createdAt: new Date() }]],
        ]),
        plannedQuantity: 5,
        yieldQuantity: 1,
      }),
    (error) => {
      assert.equal(error.statusCode, 409);
      assert.equal(error.shortages[0].shortageQuantity, 4);
      return true;
    }
  );

  const partial = service.buildPartialMaterialPlan({
    bomItems: [{ ...item, quantity: 1 }],
    materials: [
      {
        id: "historical",
        componentProductId: "component-a",
        plannedQuantity: 100,
        consumedQuantity: 0,
        isActiveAllocation: false,
      },
      {
        id: "current",
        componentProductId: "component-a",
        plannedQuantity: 4,
        consumedQuantity: 0,
        isActiveAllocation: true,
      },
    ],
    completedQuantity: 0,
    completionQuantity: 4,
    plannedQuantity: 4,
    yieldQuantity: 1,
  });
  assert.deepEqual(
    partial.allocations.map(({ material, quantity }) => [material.id, quantity]),
    [["current", 4]]
  );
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

test("run reversal is LIFO-controlled, idempotent and restores stock with opposite accounting", () => {
  assert.match(serviceSource, /const reverseCompletion/);
  assert.match(serviceSource, /reversalRequestId:\s*requestId/);
  assert.match(serviceSource, /Only the latest recorded production run can be reversed/);
  assert.match(serviceSource, /changed after this production run/);
  assert.match(serviceSource, /type:\s*"MANUFACTURING_REVERSAL_OUT"/);
  assert.match(serviceSource, /type:\s*"MANUFACTURING_REVERSAL_IN"/);
  assert.match(serviceSource, /sourceType:\s*"MANUFACTURING_REVERSAL"/);
  assert.match(serviceSource, /action:\s*"REVERSE_COMPLETION"/);
  assert.match(serviceSource, /action:\s*"ORDER_COMPLETION_REVERSE"/);
  assert.match(serviceSource, /nextCompletedQuantity > 0 \? "IN_PROGRESS" : "RELEASED"/);
  assert.match(serviceSource, /resolveReversalOutputState/);
  assert.doesNotMatch(
    serviceSource,
    /payload\.requestId \|\| `MANUFACTURING-REVERSE:/
  );
});

test("reversal restores exact pre-run weighted costs and blocks unsafe legacy inversion", () => {
  const { resolveReversalOutputState } = loadService();
  const exact = resolveReversalOutputState({
    completion: {
      outputBatchQuantityBefore: 1,
      outputBatchCostBefore: 39.74,
      finishedProductQuantityBefore: 1,
      finishedProductCostBefore: 39.74,
    },
    outputBatch: { quantity: 9965, costPrice: 89.56 },
    finishedProduct: { quantity: 9965, costPrice: 89.56 },
    outputQuantity: 9964,
    runMaterialCost: 892375.84,
  });
  assert.deepEqual(exact, {
    outputBatchQuantity: 1,
    outputBatchCost: 39.74,
    finishedProductQuantity: 1,
    finishedProductCost: 39.74,
  });

  assert.throws(
    () =>
      resolveReversalOutputState({
        completion: {},
        outputBatch: { quantity: 9965, costPrice: 89.56 },
        finishedProduct: { quantity: 9965, costPrice: 89.56 },
        outputQuantity: 9964,
        runMaterialCost: 892375.84,
      }),
    /predates exact pre-run cost snapshots/
  );

  assert.deepEqual(
    resolveReversalOutputState({
      completion: {},
      outputBatch: { quantity: 2, costPrice: 3 },
      finishedProduct: { quantity: 2, costPrice: 3 },
      outputQuantity: 2,
      runMaterialCost: 6,
    }),
    {
      outputBatchQuantity: 0,
      outputBatchCost: 0,
      finishedProductQuantity: 0,
      finishedProductCost: 0,
    }
  );
});

test("reversal requires a caller-supplied idempotency key before opening a transaction", async () => {
  let transactionOpened = false;
  const service = loadService({
    $transaction: async () => {
      transactionOpened = true;
      throw new Error("transaction should not open");
    },
  });
  await assert.rejects(
    service.reverseCompletion({
      companyId: "company-a",
      userId: "user-a",
      id: "order-a",
      completionId: "completion-a",
      payload: { reason: "Wrong output quantity" },
    }),
    (error) => {
      assert.equal(error.statusCode, 400);
      assert.match(error.message, /Reversal requestId/);
      return true;
    }
  );
  assert.equal(transactionOpened, false);
});

test("frontend exposes BOM and order lifecycle with explicit permissions", () => {
  assert.match(appSource, /Manufacturing/);
  assert.match(appSource, /path="\/manufacturing"/);
  assert.match(sidebarSource, /BOM & Manufacturing/);
  assert.match(sidebarSource, /permission:\s*\["manufacturing\.bom\.view", "manufacturing\.order\.view"\]/);
  assert.match(permissionSource, /"\/manufacturing":\s*\["manufacturing\.bom\.view", "manufacturing\.order\.view"\]/);
  assert.match(frontendServiceSource, /\/manufacturing\/boms/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{id\}\/release/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{id\}\/replan-materials/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{id\}\/complete/);
  assert.match(frontendServiceSource, /\/manufacturing\/orders\/\$\{orderId\}\/completions\/\$\{completionId\}\/reverse/);
  assert.match(frontendServiceSource, /Idempotency-Key/);
  assert.match(frontendPageSource, /New Bill of Material/);
  assert.match(frontendPageSource, /New Manufacturing Order/);
  assert.match(frontendPageSource, /Release Order/);
  assert.match(frontendPageSource, /Replan Remaining Materials/);
  assert.match(frontendPageSource, /Material Replan History/);
  assert.match(frontendPageSource, /Post Production/);
  assert.match(frontendPageSource, /Production Runs/);
  assert.match(frontendPageSource, /\["RELEASED", "IN_PROGRESS"\]/);
  assert.match(frontendPageSource, /allowed\("bom\.create"\)/);
  assert.match(frontendPageSource, /allowed\("order\.create"\)/);
  assert.match(frontendPageSource, /allowed\("complete"\)/);
  assert.match(frontendPageSource, /allowed\("reverse"\)/);
  assert.match(frontendPageSource, /Reverse Production Run/);
  assert.match(frontendPageSource, /Reverse Latest Run/);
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
  assert.match(backupSource, /materialReplans:\s*\{ orderBy:/);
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

test("replanning replaces only the remaining allocation and preserves immutable history without stock writes", async () => {
  const componentProduct = {
    id: "component-a",
    name: "Component A",
    sku: "COMP-A",
    itemCode: null,
    quantity: 7,
    costPrice: 2,
    price: 3,
    status: true,
  };
  const finishedProduct = {
    id: "finished-a",
    name: "Finished A",
    sku: "FIN-A",
    itemCode: null,
    quantity: 2,
    costPrice: 5,
    price: 10,
    status: true,
  };
  const materialRows = [
    {
      id: "material-used",
      companyId: "company-a",
      manufacturingOrderId: "order-a",
      componentProductId: "component-a",
      productBatchId: "batch-used",
      plannedQuantity: 6,
      consumedQuantity: 4,
      unitCost: 2,
      totalCost: 8,
      snapshotBatchQuantity: 6,
      snapshotBatchUpdatedAt: new Date("2026-08-01T08:00:00.000Z"),
      isActiveAllocation: true,
      allocationRevision: 1,
      allocationPosition: 0,
      componentProduct,
      productBatch: {
        id: "batch-used",
        batchNo: "USED",
        quantity: 0,
        costPrice: 2,
        status: true,
      },
    },
    {
      id: "material-stale",
      companyId: "company-a",
      manufacturingOrderId: "order-a",
      componentProductId: "component-a",
      productBatchId: "batch-stale",
      plannedQuantity: 4,
      consumedQuantity: 0,
      unitCost: 0,
      totalCost: 0,
      snapshotBatchQuantity: 4,
      snapshotBatchUpdatedAt: new Date("2026-08-01T09:00:00.000Z"),
      isActiveAllocation: true,
      allocationRevision: 1,
      allocationPosition: 1,
      componentProduct,
      productBatch: {
        id: "batch-stale",
        batchNo: "STALE",
        quantity: 1,
        costPrice: 2,
        status: true,
      },
    },
  ];
  const bom = {
    id: "bom-a",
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
        quantity: 2,
        wastagePercent: 0,
        componentProduct,
      },
    ],
    finishedProduct,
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
    status: "IN_PROGRESS",
    plannedQuantity: 5,
    completedQuantity: 2,
    totalMaterialCost: 8,
    outputUnitCost: 4,
    bom,
    finishedProduct,
    warehouse: { id: "warehouse-a", name: "Main Warehouse", status: true },
    store: null,
    createdBy: null,
    releasedBy: null,
    completedBy: null,
    cancelledBy: null,
    materials: materialRows,
    materialReplans: [],
    output: null,
    completions: [],
    events: [],
  };
  const captured = {
    replan: null,
    event: null,
    audit: null,
    transactionOptions: null,
  };
  const replans = [];
  const newBatch = {
    id: "batch-new",
    productId: "component-a",
    batchNo: "NEW-EARLY",
    quantity: 6,
    costPrice: 2.5,
    expiryDate: new Date("2026-10-01T00:00:00.000Z"),
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-02T08:00:00.000Z"),
    status: true,
    warehouseId: "warehouse-a",
    storeId: null,
  };
  const staleBatch = {
    id: "batch-stale",
    productId: "component-a",
    batchNo: "STALE",
    quantity: 1,
    costPrice: 2,
    expiryDate: new Date("2027-01-01T00:00:00.000Z"),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-02T07:00:00.000Z"),
    status: true,
    warehouseId: "warehouse-a",
    storeId: null,
  };
  const tx = {
    manufacturingMaterialReplan: {
      findFirst: async () => null,
      create: async ({ data }) => {
        captured.replan = {
          id: "replan-a",
          createdAt: new Date("2026-08-02T09:00:00.000Z"),
          createdBy: null,
          ...data,
        };
        replans.push(captured.replan);
        return captured.replan;
      },
    },
    manufacturingOrder: {
      findFirst: async () => order,
      findUnique: async () => ({
        ...order,
        materials: materialRows,
        materialReplans: replans,
      }),
    },
    warehouse: { findFirst: async () => order.warehouse },
    stockCount: { findFirst: async () => null },
    productBatch: {
      findMany: async () => [staleBatch, newBatch],
      update: async () => {
        throw new Error("Replanning must not mutate batch stock");
      },
    },
    product: {
      findMany: async () => [componentProduct],
      update: async () => {
        throw new Error("Replanning must not mutate aggregate stock");
      },
    },
    manufacturingMaterial: {
      updateMany: async () => {
        materialRows.forEach((row) => {
          row.isActiveAllocation = false;
        });
        return { count: materialRows.length };
      },
      update: async ({ where, data }) => {
        const row = materialRows.find((item) => item.id === where.id);
        Object.assign(row, data);
        return row;
      },
      create: async ({ data }) => {
        const row = {
          ...data,
          unitCost: 0,
          totalCost: 0,
          componentProduct,
          productBatch: newBatch,
        };
        materialRows.push(row);
        return row;
      },
    },
    stockMovement: {
      create: async () => {
        throw new Error("Replanning must not write stock movements");
      },
    },
    manufacturingEvent: {
      create: async ({ data }) => {
        captured.event = data;
        return data;
      },
    },
    auditLog: {
      create: async ({ data }) => {
        captured.audit = data;
        return data;
      },
    },
  };
  const service = loadService({
    ...tx,
    $transaction: async (work, options) => {
      captured.transactionOptions = options;
      return work(tx);
    },
  });
  const result = await service.replanMaterials({
    companyId: "company-a",
    userId: "user-a",
    id: "order-a",
    payload: {
      requestId: "REPLAN:order-a:001",
      reason: "Allocated batch was used by another operation",
    },
  });

  assert.equal(result.duplicate, false);
  assert.equal(captured.transactionOptions.isolationLevel, "Serializable");
  assert.equal(captured.replan.sequence, 1);
  assert.equal(captured.replan.beforePlan.length, 2);
  assert.equal(
    captured.replan.afterPlan.filter((row) => row.isActiveAllocation).length,
    1
  );
  const current = materialRows.filter((row) => row.isActiveAllocation);
  assert.equal(current.length, 1);
  assert.equal(current[0].productBatchId, "batch-new");
  assert.equal(current[0].plannedQuantity, 6);
  assert.equal(current[0].allocationRevision, 2);
  assert.equal(current[0].allocationPosition, 0);
  assert.equal(captured.event.action, "REPLAN_MATERIALS");
  assert.equal(captured.audit.action, "ORDER_MATERIAL_REPLAN");
  assert.equal(result.order.materialPlan.needsReplan, false);
});

test("material replanning requires a caller idempotency key before opening a transaction", async () => {
  let transactionOpened = false;
  const service = loadService({
    $transaction: async () => {
      transactionOpened = true;
      throw new Error("transaction should not open");
    },
  });
  await assert.rejects(
    service.replanMaterials({
      companyId: "company-a",
      userId: "user-a",
      id: "order-a",
      payload: { reason: "Refresh remaining batches" },
    }),
    (error) => {
      assert.equal(error.statusCode, 400);
      assert.match(error.message, /Replan requestId/);
      return true;
    }
  );
  assert.equal(transactionOpened, false);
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
  assert.equal(captured.completion.outputBatchQuantityBefore, 0);
  assert.equal(captured.completion.outputBatchCostBefore, 0);
  assert.equal(captured.completion.finishedProductQuantityBefore, 1);
  assert.equal(captured.completion.finishedProductCostBefore, 10);
  assert.equal(captured.completion.outputBatchQuantityAfter, 2);
  assert.equal(captured.completion.finishedProductQuantityAfter, 3);
  assert.equal(captured.completionMaterials[0].quantity, 3);
  assert.equal(captured.completionMaterials[0].batchQuantityAfter, 2);
  assert.equal(captured.completionMaterials[0].productQuantityAfter, 7);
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

test("reversing the latest run restores pre-existing output cost, exact materials and opposite accounting", async () => {
  const backendRoot = path.resolve(projectRoot, "backend");
  const accountingPath = path.join(
    backendRoot,
    "src/modules/finance/accounting.service.js"
  );
  const captured = {
    movements: [],
    batchUpdates: [],
    productUpdates: [],
    materialUpdate: null,
    outputDelete: null,
    completionUpdate: null,
    orderUpdate: null,
    journal: null,
    event: null,
    audit: null,
    transactionOptions: null,
  };
  require.cache[accountingPath] = {
    id: accountingPath,
    filename: accountingPath,
    loaded: true,
    exports: {
      postSourceEntryTx: async (_tx, payload) => {
        captured.journal = payload;
        return { journalEntry: { id: "journal-reversal-a" }, duplicate: false };
      },
    },
    children: [],
    paths: [],
  };

  const stockUpdatedAt = new Date("2026-08-01T09:59:00.000Z");
  const completedAt = new Date("2026-08-01T10:00:00.000Z");
  const componentProduct = {
    id: "component-a",
    name: "Component A",
    sku: "COMP-A",
    itemCode: null,
    quantity: 2,
    costPrice: 2,
    price: 3,
    status: true,
    updatedAt: stockUpdatedAt,
  };
  const finishedProduct = {
    id: "finished-a",
    name: "Finished A",
    sku: "FIN-A",
    itemCode: null,
    quantity: 3,
    costPrice: 2.33,
    price: 20,
    status: true,
    updatedAt: stockUpdatedAt,
  };
  const componentBatch = {
    id: "component-batch-a",
    companyId: "company-a",
    productId: "component-a",
    batchNo: "COMP-BATCH",
    quantity: 2,
    costPrice: 2,
    warehouseId: "warehouse-a",
    storeId: null,
    status: true,
    updatedAt: stockUpdatedAt,
  };
  const outputBatch = {
    id: "output-batch-a",
    companyId: "company-a",
    productId: "finished-a",
    batchNo: "FIN-BATCH",
    quantity: 3,
    costPrice: 2.33,
    warehouseId: "warehouse-a",
    storeId: null,
    status: true,
    manufacturedDate: new Date("2026-08-01T00:00:00.000Z"),
    expiryDate: null,
    updatedAt: stockUpdatedAt,
  };
  const material = {
    id: "material-a",
    companyId: "company-a",
    manufacturingOrderId: "order-a",
    componentProductId: "component-a",
    productBatchId: "component-batch-a",
    plannedQuantity: 3,
    consumedQuantity: 3,
    unitCost: 2,
    totalCost: 6,
    snapshotBatchQuantity: 5,
    snapshotBatchUpdatedAt: new Date("2026-07-31T08:00:00.000Z"),
    componentProduct,
    productBatch: componentBatch,
  };
  const completionMaterial = {
    id: "completion-material-a",
    companyId: "company-a",
    manufacturingCompletionId: "completion-a",
    manufacturingMaterialId: "material-a",
    quantity: 3,
    unitCost: 2,
    totalCost: 6,
    batchQuantityAfter: 2,
    batchCostAfter: 2,
    productQuantityAfter: 2,
    createdAt: completedAt,
  };
  const completion = {
    id: "completion-a",
    companyId: "company-a",
    manufacturingOrderId: "order-a",
    requestId: "COMPLETE:order-a",
    requestHash: "complete-hash",
    sequence: 1,
    quantity: 2,
    materialCost: 6,
    unitCost: 3,
    productBatchId: "output-batch-a",
    outputBatchNo: "FIN-BATCH",
    statusAfter: "COMPLETED",
    manufacturedDate: new Date("2026-08-01T00:00:00.000Z"),
    expiryDate: null,
    outputBatchQuantityBefore: 1,
    outputBatchCostBefore: 1,
    finishedProductQuantityBefore: 1,
    finishedProductCostBefore: 1,
    outputBatchQuantityAfter: 3,
    outputBatchCostAfter: 2.33,
    finishedProductQuantityAfter: 3,
    finishedProductCostAfter: 2.33,
    completedById: "user-a",
    completedAt,
    reversalRequestId: null,
    reversalRequestHash: null,
    reversalReason: null,
    reversedById: null,
    reversedAt: null,
    completedBy: { id: "user-a", fullName: "User A", email: "a@example.com", roleType: "ADMIN" },
    reversedBy: null,
    productBatch: outputBatch,
    materials: [completionMaterial],
  };
  const order = {
    id: "order-a",
    companyId: "company-a",
    orderNo: "MO-A",
    bomId: "bom-a",
    finishedProductId: "finished-a",
    warehouseId: "warehouse-a",
    storeId: null,
    status: "COMPLETED",
    plannedQuantity: 2,
    completedQuantity: 2,
    outputBatchNo: "FIN-BATCH",
    manufacturedDate: new Date("2026-08-01T00:00:00.000Z"),
    expiryDate: null,
    totalMaterialCost: 6,
    outputUnitCost: 3,
    bom: {
      id: "bom-a",
      code: "BOM-A",
      name: "Finished A",
      version: 1,
      finishedProductId: "finished-a",
      yieldQuantity: 2,
      status: "ACTIVE",
      items: [],
      finishedProduct,
      createdBy: null,
    },
    finishedProduct,
    warehouse: { id: "warehouse-a", name: "Main Warehouse", status: true },
    store: null,
    createdBy: null,
    releasedBy: null,
    completedBy: completion.completedBy,
    cancelledBy: null,
    materials: [material],
    output: {
      id: "output-a",
      productId: "finished-a",
      productBatchId: "output-batch-a",
      quantity: 2,
      unitCost: 3,
      totalCost: 6,
      product: finishedProduct,
      productBatch: outputBatch,
    },
    completions: [completion],
    events: [],
  };
  const reversedCompletion = {
    ...completion,
    reversalRequestId: "REVERSE:completion-a",
    reversalReason: "Wrong output quantity",
    reversedById: "user-a",
    reversedAt: new Date("2026-08-01T10:05:00.000Z"),
    reversedBy: completion.completedBy,
  };
  const reversedOrder = {
    ...order,
    status: "RELEASED",
    completedQuantity: 0,
    outputBatchNo: null,
    manufacturedDate: null,
    totalMaterialCost: 0,
    outputUnitCost: 0,
    materials: [{ ...material, consumedQuantity: 0, unitCost: 0, totalCost: 0 }],
    output: null,
    completions: [reversedCompletion],
  };

  const tx = {
    manufacturingCompletion: {
      findFirst: async () => null,
      updateMany: async ({ data }) => {
        captured.completionUpdate = data;
        return { count: 1 };
      },
    },
    manufacturingOrder: {
      findFirst: async () => order,
      update: async ({ data }) => {
        captured.orderUpdate = data;
        return { ...order, ...data };
      },
      findUnique: async () => reversedOrder,
    },
    stockCount: { findFirst: async () => null },
    productBatch: {
      findFirst: async ({ where }) =>
        where.id === "output-batch-a" ? outputBatch : componentBatch,
      updateMany: async ({ where, data }) => {
        captured.batchUpdates.push({ where, data });
        return { count: 1 };
      },
    },
    product: {
      findFirst: async ({ where }) =>
        where.id === "finished-a" ? finishedProduct : componentProduct,
      updateMany: async ({ where, data }) => {
        captured.productUpdates.push({ where, data });
        return { count: 1 };
      },
    },
    manufacturingMaterial: {
      updateMany: async ({ data }) => {
        captured.materialUpdate = data;
        return { count: 1 };
      },
    },
    manufacturingOutput: {
      delete: async ({ where }) => {
        captured.outputDelete = where;
        return order.output;
      },
    },
    stockMovement: {
      create: async ({ data }) => {
        captured.movements.push(data);
        return data;
      },
    },
    journalEntry: {
      findFirst: async () => ({
        id: "journal-a",
        entryNo: "AUTO-MANUFACT-COMPLETION",
        status: "POSTED",
        lines: [
          { accountId: "inventory", accountType: "INVENTORY", accountCode: "1200", accountName: "Inventory", debit: 6, credit: 0 },
          { accountId: "inventory", accountType: "INVENTORY", accountCode: "1200", accountName: "Inventory", debit: 0, credit: 6 },
        ],
      }),
    },
    manufacturingEvent: {
      create: async ({ data }) => {
        captured.event = data;
        return data;
      },
    },
    auditLog: {
      create: async ({ data }) => {
        captured.audit = data;
        return data;
      },
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (work, options) => {
      captured.transactionOptions = options;
      return work(tx);
    },
  };
  const service = loadService(prisma);
  const result = await service.reverseCompletion({
    companyId: "company-a",
    userId: "user-a",
    id: "order-a",
    completionId: "completion-a",
    payload: {
      requestId: "REVERSE:completion-a",
      reason: "Wrong output quantity",
    },
  });

  assert.equal(result.duplicate, false);
  assert.equal(result.order.status, "RELEASED");
  assert.equal(captured.transactionOptions.isolationLevel, "Serializable");
  assert.deepEqual(
    captured.movements.map((row) => [row.type, row.quantity]),
    [["MANUFACTURING_REVERSAL_OUT", 2], ["MANUFACTURING_REVERSAL_IN", 3]]
  );
  assert.deepEqual(captured.outputDelete, { id: "output-a" });
  assert.deepEqual(captured.batchUpdates[0].data, {
    quantity: 1,
    costPrice: 1,
  });
  assert.deepEqual(captured.productUpdates[0].data, {
    quantity: 1,
    costPrice: 1,
  });
  assert.equal(captured.materialUpdate.consumedQuantity, 0);
  assert.equal(captured.materialUpdate.totalCost, 0);
  assert.equal(captured.completionUpdate.reversalReason, "Wrong output quantity");
  assert.equal(captured.orderUpdate.status, "RELEASED");
  assert.equal(captured.orderUpdate.completedQuantity, 0);
  assert.equal(captured.orderUpdate.outputBatchNo, null);
  assert.equal(captured.journal.sourceType, "MANUFACTURING_REVERSAL");
  assert.deepEqual(
    captured.journal.lines.map((line) => [line.debit, line.credit]),
    [[0, 6], [6, 0]]
  );
  assert.equal(captured.event.action, "REVERSE_COMPLETION");
  assert.equal(captured.audit.action, "ORDER_COMPLETION_REVERSE");
});
