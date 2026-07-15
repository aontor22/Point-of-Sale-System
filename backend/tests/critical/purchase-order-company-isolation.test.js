"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => ({
  supplier: {
    findFirst: async () => null,
  },
  purchaseOrder: {
    findFirst: async () => null,
    findMany: async () => [],
    count: async () => 0,
    aggregate: async () => ({ _sum: { totalAmount: null } }),
    create: async () => {
      throw new Error("create should not run");
    },
    update: async () => {
      throw new Error("update should not run");
    },
  },
  user: {
    findMany: async () => [],
    findFirst: async () => null,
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

test("purchase order creation rejects a supplier from another company", async () => {
  let receivedSupplierQuery;
  let createCalled = false;
  const prisma = makePrismaMock();

  prisma.supplier.findFirst = async (query) => {
    receivedSupplierQuery = query;
    return null;
  };
  prisma.purchaseOrder.create = async () => {
    createCalled = true;
    return null;
  };

  const { createPurchaseOrder } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchaseOrder, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      supplierId: "supplier-b",
      orderDate: "2026-07-15",
      expectedDelivery: "2026-07-20",
      totalItems: 2,
      totalAmount: 100,
    },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(createCalled, false);
  assert.deepEqual(receivedSupplierQuery.where, {
    id: "supplier-b",
    companyId: "company-a",
  });
});

test("purchase order update checks both order and supplier company scope", async () => {
  let orderQuery;
  let supplierQuery;
  let updateCalled = false;
  const prisma = makePrismaMock();

  prisma.purchaseOrder.findFirst = async (query) => {
    orderQuery = query;
    return {
      id: "order-a",
      companyId: "company-a",
      supplierId: "supplier-a",
      orderDate: new Date("2026-07-15"),
      expectedDelivery: new Date("2026-07-20"),
      totalItems: 1,
      totalAmount: 50,
      orderNo: "PO-1",
    };
  };
  prisma.supplier.findFirst = async (query) => {
    supplierQuery = query;
    return null;
  };
  prisma.purchaseOrder.update = async () => {
    updateCalled = true;
    return null;
  };

  const { updatePurchaseOrder } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(updatePurchaseOrder, {
    params: {
      id: "order-a",
    },
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      supplierId: "supplier-b",
    },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(updateCalled, false);
  assert.deepEqual(orderQuery.where, {
    id: "order-a",
    companyId: "company-a",
  });
  assert.deepEqual(supplierQuery.where, {
    id: "supplier-b",
    companyId: "company-a",
  });
});

test("purchase order creation rejects invalid amounts and delivery dates", async () => {
  const prisma = makePrismaMock();
  prisma.supplier.findFirst = async () => ({ id: "supplier-a" });

  const { createPurchaseOrder } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const amountResponse = await callController(createPurchaseOrder, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      supplierId: "supplier-a",
      orderDate: "2026-07-15",
      totalItems: -1,
      totalAmount: 100,
    },
  });

  assert.equal(amountResponse.statusCode, 400);
  assert.match(amountResponse.body.message, /cannot be negative/i);

  const dateResponse = await callController(createPurchaseOrder, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      supplierId: "supplier-a",
      orderDate: "2026-07-20",
      expectedDelivery: "2026-07-15",
      totalItems: 1,
      totalAmount: 100,
    },
  });

  assert.equal(dateResponse.statusCode, 400);
  assert.match(dateResponse.body.message, /before the order date/i);
});
