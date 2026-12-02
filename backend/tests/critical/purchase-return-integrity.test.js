"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "..");
const servicePath = path.join(
  backendRoot,
  "src/modules/purchase/purchaseReturn.service.js"
);
const schemaPath = path.join(backendRoot, "prisma/schema.prisma");
const migrationPath = path.join(
  backendRoot,
  "prisma/migrations/20260723190000_add_safe_purchase_returns/migration.sql"
);
const read = (filePath) => fs.readFileSync(filePath, "utf8");

const loadService = (prismaMock) => {
  const prismaPath = path.join(backendRoot, "src/config/prisma.js");
  delete require.cache[servicePath];
  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: prismaMock,
    children: [],
    paths: [],
  };
  return require(servicePath);
};

test("purchase return rejects invalid idempotency keys before transaction", async () => {
  let transactionCalled = false;
  const service = loadService({
    $transaction: async () => {
      transactionCalled = true;
    },
  });

  await assert.rejects(
    service.completePurchaseReturn({
      companyId: "company-a",
      userId: "user-a",
      returnId: "return-a",
      requestId: "short",
      refundMethod: "CASH",
    }),
    (error) => error.statusCode === 400 && /requestId/i.test(error.message)
  );
  assert.equal(transactionCalled, false);
});

test("purchase return completion is serializable, idempotent and concurrency protected", () => {
  const source = read(servicePath);
  assert.match(source, /isolationLevel:\s*"Serializable"/);
  assert.match(source, /error\?\.code !== "P2034"/);
  assert.match(source, /error\?\.code === "P2002"/);
  assert.match(source, /requestHash/);
  assert.match(source, /different purchase return/);
  assert.match(source, /tx\.product\.updateMany/);
  assert.match(source, /tx\.productBatch\.updateMany/);
  assert.match(source, /tx\.purchaseItem\.updateMany/);
  assert.match(source, /returnedQuantity:\s*\{ increment:/);
  assert.match(source, /type:\s*"RETURN_OUT"/);
  assert.match(source, /tx\.purchase\.updateMany/);
  assert.match(source, /tx\.auditLog\.create/);
});

test("schema and migration persist purchase return lifecycle and reconciliation", () => {
  const schema = read(schemaPath);
  const migration = read(migrationPath);

  assert.match(schema, /enum PurchaseStatus[\s\S]*PARTIALLY_RETURNED[\s\S]*RETURNED/);
  assert.match(schema, /model PurchaseReturn \{/);
  assert.match(schema, /requestId\s+String\?/);
  assert.match(schema, /requestHash\s+String\?/);
  assert.match(schema, /returnedQuantity\s+Int\s+@default\(0\)/);
  assert.match(schema, /returnCreditTotal\s+Decimal/);
  assert.match(schema, /purchaseReturnId\s+String\?/);
  assert.match(schema, /@@unique\(\[companyId, requestId\]\)/);

  assert.match(migration, /Phase 8/i);
  assert.match(migration, /PurchaseReturn_companyId_requestId_key/);
  assert.match(migration, /PurchaseItem_productBatchId_fkey/);
  assert.match(migration, /Payment_purchaseReturnId_fkey/);
  assert.match(migration, /"netTotalAmount" DECIMAL\(12,2\)/);
  assert.match(migration, /SET "completedAt" = "updatedAt"/);
});

test("a purchase return reconciles stock, due, cash refund and audit atomically", async () => {
  const calls = {
    product: [],
    batch: [],
    item: [],
    purchase: [],
    movement: [],
    returnUpdate: [],
    payment: [],
    audit: [],
  };

  const item = {
    id: "item-a",
    purchaseId: "purchase-a",
    productId: "product-a",
    productBatchId: "batch-a",
    quantity: 10,
    returnedQuantity: 0,
    costPrice: 10,
    product: { id: "product-a", quantity: 10 },
    productBatch: { id: "batch-a", batchNo: "BATCH-A", quantity: 10 },
  };
  const purchase = {
    id: "purchase-a",
    companyId: "company-a",
    referenceNo: "PUR-001",
    supplierId: "supplier-a",
    warehouseId: "warehouse-a",
    storeId: "store-a",
    status: "RECEIVED",
    totalAmount: 100,
    originalTotalAmount: null,
    netTotalAmount: 100,
    returnCreditTotal: 0,
    paidAmount: 80,
    dueAmount: 20,
    updatedAt: new Date("2026-07-23T00:00:00Z"),
    items: [item],
    payments: [],
  };
  const returnRow = {
    id: "return-a",
    companyId: "company-a",
    returnNo: "PR-001",
    status: "APPROVED",
    quantity: 5,
    productId: "product-a",
    productBatchId: "batch-a",
    purchase,
    purchaseItem: item,
    product: item.product,
    completedBy: null,
    payments: [],
  };

  let findCount = 0;
  const tx = {
    purchaseReturn: {
      findFirst: async ({ where }) => {
        if (where.requestId) return null;
        findCount += 1;
        return returnRow;
      },
      update: async (query) => {
        calls.returnUpdate.push(query);
        return { ...returnRow, ...query.data };
      },
      findUnique: async () => ({
        ...returnRow,
        status: "COMPLETED",
        refundAmount: 50,
        dueCreditAmount: 20,
        cashRefundAmount: 30,
      }),
    },
    productBatch: {
      findFirst: async () => ({
        id: "batch-a",
        batchNo: "BATCH-A",
        quantity: 10,
      }),
      updateMany: async (query) => {
        calls.batch.push(query);
        return { count: 1 };
      },
    },
    product: {
      updateMany: async (query) => {
        calls.product.push(query);
        return { count: 1 };
      },
    },
    purchaseItem: {
      updateMany: async (query) => {
        calls.item.push(query);
        return { count: 1 };
      },
    },
    purchase: {
      updateMany: async (query) => {
        calls.purchase.push(query);
        return { count: 1 };
      },
    },
    stockMovement: {
      create: async (query) => calls.movement.push(query),
    },
    payment: {
      create: async (query) => calls.payment.push(query),
    },
    auditLog: {
      create: async (query) => calls.audit.push(query),
    },
  };
  const prismaMock = {
    $transaction: async (work, options) => {
      assert.equal(options.isolationLevel, "Serializable");
      return work(tx);
    },
    purchaseReturn: { findFirst: async () => null },
  };
  const service = loadService(prismaMock);

  const result = await service.completePurchaseReturn({
    companyId: "company-a",
    userId: "user-a",
    returnId: "return-a",
    requestId: "purchase-return-request-001",
    refundMethod: "BANK",
  });

  assert.equal(findCount, 1);
  assert.equal(result.duplicate, false);
  assert.deepEqual(calls.product[0].data, { quantity: { decrement: 5 } });
  assert.deepEqual(calls.batch[0].data, { quantity: { decrement: 5 } });
  assert.deepEqual(calls.item[0].data.returnedQuantity, { increment: 5 });
  assert.equal(calls.movement[0].data.type, "RETURN_OUT");
  assert.equal(calls.purchase[0].data.netTotalAmount, 50);
  assert.equal(calls.purchase[0].data.paidAmount, 50);
  assert.equal(calls.purchase[0].data.dueAmount, 0);
  assert.equal(calls.purchase[0].data.status, "PARTIALLY_RETURNED");
  assert.equal(calls.returnUpdate[0].data.dueCreditAmount, 20);
  assert.equal(calls.returnUpdate[0].data.cashRefundAmount, 30);
  assert.equal(calls.payment[0].data.direction, "REFUND");
  assert.equal(calls.payment[0].data.amount, 30);
  assert.equal(calls.audit.length, 1);
});

test("completed returns are protected and APIs expose atomic completion", () => {
  const controller = read(path.join(
    backendRoot,
    "src/modules/purchase/purchase.controller.js"
  ));
  const routes = read(path.join(
    backendRoot,
    "src/modules/purchase/purchase.routes.js"
  ));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));

  assert.match(controller, /A completed purchase return cannot be edited/);
  assert.match(controller, /A completed purchase return cannot be deleted/);
  assert.match(controller, /completePurchaseReturnOperation/);
  assert.match(controller, /inventoryLockedStatuses/);
  assert.match(controller, /purchaseReturnId: null/);
  assert.match(controller, /returnLifecycleLocked/);
  assert.match(controller, /Supplier and purchase reference cannot change/);
  assert.match(routes, /"\/returns\/:id\/complete"/);
  assert.match(routes, /permission\("purchases\.update"\)/);
  assert.match(docs, /\/purchases\/returns\/\{id\}\/complete/);
});

test("dashboard, reports and backups use completed net purchase return values", () => {
  const dashboard = read(path.join(
    backendRoot,
    "src/modules/dashboard/dashboard.controller.js"
  ));
  const report = read(path.join(
    backendRoot,
    "src/modules/report/report.controller.js"
  ));
  const backup = read(path.join(
    backendRoot,
    "src/modules/backup/backup.controller.js"
  ));

  assert.match(dashboard, /status:\s*"COMPLETED"/);
  assert.match(dashboard, /completedAt:\s*\{ gte:/);
  assert.match(dashboard, /item\.completedAt \|\| item\.updatedAt/);
  assert.match(dashboard, /purchase\.netTotalAmount \?\? purchase\.totalAmount/);
  assert.match(report, /item\.returnedQuantity/);
  assert.match(report, /purchase\.netTotalAmount \?\? purchase\.totalAmount/);
  assert.match(backup, /returnOperations:/);
  assert.match(backup, /include: \{ payments: true \}/);
});

test("frontend selects exact purchase lines and provides reconciliation inputs", () => {
  const page = read(path.join(
    frontendRoot,
    "frontend/src/pages/purchase/PurchasesReturn.jsx"
  ));
  const hook = read(path.join(
    frontendRoot,
    "frontend/src/pages/purchase/logic/usePurchasesReturn.js"
  ));
  const service = read(path.join(frontendRoot, "frontend/src/services/purchaseService.js"));

  assert.match(page, /Purchase Product Line/);
  assert.match(page, /returnableQuantity/);
  assert.match(page, /Complete & Reconcile/);
  assert.match(page, /Supplier Refund Method/);
  assert.match(hook, /requestId/);
  assert.match(hook, /loadOptions\(\{ silent: true \}\)/);
  assert.match(service, /returns\/\$\{id\}\/complete/);
});


test("legacy purchase returns require and validate an explicit received purchase link", () => {
  const service = read(servicePath);
  const controller = read(path.join(
    backendRoot,
    "src/modules/purchase/purchase.controller.js"
  ));
  const page = read(path.join(
    frontendRoot,
    "frontend/src/pages/purchase/PurchasesReturn.jsx"
  ));
  const hook = read(path.join(
    frontendRoot,
    "frontend/src/pages/purchase/logic/usePurchasesReturn.js"
  ));

  assert.match(service, /resolvePurchaseLink/);
  assert.match(service, /legacy return must be linked to a received purchase and product line/i);
  assert.match(service, /selected purchase supplier does not match/i);
  assert.match(service, /selected purchase product does not match/i);
  assert.match(controller, /purchaseId: req\.body\?\.purchaseId/);
  assert.match(controller, /purchaseItemId: req\.body\?\.purchaseItemId/);
  assert.match(controller, /productBatchId: req\.body\?\.productBatchId/);
  assert.match(page, /Link Received Purchase/);
  assert.match(page, /Link Purchase Product Line/);
  assert.match(page, /needsPurchaseLink/);
  assert.match(page, /Inventory Batch for Return/);
  assert.match(page, /needsBatchLink/);
  assert.match(hook, /Link this legacy return to a received purchase and product line/);
  assert.match(hook, /Select an available inventory batch for this legacy return/);
  assert.match(page, /raw\?\.productBatch\?\.id/);
  assert.match(page, /raw\?\.purchaseItem\?\.productBatchId/);
  assert.match(page, /linkedProductBatch/);
  assert.match(hook, /\.\.\.\(purchaseId && \{ purchaseId \}\)/);
  assert.match(hook, /\.\.\.\(productBatchId && \{ productBatchId \}\)/);
});


test("legacy purchase return link resolver accepts only matching company purchase lines", async () => {
  const service = loadService({});
  const purchase = {
    id: "purchase-a",
    companyId: "company-a",
    supplierId: "supplier-a",
    status: "RECEIVED",
    items: [
      {
        id: "item-a",
        purchaseId: "purchase-a",
        productId: "product-a",
        quantity: 4,
        returnedQuantity: 0,
        product: { id: "product-a", quantity: 4 },
        productBatch: { id: "batch-a", quantity: 4 },
      },
    ],
    payments: [],
  };
  const tx = {
    purchase: {
      findFirst: async ({ where }) => {
        assert.equal(where.id, "purchase-a");
        assert.equal(where.companyId, "company-a");
        return purchase;
      },
    },
  };

  const linked = await service.__private.resolvePurchaseLink(tx, {
    companyId: "company-a",
    returnRow: {
      purchase: null,
      purchaseItem: null,
      supplierId: "supplier-a",
      productId: "product-a",
    },
    purchaseId: "purchase-a",
    purchaseItemId: "item-a",
  });

  assert.equal(linked.purchase.id, "purchase-a");
  assert.equal(linked.item.id, "item-a");

  await assert.rejects(
    service.__private.resolvePurchaseLink(tx, {
      companyId: "company-a",
      returnRow: {
        purchase: null,
        purchaseItem: null,
        supplierId: "different-supplier",
        productId: "product-a",
      },
      purchaseId: "purchase-a",
      purchaseItemId: "item-a",
    }),
    (error) => error.statusCode === 409 && /supplier does not match/i.test(error.message)
  );
});


test("legacy returns can explicitly select a valid same-location inventory batch", async () => {
  const service = loadService({});
  const calls = [];
  const tx = {
    productBatch: {
      findFirst: async ({ where }) => {
        calls.push(where);
        if (where.id === "batch-selected") {
          return {
            id: "batch-selected",
            companyId: "company-a",
            productId: "product-a",
            warehouseId: "warehouse-a",
            storeId: "store-a",
            batchNo: "LEGACY-BATCH",
            quantity: 8,
            status: true,
          };
        }
        return null;
      },
    },
  };

  const batch = await service.__private.findBatchForReturn(tx, {
    companyId: "company-a",
    purchase: {
      id: "purchase-a",
      referenceNo: "PUR-001",
      warehouseId: "warehouse-a",
      storeId: "store-a",
    },
    item: {
      id: "item-a",
      productId: "product-a",
      productBatchId: null,
      batchNo: null,
    },
    returnRow: { productBatchId: null },
    selectedProductBatchId: "batch-selected",
    quantity: 2,
  });

  assert.equal(batch.id, "batch-selected");
  assert.equal(calls.at(-1).companyId, "company-a");
  assert.equal(calls.at(-1).productId, "product-a");
  assert.equal(calls.at(-1).warehouseId, "warehouse-a");
  assert.equal(calls.at(-1).storeId, "store-a");
  assert.deepEqual(calls.at(-1).quantity, { gte: 2 });
});



test("an explicitly linked legacy batch remains valid even when old location metadata differs", async () => {
  const service = loadService({});
  const calls = [];
  const tx = {
    productBatch: {
      findFirst: async ({ where }) => {
        calls.push(where);
        if (where.id === "batch-linked") {
          return {
            id: "batch-linked",
            companyId: "company-a",
            productId: "product-a",
            warehouseId: null,
            storeId: "legacy-store",
            batchNo: "LEGACY-BATCH-PR-2026-003",
            quantity: 1,
            status: true,
          };
        }
        return null;
      },
    },
  };

  const batch = await service.__private.findBatchForReturn(tx, {
    companyId: "company-a",
    purchase: {
      id: "purchase-a",
      referenceNo: "LEGACY-PUR-PR-2026-003",
      warehouseId: "warehouse-a",
      storeId: "store-a",
    },
    item: {
      id: "item-a",
      productId: "product-a",
      productBatchId: "batch-linked",
      batchNo: "LEGACY-BATCH-PR-2026-003",
    },
    returnRow: { productBatchId: "batch-linked" },
    selectedProductBatchId: "",
    quantity: 1,
  });

  assert.equal(batch.id, "batch-linked");
  assert.deepEqual(calls[0], {
    id: "batch-linked",
    companyId: "company-a",
    productId: "product-a",
  });
});

test("legacy returns reject completion when neither original nor selected batch exists", async () => {
  const service = loadService({});
  const tx = {
    productBatch: {
      findFirst: async () => null,
    },
  };

  await assert.rejects(
    service.__private.findBatchForReturn(tx, {
      companyId: "company-a",
      purchase: {
        id: "purchase-a",
        referenceNo: "PUR-001",
        warehouseId: "warehouse-a",
        storeId: "store-a",
      },
      item: {
        id: "item-a",
        productId: "product-a",
        productBatchId: null,
        batchNo: null,
      },
      returnRow: { productBatchId: null },
      selectedProductBatchId: "",
      quantity: 1,
    }),
    (error) =>
      error.statusCode === 409 &&
      /select an available inventory batch/i.test(error.message)
  );
});
