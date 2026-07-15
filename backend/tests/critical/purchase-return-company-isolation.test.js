"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => ({
  purchaseOrder: {
    findFirst: async () => null,
  },
  supplier: {
    findFirst: async () => null,
  },
  product: {
    findFirst: async () => null,
  },
  purchaseReturn: {
    findFirst: async () => null,
    findMany: async () => [],
    count: async () => 0,
    aggregate: async () => ({
      _sum: {
        quantity: null,
        refundAmount: null,
      },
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
  purchaseOrderNo: "PO-001",
  supplierId: "supplier-a",
  productId: "product-a",
  returnDate: "2026-07-20",
  quantity: 2,
  refundAmount: 100,
  reason: "Defective Units",
  status: "PENDING",
});

test("purchase return creation requires a company-scoped purchase order", async () => {
  let purchaseOrderQuery;
  let createCalled = false;
  const prisma = makePrismaMock();

  prisma.purchaseOrder.findFirst = async (query) => {
    purchaseOrderQuery = query;
    return null;
  };
  prisma.supplier.findFirst = async () => ({ id: "supplier-a" });
  prisma.product.findFirst = async () => ({ id: "product-a" });
  prisma.purchaseReturn.create = async () => {
    createCalled = true;
    return null;
  };

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchaseReturn, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: validBody(),
  });

  assert.equal(res.statusCode, 400);
  assert.equal(createCalled, false);
  assert.deepEqual(purchaseOrderQuery.where, {
    companyId: "company-a",
    orderNo: "PO-001",
  });
  assert.match(res.body.message, /not found in your company/i);
});

test("purchase return rejects a supplier that does not match the purchase order", async () => {
  const prisma = makePrismaMock();

  prisma.purchaseOrder.findFirst = async () => ({
    id: "order-a",
    orderNo: "PO-001",
    supplierId: "supplier-original",
    orderDate: new Date("2026-07-15"),
  });
  prisma.supplier.findFirst = async () => ({
    id: "supplier-other",
  });
  prisma.product.findFirst = async () => ({ id: "product-a" });

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(createPurchaseReturn, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      ...validBody(),
      supplierId: "supplier-other",
    },
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /does not match/i);
});

test("purchase return validates quantity, refund amount and return date", async () => {
  const prisma = makePrismaMock();

  prisma.purchaseOrder.findFirst = async () => ({
    id: "order-a",
    orderNo: "PO-001",
    supplierId: "supplier-a",
    orderDate: new Date("2026-07-15"),
  });
  prisma.supplier.findFirst = async () => ({ id: "supplier-a" });
  prisma.product.findFirst = async () => ({ id: "product-a" });

  const { createPurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const quantityResponse = await callController(
    createPurchaseReturn,
    {
      user: {
        id: "user-a",
        companyId: "company-a",
      },
      body: {
        ...validBody(),
        quantity: 0,
      },
    }
  );

  assert.equal(quantityResponse.statusCode, 400);
  assert.match(quantityResponse.body.message, /positive whole number/i);

  const refundResponse = await callController(
    createPurchaseReturn,
    {
      user: {
        id: "user-a",
        companyId: "company-a",
      },
      body: {
        ...validBody(),
        refundAmount: -1,
      },
    }
  );

  assert.equal(refundResponse.statusCode, 400);
  assert.match(refundResponse.body.message, /cannot be negative/i);

  const dateResponse = await callController(createPurchaseReturn, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: {
      ...validBody(),
      returnDate: "2026-07-10",
    },
  });

  assert.equal(dateResponse.statusCode, 400);
  assert.match(dateResponse.body.message, /before the purchase order date/i);
});

test("purchase return update first verifies the return belongs to the company", async () => {
  let existingQuery;
  let updateCalled = false;
  const prisma = makePrismaMock();

  prisma.purchaseReturn.findFirst = async (query) => {
    existingQuery = query;
    return null;
  };
  prisma.purchaseReturn.update = async () => {
    updateCalled = true;
    return null;
  };

  const { updatePurchaseReturn } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(updatePurchaseReturn, {
    params: {
      id: "return-b",
    },
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    body: validBody(),
  });

  assert.equal(res.statusCode, 404);
  assert.equal(updateCalled, false);
  assert.deepEqual(existingQuery.where, {
    id: "return-b",
    companyId: "company-a",
  });
});

test("purchase return listing is company-scoped and caps page size at 100", async () => {
  const findManyQueries = [];
  const prisma = makePrismaMock();

  prisma.purchaseReturn.findMany = async (query) => {
    findManyQueries.push(query);
    return [];
  };

  const { getPurchaseReturns } = loadWithPrismaMock(
    "src/modules/purchase/purchase.controller.js",
    prisma
  );

  const res = await callController(getPurchaseReturns, {
    user: {
      id: "user-a",
      companyId: "company-a",
    },
    query: {
      page: "2",
      limit: "500",
      status: "PENDING",
    },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(findManyQueries[0].take, 100);
  assert.equal(findManyQueries[0].skip, 100);
  assert.deepEqual(findManyQueries[0].where, {
    companyId: "company-a",
    status: "PENDING",
  });
  assert.equal(res.body.data.pagination.page, 2);
  assert.equal(res.body.data.pagination.limit, 100);
});
