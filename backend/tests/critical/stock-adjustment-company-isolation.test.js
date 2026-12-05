"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => {
  const prisma = {
    product: {
      findFirst: async () => null,
      findMany: async () => [],
      update: async () => ({}),
      updateMany: async () => ({ count: 1 }),
    },
    productBatch: {
      findFirst: async () => null,
      findMany: async () => [],
      count: async () => 0,
      update: async () => ({}),
      updateMany: async () => ({ count: 1 }),
    },
    warehouse: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    store: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    user: {
      findMany: async () => [],
    },
    stockAdjustment: {
      findFirst: async () => null,
      findMany: async () => [],
      count: async () => 0,
      groupBy: async () => [],
      create: async () => ({}),
      update: async () => ({}),
      delete: async () => ({}),
    },
    stockMovement: {
      create: async () => ({}),
    },
  };

  prisma.$transaction = async (callback) => callback(prisma);
  return prisma;
};

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();
  await handler(req, res, next);
  return { res, next };
};

test("stock adjustment options are fully company scoped", async () => {
  const prisma = makePrismaMock();
  const received = {};

  prisma.product.findMany = async (query) => {
    received.products = query.where;
    return [];
  };
  prisma.productBatch.findMany = async (query) => {
    received.batches = query.where;
    return [];
  };
  prisma.warehouse.findMany = async (query) => {
    received.warehouses = query.where;
    return [];
  };
  prisma.store.findMany = async (query) => {
    received.stores = query.where;
    return [];
  };

  const { getStockAdjustmentOptions } = loadWithPrismaMock(
    "src/modules/stock/stock.controller.js",
    prisma
  );

  const { res, next } = await callController(getStockAdjustmentOptions, {
    user: { companyId: "company-a", roleType: "MANAGER", role: { companyId: "company-a", status: true, permissions: [{ permission: { key: "stock.adjustments.create" } }] } },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(received.products, { companyId: "company-a", status: true });
  assert.deepEqual(received.batches, { companyId: "company-a", status: true });
  assert.deepEqual(received.warehouses, { companyId: "company-a", status: true });
  assert.deepEqual(received.stores, { companyId: "company-a", status: true });
});

test("creation rejects a product outside the authenticated company", async () => {
  const prisma = makePrismaMock();
  let receivedProductWhere;

  prisma.product.findFirst = async (query) => {
    receivedProductWhere = query.where;
    return null;
  };

  const { createStockAdjustment } = loadWithPrismaMock(
    "src/modules/stock/stock.controller.js",
    prisma
  );

  const { next } = await callController(createStockAdjustment, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      productId: "product-b",
      quantity: 2,
      type: "INCREASE",
      date: "2026-07-16",
    },
  });

  assert.equal(next.calls.length, 1);
  assert.equal(next.calls[0].statusCode, 404);
  assert.deepEqual(receivedProductWhere, {
    id: "product-b",
    companyId: "company-a",
    status: true,
  });
});

test("creation rejects a batch that does not belong to the selected product", async () => {
  const prisma = makePrismaMock();
  let receivedBatchWhere;

  prisma.product.findFirst = async () => ({
    id: "product-a",
    companyId: "company-a",
    quantity: 10,
    status: true,
    warehouseId: null,
    storeId: null,
  });
  prisma.productBatch.findFirst = async (query) => {
    receivedBatchWhere = query.where;
    return null;
  };

  const { createStockAdjustment } = loadWithPrismaMock(
    "src/modules/stock/stock.controller.js",
    prisma
  );

  const { next } = await callController(createStockAdjustment, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      productId: "product-a",
      productBatchId: "batch-b",
      quantity: 2,
      type: "DECREASE",
      date: "2026-07-16",
    },
  });

  assert.equal(next.calls.length, 1);
  assert.equal(next.calls[0].statusCode, 400);
  assert.deepEqual(receivedBatchWhere, {
    id: "batch-b",
    companyId: "company-a",
    productId: "product-a",
    status: true,
  });
});

test("decrease blocks when product stock is insufficient", async () => {
  const prisma = makePrismaMock();
  let productUpdateCalled = false;
  let movementCalled = false;

  prisma.product.findFirst = async () => ({
    id: "product-a",
    companyId: "company-a",
    quantity: 2,
    status: true,
    warehouseId: null,
    storeId: null,
  });
  prisma.stockAdjustment.create = async ({ data }) => ({
    id: "adjustment-a",
    ...data,
    product: { id: "product-a", name: "Product A", sku: "SKU-A" },
    productBatch: null,
  });
  prisma.product.updateMany = async () => {
    productUpdateCalled = true;
    return { count: 0 };
  };
  prisma.stockMovement.create = async () => {
    movementCalled = true;
    return {};
  };

  const { createStockAdjustment } = loadWithPrismaMock(
    "src/modules/stock/stock.controller.js",
    prisma
  );

  const { next } = await callController(createStockAdjustment, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      productId: "product-a",
      quantity: 3,
      type: "DECREASE",
      date: "2026-07-16",
    },
  });

  assert.equal(next.calls.length, 1);
  assert.equal(next.calls[0].statusCode, 409);
  assert.equal(productUpdateCalled, true);
  assert.equal(movementCalled, false);
});

test("deleting an increase reverses stock and deletes only the adjustment", async () => {
  const prisma = makePrismaMock();
  const productUpdates = [];
  const movements = [];
  const deletedAdjustments = [];

  const adjustment = {
    id: "adjustment-a",
    companyId: "company-a",
    productId: "product-a",
    productBatchId: null,
    warehouseId: null,
    storeId: null,
    type: "INCREASE",
    quantity: 3,
  };

  prisma.stockAdjustment.findFirst = async () => adjustment;
  prisma.product.findFirst = async () => ({
    id: "product-a",
    companyId: "company-a",
    quantity: 10,
    status: false,
    warehouseId: null,
    storeId: null,
  });
  prisma.product.updateMany = async (query) => {
    productUpdates.push(query);
    return { count: 1 };
  };
  prisma.stockMovement.create = async (query) => {
    movements.push(query);
    return {};
  };
  prisma.stockAdjustment.delete = async (query) => {
    deletedAdjustments.push(query);
    return adjustment;
  };

  const { deleteStockAdjustment } = loadWithPrismaMock(
    "src/modules/stock/stock.controller.js",
    prisma
  );

  const { res, next } = await callController(deleteStockAdjustment, {
    params: { id: "adjustment-a" },
    user: { id: "user-a", companyId: "company-a" },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 200);
  assert.equal(productUpdates.length, 1);
  assert.deepEqual(productUpdates[0].where, {
    id: "product-a",
    companyId: "company-a",
    quantity: { gte: 3 },
  });
  assert.deepEqual(productUpdates[0].data.quantity, { decrement: 3 });
  assert.equal(movements.length, 1);
  assert.equal(movements[0].data.type, "ADJUSTMENT_OUT");
  assert.deepEqual(deletedAdjustments, [{ where: { id: "adjustment-a" } }]);
  assert.match(res.body.message, /reversed and deleted/i);
});
