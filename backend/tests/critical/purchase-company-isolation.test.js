"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => ({
  supplier: {
    findFirst: async () => null,
  },
  product: {
    findFirst: async () => null,
  },
  store: {
    findFirst: async () => null,
  },
  warehouse: {
    findFirst: async () => null,
  },
  purchase: {
    findFirst: async () => null,
    findMany: async () => [],
    count: async () => 0,
    aggregate: async () => ({
      _sum: { netTotalAmount: null, paidAmount: null, dueAmount: null },
    }),
  },
  $transaction: async () => {
    throw new Error("transaction should not run");
  },
});

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();

  await handler(req, res, next);

  assert.equal(
    next.calls.length,
    0,
    `Unexpected controller error: ${next.calls[0]?.message || "unknown"}`
  );

  return res;
};

test("purchase creation rejects a product from another company", async () => {
  let productQuery;
  let transactionCalled = false;
  const prisma = makePrismaMock();

  prisma.supplier.findFirst = async () => ({ id: "supplier-a" });
  prisma.product.findFirst = async (query) => {
    productQuery = query;
    return null;
  };
  prisma.$transaction = async () => {
    transactionCalled = true;
  };

  const { createPurchase } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchase, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      supplierId: "supplier-a",
      productId: "product-b",
      quantity: 2,
      costPrice: 50,
      deliveryStatus: "PROCESSING",
    },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(transactionCalled, false);
  assert.deepEqual(productQuery.where, {
    id: "product-b",
    companyId: "company-a",
  });
});

test("purchase creation validates store and warehouse company scope", async () => {
  let storeQuery;
  let warehouseQuery;
  const prisma = makePrismaMock();

  prisma.supplier.findFirst = async () => ({ id: "supplier-a" });
  prisma.product.findFirst = async () => ({
    id: "product-a",
    costPrice: 10,
    price: 20,
  });
  prisma.store.findFirst = async (query) => {
    storeQuery = query;
    return { id: "store-a" };
  };
  prisma.warehouse.findFirst = async (query) => {
    warehouseQuery = query;
    return null;
  };

  const { createPurchase } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchase, {
    user: { id: "user-a", companyId: "company-a" },
    body: {
      supplierId: "supplier-a",
      productId: "product-a",
      storeId: "store-a",
      warehouseId: "warehouse-b",
      quantity: 1,
      costPrice: 10,
    },
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /warehouse was not found/i);
  assert.deepEqual(storeQuery.where, {
    id: "store-a",
    companyId: "company-a",
  });
  assert.deepEqual(warehouseQuery.where, {
    id: "warehouse-b",
    companyId: "company-a",
  });
});

test("purchase listing caps page size and returns dataset-wide summary counts", async () => {
  let findManyQuery;
  const countQueries = [];
  const prisma = makePrismaMock();

  prisma.purchase.findMany = async (query) => {
    findManyQuery = query;
    return [];
  };
  prisma.purchase.count = async (query) => {
    countQueries.push(query);
    return query.where?.dueAmount?.lte === 0 ? 2 : 5;
  };
  prisma.purchase.aggregate = async () => ({
    _sum: {
      netTotalAmount: 500,
      paidAmount: 200,
      dueAmount: 300,
    },
  });

  const { getPurchases } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(getPurchases, {
    user: { id: "user-a", companyId: "company-a" },
    query: { page: "2", limit: "500" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(findManyQuery.take, 100);
  assert.equal(findManyQuery.skip, 100);
  assert.equal(findManyQuery.where.companyId, "company-a");
  assert.equal(countQueries.length, 2);
  assert.deepEqual(res.body.data.summary, {
    totalPurchasesAmount: 500,
    paidAmount: 200,
    pendingPaymentAmount: 300,
    paidOrders: 2,
    pendingOrders: 3,
  });
  assert.deepEqual(res.body.data.pagination, {
    total: 5,
    page: 2,
    limit: 100,
    totalPages: 1,
  });
});

test("received purchases cannot change stock location", async () => {
  let transactionCalled = false;
  const prisma = makePrismaMock();

  prisma.purchase.findFirst = async () => ({
    id: "purchase-a",
    companyId: "company-a",
    supplierId: "supplier-a",
    storeId: "store-a",
    warehouseId: null,
    referenceNo: "PUR-1",
    dueDate: null,
    status: "RECEIVED",
    totalAmount: 100,
    items: [],
    payments: [],
  });
  prisma.$transaction = async () => {
    transactionCalled = true;
  };

  const { updatePurchase } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(updatePurchase, {
    params: { id: "purchase-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { storeId: "store-b" },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(transactionCalled, false);
  assert.match(res.body.message, /cannot be changed after stock/i);
});

test("received purchases cannot be deleted without a return or adjustment", async () => {
  let transactionCalled = false;
  const prisma = makePrismaMock();

  prisma.purchase.findFirst = async () => ({
    id: "purchase-a",
    status: "RECEIVED",
  });
  prisma.$transaction = async () => {
    transactionCalled = true;
  };

  const { deletePurchase } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(deletePurchase, {
    params: { id: "purchase-a" },
    user: { id: "user-a", companyId: "company-a" },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(transactionCalled, false);
  assert.match(res.body.message, /purchase return or stock adjustment/i);
});


test("partially returned purchases cannot be deleted or moved back to received", async () => {
  const prisma = makePrismaMock();
  prisma.purchase.findFirst = async () => ({
    id: "purchase-a",
    companyId: "company-a",
    supplierId: "supplier-a",
    storeId: "store-a",
    warehouseId: "warehouse-a",
    referenceNo: "PUR-1",
    dueDate: null,
    status: "PARTIALLY_RETURNED",
    totalAmount: 100,
    netTotalAmount: 50,
    items: [],
    payments: [],
  });

  const controller = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const updateRes = await callController(controller.updatePurchase, {
    params: { id: "purchase-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { deliveryStatus: "RECEIVED" },
  });
  assert.equal(updateRes.statusCode, 400);
  assert.match(updateRes.body.message, /stock-managed purchase/i);

  const deleteRes = await callController(controller.deletePurchase, {
    params: { id: "purchase-a" },
    user: { id: "user-a", companyId: "company-a" },
  });
  assert.equal(deleteRes.statusCode, 400);
  assert.match(deleteRes.body.message, /cannot be deleted/i);
});
