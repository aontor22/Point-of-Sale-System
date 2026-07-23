"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePurchase = (overrides = {}) => ({
  id: "purchase-a",
  companyId: "company-a",
  referenceNo: "PUR-001",
  supplierId: "supplier-a",
  status: "RECEIVED",
  createdAt: new Date("2026-07-20T10:00:00Z"),
  items: [
    {
      id: "item-a",
      purchaseId: "purchase-a",
      productId: "product-a",
      productBatchId: "batch-a",
      batchNo: "BATCH-A",
      quantity: 10,
      returnedQuantity: 0,
      costPrice: 25,
      product: { id: "product-a", name: "Product A" },
      productBatch: { id: "batch-a", batchNo: "BATCH-A" },
    },
  ],
  ...overrides,
});

const makePrismaMock = () => ({
  purchase: {
    findFirst: async () => null,
  },
  purchaseReturn: {
    findFirst: async () => null,
    findMany: async () => [],
    count: async () => 0,
    aggregate: async () => ({
      _sum: { quantity: null, refundAmount: null },
    }),
    create: async () => {
      throw new Error("create should not run");
    },
    update: async () => {
      throw new Error("update should not run");
    },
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

const validBody = () => ({
  returnNo: "PR-001",
  purchaseId: "purchase-a",
  purchaseItemId: "item-a",
  supplierId: "supplier-a",
  productId: "product-a",
  returnDate: "2026-07-20",
  quantity: 2,
  refundAmount: 999999,
  reason: "Defective Units",
  status: "PENDING",
});

test("purchase return creation requires a company-scoped received purchase", async () => {
  let purchaseQuery;
  let createCalled = false;
  const prisma = makePrismaMock();

  prisma.purchase.findFirst = async (query) => {
    purchaseQuery = query;
    return null;
  };
  prisma.purchaseReturn.create = async () => {
    createCalled = true;
    return null;
  };

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: validBody(),
  });

  assert.equal(res.statusCode, 400);
  assert.equal(createCalled, false);
  assert.equal(purchaseQuery.where.companyId, "company-a");
  assert.equal(purchaseQuery.where.id, "purchase-a");
  assert.match(res.body.message, /not found in your company/i);
});

test("purchase return rejects supplier and product lines that do not match the purchase", async () => {
  const prisma = makePrismaMock();
  prisma.purchase.findFirst = async () => makePurchase();

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const supplierResponse = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: { ...validBody(), supplierId: "supplier-other" },
  });
  assert.equal(supplierResponse.statusCode, 400);
  assert.match(supplierResponse.body.message, /does not match/i);

  const itemResponse = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: { ...validBody(), purchaseItemId: "item-other", productId: "product-other" },
  });
  assert.equal(itemResponse.statusCode, 400);
  assert.match(itemResponse.body.message, /valid product line/i);
});

test("purchase return validates quantity/date and calculates credit from server cost", async () => {
  const prisma = makePrismaMock();
  prisma.purchase.findFirst = async () => makePurchase();

  let createdData;
  prisma.purchaseReturn.create = async ({ data }) => {
    createdData = data;
    return {
      id: "return-a",
      ...data,
      supplier: { name: "Supplier A" },
      product: { name: "Product A" },
      purchase: { referenceNo: "PUR-001" },
      completedBy: null,
      payments: [],
    };
  };

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const quantityResponse = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: { ...validBody(), quantity: 11 },
  });
  assert.equal(quantityResponse.statusCode, 400);
  assert.match(quantityResponse.body.message, /10 item\(s\) remain returnable/i);

  const dateResponse = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: { ...validBody(), returnDate: "2026-07-19" },
  });
  assert.equal(dateResponse.statusCode, 400);
  assert.match(dateResponse.body.message, /before the purchase date/i);

  const validResponse = await callController(createPurchaseReturn, {
    user: { id: "user-a", companyId: "company-a" },
    body: validBody(),
  });
  assert.equal(validResponse.statusCode, 201);
  assert.equal(createdData.unitCost, 25);
  assert.equal(createdData.refundAmount, 50);
  assert.equal(createdData.returnSubtotal, 50);
  assert.notEqual(createdData.refundAmount, validBody().refundAmount);
});

test("completed purchase returns are immutable", async () => {
  const prisma = makePrismaMock();
  let updateCalled = false;
  prisma.purchaseReturn.findFirst = async () => ({
    id: "return-a",
    companyId: "company-a",
    status: "COMPLETED",
  });
  prisma.purchaseReturn.update = async () => {
    updateCalled = true;
  };

  const { updatePurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(updatePurchaseReturn, {
    params: { id: "return-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: validBody(),
  });

  assert.equal(res.statusCode, 409);
  assert.equal(updateCalled, false);
  assert.match(res.body.message, /cannot be edited/i);
});

test("purchase return listing is company-scoped, capped and summarizes completed values only", async () => {
  const findManyQueries = [];
  let aggregateQuery;
  const prisma = makePrismaMock();

  prisma.purchaseReturn.findMany = async (query) => {
    findManyQueries.push(query);
    return [];
  };
  prisma.purchaseReturn.aggregate = async (query) => {
    aggregateQuery = query;
    return { _sum: { quantity: 4, refundAmount: 100 } };
  };

  const { getPurchaseReturns } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(getPurchaseReturns, {
    user: { id: "user-a", companyId: "company-a" },
    query: { page: "2", limit: "500", status: "PENDING" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(findManyQueries[0].take, 100);
  assert.equal(findManyQueries[0].skip, 100);
  assert.deepEqual(findManyQueries[0].where, {
    companyId: "company-a",
    status: "PENDING",
  });
  assert.deepEqual(aggregateQuery.where, {
    AND: [
      { companyId: "company-a", status: "PENDING" },
      { status: "COMPLETED" },
    ],
  });
  assert.equal(res.body.data.summary.totalItemsReturned, 4);
  assert.equal(res.body.data.summary.totalRefund, 100);
  assert.equal(res.body.data.pagination.page, 2);
  assert.equal(res.body.data.pagination.limit, 100);
});
