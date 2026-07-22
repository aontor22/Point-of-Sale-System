"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => {
  const prisma = {
    sale: {
      findFirst: async () => null,
      updateMany: async () => ({ count: 1 }),
    },
    product: {
      updateMany: async () => ({ count: 1 }),
    },
    productBatch: {
      updateMany: async () => ({ count: 1 }),
    },
    stockMovement: {
      create: async () => ({}),
    },
    payment: {
      updateMany: async () => ({ count: 1 }),
    },
    giftCard: {
      updateMany: async () => ({ count: 1 }),
    },
    coupon: {
      updateMany: async () => ({ count: 1 }),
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

const makeCompletedSale = () => ({
  id: "sale-a",
  companyId: "company-a",
  invoiceNo: "INV-001",
  status: "COMPLETED",
  storeId: "store-a",
  warehouseId: "warehouse-a",
  couponId: "coupon-a",
  giftCardId: "gift-card-a",
  giftCardAmount: 25,
  items: [
    {
      id: "item-a",
      productId: "product-a",
      productBatchId: "batch-a",
      quantity: 2,
    },
    {
      id: "item-b",
      productId: "product-b",
      productBatchId: null,
      quantity: 1,
    },
  ],
  payments: [{ id: "payment-a", status: "PAID" }],
});

test("sale return requires an auditable reason", async () => {
  const prisma = makePrismaMock();
  let transactionCalled = false;
  prisma.$transaction = async () => {
    transactionCalled = true;
  };

  const { returnSale } = loadWithPrismaMock(
    "src/modules/sale/sale.controller.js",
    prisma
  );

  const { res, next } = await callController(returnSale, {
    params: { id: "sale-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { reason: "x" },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 400);
  assert.equal(transactionCalled, false);
});

test("completed sale return atomically restores stock payments gift card and coupon", async () => {
  const prisma = makePrismaMock();
  const originalSale = makeCompletedSale();
  const received = {
    productUpdates: [],
    batchUpdates: [],
    movements: [],
  };
  let saleReadCount = 0;

  prisma.sale.findFirst = async (query) => {
    saleReadCount += 1;
    received.saleWhere = query.where;
    return saleReadCount === 1
      ? originalSale
      : {
          ...originalSale,
          status: "RETURNED",
          returnReason: "Customer returned the order",
        };
  };
  prisma.sale.updateMany = async (query) => {
    received.saleClaim = query;
    return { count: 1 };
  };
  prisma.product.updateMany = async (query) => {
    received.productUpdates.push(query);
    return { count: 1 };
  };
  prisma.productBatch.updateMany = async (query) => {
    received.batchUpdates.push(query);
    return { count: 1 };
  };
  prisma.stockMovement.create = async (query) => {
    received.movements.push(query.data);
    return {};
  };
  prisma.payment.updateMany = async (query) => {
    received.paymentUpdate = query;
    return { count: 1 };
  };
  prisma.giftCard.updateMany = async (query) => {
    received.giftCardUpdate = query;
    return { count: 1 };
  };
  prisma.coupon.updateMany = async (query) => {
    received.couponUpdate = query;
    return { count: 1 };
  };

  const { returnSale } = loadWithPrismaMock(
    "src/modules/sale/sale.controller.js",
    prisma
  );

  const { res, next } = await callController(returnSale, {
    params: { id: "sale-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { reason: "Customer returned the order" },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.sale.status, "RETURNED");
  assert.deepEqual(received.saleWhere, { id: "sale-a", companyId: "company-a" });
  assert.deepEqual(received.saleClaim.where, {
    id: "sale-a",
    companyId: "company-a",
    status: "COMPLETED",
  });
  assert.equal(received.saleClaim.data.returnedById, "user-a");
  assert.equal(received.productUpdates.length, 2);
  assert.deepEqual(received.productUpdates[0].data, { quantity: { increment: 2 } });
  assert.equal(received.batchUpdates.length, 1);
  assert.deepEqual(received.batchUpdates[0].where, {
    id: "batch-a",
    productId: "product-a",
    companyId: "company-a",
  });
  assert.equal(received.movements.length, 2);
  assert.ok(received.movements.every((movement) => movement.type === "RETURN_IN"));
  assert.deepEqual(received.paymentUpdate.data, { status: "REFUNDED" });
  assert.deepEqual(received.giftCardUpdate.data, {
    balance: { increment: 25 },
    status: true,
  });
  assert.deepEqual(received.couponUpdate.data, { usedCount: { decrement: 1 } });
});

test("duplicate sale return is rejected before inventory changes", async () => {
  const prisma = makePrismaMock();
  let productUpdated = false;

  prisma.sale.findFirst = async () => ({
    ...makeCompletedSale(),
    status: "RETURNED",
  });
  prisma.product.updateMany = async () => {
    productUpdated = true;
    return { count: 1 };
  };

  const { returnSale } = loadWithPrismaMock(
    "src/modules/sale/sale.controller.js",
    prisma
  );

  const { next } = await callController(returnSale, {
    params: { id: "sale-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { reason: "Duplicate return attempt" },
  });

  assert.equal(next.calls.length, 1);
  assert.equal(next.calls[0].statusCode, 409);
  assert.equal(productUpdated, false);
});

test("generic status endpoint cannot bypass protected sale returns", async () => {
  const prisma = makePrismaMock();
  let saleRead = false;
  prisma.sale.findFirst = async () => {
    saleRead = true;
    return makeCompletedSale();
  };

  const { updateSaleStatus } = loadWithPrismaMock(
    "src/modules/sale/sale.controller.js",
    prisma
  );

  const { res, next } = await callController(updateSaleStatus, {
    params: { id: "sale-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { status: "RETURNED" },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 400);
  assert.equal(saleRead, false);
});

test("completed sales cannot be cancelled through a text-only status change", async () => {
  const prisma = makePrismaMock();
  let updateCalled = false;
  prisma.sale.findFirst = async () => makeCompletedSale();
  prisma.sale.updateMany = async () => {
    updateCalled = true;
    return { count: 1 };
  };

  const { updateSaleStatus } = loadWithPrismaMock(
    "src/modules/sale/sale.controller.js",
    prisma
  );

  const { res, next } = await callController(updateSaleStatus, {
    params: { id: "sale-a" },
    user: { id: "user-a", companyId: "company-a" },
    body: { status: "CANCELLED" },
  });

  assert.equal(next.calls.length, 0);
  assert.equal(res.statusCode, 409);
  assert.equal(updateCalled, false);
});
