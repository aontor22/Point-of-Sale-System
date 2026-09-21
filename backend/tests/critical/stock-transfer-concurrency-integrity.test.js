"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const projectRoot = path.resolve(__dirname, "../../..");
const backendRoot = path.join(projectRoot, "backend");
const productControllerPath = path.join(
  backendRoot,
  "src/modules/product/product.controller.js"
);

const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

const loadStockController = (prisma) => {
  delete require.cache[productControllerPath];
  require.cache[productControllerPath] = {
    id: productControllerPath,
    filename: productControllerPath,
    loaded: true,
    exports: {
      createProduct: async () => {},
      deleteProduct: async () => {},
    },
    children: [],
    paths: [],
  };

  return loadWithPrismaMock("src/modules/stock/stock.controller.js", prisma);
};

const controllerSource = read(
  "backend/src/modules/stock/stock.controller.js"
);
const transferHookSource = read(
  "frontend/src/pages/stock/logic/useStockTransfer.js"
);
const transferPageSource = read("frontend/src/pages/stock/StockTransfer.jsx");

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();
  await handler(req, res, next);
  return { res, next };
};

test("Manage Stock derives quantity delta inside a Serializable retryable transaction", () => {
  assert.match(controllerSource, /async function runStockSerializable/);
  assert.match(controllerSource, /isolationLevel:\s*"Serializable"/);
  assert.match(controllerSource, /error\?\.code !== "P2034"/);
  assert.match(
    controllerSource,
    /runStockSerializable\(async \(tx\) => \{[\s\S]*tx\.product\.findFirst[\s\S]*const delta = targetQuantity - Number\(existing\.quantity/
  );
  assert.doesNotMatch(
    controllerSource,
    /const existing = await prisma\.product\.findFirst\([\s\S]{0,500}const product = await runStockSerializable/
  );
});

test("Stock Transfer uses transfer tables, exact batches and paired movements", () => {
  const transferListBlock = controllerSource.slice(
    controllerSource.indexOf("const getStockTransfers"),
    controllerSource.indexOf("const createStockTransfer")
  );
  assert.match(transferListBlock, /prisma\.stockTransfer\.findMany/);
  assert.doesNotMatch(transferListBlock, /prisma\.product\.findMany/);
  assert.match(controllerSource, /productBatchId/);
  assert.match(controllerSource, /quantity:\s*\{ gte: normalizedQuantity \}/);
  assert.match(controllerSource, /type:\s*"TRANSFER_OUT"/);
  assert.match(controllerSource, /type:\s*"TRANSFER_IN"/);
  assert.match(controllerSource, /tx\.stockTransfer\.create/);
  assert.match(controllerSource, /Posted stock transfers are immutable/);
  assert.doesNotMatch(
    controllerSource,
    /const updateStockTransfer\s*=\s*updateStockAdjustment/
  );
  assert.doesNotMatch(
    controllerSource,
    /const deleteStockTransfer\s*=\s*deleteStockAdjustment/
  );
});

test("frontend selects an exact source batch and no longer exposes fake import/edit/delete", () => {
  assert.match(transferHookSource, /getStockAdjustmentOptions/);
  assert.match(transferHookSource, /name:\s*"productBatchId"/);
  assert.match(transferHookSource, /fromWarehouseId/);
  assert.match(transferHookSource, /toWarehouseId/);
  assert.match(transferHookSource, /Transfer quantity exceeds source batch stock/);
  assert.doesNotMatch(transferHookSource, /updateStockTransfer/);
  assert.doesNotMatch(transferHookSource, /deleteStockTransfer/);
  assert.doesNotMatch(transferHookSource, /File selected successfully/);
  assert.doesNotMatch(transferPageSource, /Import Transfer/);
  assert.doesNotMatch(transferPageSource, /> Edit</);
  assert.doesNotMatch(transferPageSource, /> Delete</);
});

test("creating a transfer moves batch stock without changing aggregate product quantity", async () => {
  const calls = {
    transactionOptions: null,
    sourceUpdates: [],
    destinationCreates: [],
    movementCreates: [],
    productUpdates: [],
  };

  const sourceBatch = {
    id: "batch-source",
    companyId: "company-a",
    productId: "product-a",
    warehouseId: "warehouse-a",
    storeId: null,
    batchNo: "BATCH-A",
    quantity: 10,
    costPrice: 5,
    sellingPrice: 8,
    manufacturedDate: null,
    expiryDate: null,
    status: true,
    product: { id: "product-a", status: true },
    warehouse: { id: "warehouse-a", name: "Warehouse A", status: true },
  };

  const prisma = {
    product: {
      update: async (query) => {
        calls.productUpdates.push(query);
        return {};
      },
    },
    productBatch: {
      findFirst: async (query) => {
        if (query.where?.id === "batch-source") return sourceBatch;
        return null;
      },
      updateMany: async (query) => {
        calls.sourceUpdates.push(query);
        return { count: 1 };
      },
      create: async (query) => {
        calls.destinationCreates.push(query);
        return { id: "batch-destination", ...query.data };
      },
    },
    warehouse: {
      findFirst: async () => ({ id: "warehouse-b", name: "Warehouse B" }),
    },
    stockTransfer: {
      findFirst: async () => null,
      create: async (query) => ({
        id: "transfer-a",
        ...query.data,
        fromWarehouse: { id: "warehouse-a", name: "Warehouse A" },
        toWarehouse: { id: "warehouse-b", name: "Warehouse B" },
        createdBy: null,
        items: [
          {
            id: "item-a",
            productId: "product-a",
            productBatchId: "batch-source",
            quantity: 3,
            product: { id: "product-a", name: "Product A", sku: "SKU-A" },
            productBatch: sourceBatch,
          },
        ],
      }),
    },
    stockMovement: {
      createMany: async (query) => {
        calls.movementCreates.push(query);
        return { count: query.data.length };
      },
    },
  };
  prisma.$transaction = async (callback, options) => {
    calls.transactionOptions = options;
    return callback(prisma);
  };

  const { createStockTransfer } = loadStockController(prisma);
  const { res, next } = await callController(createStockTransfer, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      productId: "product-a",
      productBatchId: "batch-source",
      fromWarehouseId: "warehouse-a",
      toWarehouseId: "warehouse-b",
      quantity: 3,
      referenceNo: "TRF-TEST-001",
      date: "2026-07-28",
    },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 201);
  assert.equal(calls.transactionOptions.isolationLevel, "Serializable");
  assert.equal(calls.sourceUpdates.length, 1);
  assert.equal(
    calls.sourceUpdates[0].data.quantity.decrement,
    3,
    "source batch should be decremented"
  );
  assert.equal(calls.destinationCreates.length, 1);
  assert.equal(calls.destinationCreates[0].data.quantity, 3);
  assert.equal(calls.movementCreates.length, 1);
  assert.deepEqual(
    calls.movementCreates[0].data.map((row) => row.type),
    ["TRANSFER_OUT", "TRANSFER_IN"]
  );
  assert.equal(calls.productUpdates.length, 0);
});
