"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const backendRoot = path.resolve(__dirname, "../..");
const productControllerPath = path.join(
  backendRoot,
  "src/modules/product/product.controller.js"
);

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

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();
  await handler(req, res, next);
  return { res, next };
};

test("Manage Stock quantity change reconstructs one batch and posts an adjustment", async () => {
  const calls = {
    batchCreates: [],
    adjustments: [],
    movements: [],
    productUpdates: [],
  };

  const product = {
    id: "product-a",
    companyId: "company-a",
    name: "Product A",
    sku: "SKU-A",
    categoryId: "category-a",
    warehouseId: "warehouse-a",
    storeId: "store-a",
    quantity: 10,
    costPrice: 5,
    price: 8,
    status: true,
  };

  const prisma = {
    product: {
      findFirst: async (query) => {
        if (query.where?.NOT) return null;
        return product;
      },
      update: async (query) => {
        calls.productUpdates.push(query);
        return {
          ...product,
          quantity:
            query.data?.quantity?.increment != null
              ? product.quantity + query.data.quantity.increment
              : product.quantity,
          ...query.data,
          batches: [],
        };
      },
      updateMany: async () => ({ count: 1 }),
    },
    productBatch: {
      findMany: async () => [],
      findFirst: async (query) =>
        query.where?.id === "batch-a"
          ? {
              id: "batch-a",
              companyId: "company-a",
              productId: "product-a",
              warehouseId: "warehouse-a",
              storeId: "store-a",
              quantity: 10,
              status: true,
            }
          : null,
      count: async () => 0,
      create: async (query) => {
        calls.batchCreates.push(query);
        return { id: "batch-a", ...query.data };
      },
      update: async (query) => ({ id: "batch-a", quantity: 12, ...query.data }),
      updateMany: async () => ({ count: 1 }),
    },
    stockAdjustment: {
      create: async (query) => {
        calls.adjustments.push(query);
        return { id: "adjustment-a", ...query.data };
      },
    },
    stockMovement: {
      findMany: async () => [],
      create: async (query) => {
        calls.movements.push(query);
        return { id: `movement-${calls.movements.length}`, ...query.data };
      },
    },
    category: {
      findFirst: async () => ({ id: "category-a" }),
    },
    warehouse: {
      findFirst: async () => ({ id: "warehouse-a", name: "Warehouse" }),
    },
    store: {
      findFirst: async () => ({ id: "store-a", name: "Store" }),
    },
  };
  prisma.$transaction = async (callback) => callback(prisma);

  const { updateManageStock } = loadStockController(prisma);
  const { res, next } = await callController(updateManageStock, {
    params: { id: "product-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: {
      name: "Product A",
      sku: "SKU-A",
      categoryId: "category-a",
      warehouseId: "warehouse-a",
      storeId: "store-a",
      quantity: 12,
      costPrice: 5,
      price: 8,
    },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 200);
  assert.equal(calls.batchCreates.length, 1);
  assert.equal(calls.batchCreates[0].data.quantity, 10);
  assert.equal(calls.adjustments.length, 1);
  assert.equal(calls.adjustments[0].data.quantity, 2);
  assert.equal(calls.adjustments[0].data.type, "INCREASE");
  assert.ok(
    calls.movements.some(
      (entry) =>
        entry.data.quantity === 10 && entry.data.type === "ADJUSTMENT_IN"
    )
  );
  assert.ok(calls.movements.some((entry) => entry.data.quantity === 2));
  assert.equal(
    calls.productUpdates.at(-1).data.price,
    8,
    "Manage Stock should persist selling-price edits"
  );
});

test("Stock Valuation revaluation changes cost without quantity and writes audit metadata", async () => {
  const calls = { productUpdates: [], batchUpdates: [], movements: [] };
  const product = {
    id: "product-a",
    companyId: "company-a",
    quantity: 7,
    costPrice: 10,
    price: 15,
    warehouseId: "warehouse-a",
    storeId: "store-a",
  };

  const prisma = {
    product: {
      findFirst: async () => product,
      update: async (query) => {
        calls.productUpdates.push(query);
        return { ...product, costPrice: query.data.costPrice, batches: [] };
      },
    },
    productBatch: {
      updateMany: async (query) => {
        calls.batchUpdates.push(query);
        return { count: 1 };
      },
    },
    stockMovement: {
      findFirst: async () => null,
      create: async (query) => {
        calls.movements.push(query);
        return { id: "movement-a", ...query.data };
      },
    },
  };
  prisma.$transaction = async (callback) => callback(prisma);

  const { revalueStockValuation } = loadStockController(prisma);
  const { res, next } = await callController(revalueStockValuation, {
    params: { id: "product-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: {
      costPrice: 12,
      reason: "Supplier cost correction",
      requestId: "request-a",
    },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 200);
  assert.equal(calls.productUpdates[0].data.costPrice, 12);
  assert.equal(calls.batchUpdates[0].data.costPrice, 12);
  assert.equal(calls.movements[0].data.quantity, 0);
  const audit = JSON.parse(calls.movements[0].data.note);
  assert.equal(audit.action, "STOCK_REVALUATION");
  assert.equal(audit.oldCostPrice, 10);
  assert.equal(audit.newCostPrice, 12);
  assert.equal(audit.inventoryQuantity, 7);
});
