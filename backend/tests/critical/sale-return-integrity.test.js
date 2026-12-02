"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const servicePath = path.join(
  backendRoot,
  "src/modules/sale/returnExchange.service.js"
);
const controllerPath = path.join(backendRoot, "src/modules/sale/sale.controller.js");
const routesPath = path.join(backendRoot, "src/modules/sale/sale.routes.js");
const schemaPath = path.join(backendRoot, "prisma/schema.prisma");
const migrationPath = path.join(
  backendRoot,
  "prisma/migrations/20260722180000_add_partial_returns_and_exchanges/migration.sql"
);
const frontendRoot = path.resolve(backendRoot, "..");

const prismaMock = {
  saleReturn: { findFirst: async () => null },
  $transaction: async () => {
    throw new Error("transaction should not run for invalid input");
  },
};

const prismaModulePath = path.join(backendRoot, "src/config/prisma.js");
require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: prismaMock,
  children: [],
  paths: [],
};
delete require.cache[servicePath];
const service = require(servicePath);

const read = (filePath) => fs.readFileSync(filePath, "utf8");

test("partial return rejects missing idempotency keys before a transaction", async () => {
  await assert.rejects(
    service.executeReturnExchange({
      companyId: "company-a",
      userId: "user-a",
      saleId: "sale-a",
      requestId: "short",
      reason: "Customer return",
      returnItems: [{ saleItemId: "item-a", quantity: 1 }],
    }),
    (error) => error.statusCode === 400 && /requestId/i.test(error.message)
  );
});

test("partial return requires an auditable reason", async () => {
  await assert.rejects(
    service.executeReturnExchange({
      companyId: "company-a",
      userId: "user-a",
      saleId: "sale-a",
      requestId: "request-12345",
      reason: "x",
      returnItems: [{ saleItemId: "item-a", quantity: 1 }],
    }),
    (error) => error.statusCode === 400 && /reason/i.test(error.message)
  );
});

test("duplicate line quantities are merged deterministically", () => {
  assert.deepEqual(service.__private.mergeReturnItems([
    { saleItemId: "item-a", quantity: 1 },
    { saleItemId: "item-a", quantity: 2 },
    { saleItemId: "item-b", quantity: 1 },
  ]), [
    { saleItemId: "item-a", quantity: 3 },
    { saleItemId: "item-b", quantity: 1 },
  ]);

  assert.deepEqual(service.__private.mergeExchangeItems([
    { productId: "product-a", quantity: 1 },
    { productId: "product-a", quantity: 2 },
  ]), [{ productId: "product-a", productBatchId: null, quantity: 3 }]);
});

test("money allocation preserves the server total after rounding", () => {
  const allocated = service.__private.allocateMoney(10, [1, 1, 1]);
  assert.deepEqual(allocated, [3.33, 3.33, 3.34]);
  assert.equal(allocated.reduce((sum, value) => sum + value, 0), 10);
});

test("return and exchange execution is atomic and concurrency protected", () => {
  const source = read(servicePath);
  assert.match(source, /isolationLevel:\s*"Serializable"/);
  assert.match(source, /tx\.saleItem\.updateMany/);
  assert.match(source, /returnedQuantity:\s*\{ increment:/);
  assert.match(source, /error\?\.code !== "P2034"/);
  assert.match(source, /error\?\.code === "P2002"/);
  assert.match(source, /requestHash/);
  assert.match(source, /different return or exchange payload/);
  assert.match(source, /tx\.auditLog\.create/);
  assert.match(source, /allocateFifoBatches/);
  assert.match(source, /giftCardRefundAmount/);
});

test("schema and migration persist lifecycle, item, payment and audit history", () => {
  const schema = read(schemaPath);
  const migration = read(migrationPath);

  assert.match(schema, /PARTIALLY_RETURNED/);
  assert.match(schema, /model SaleReturn \{/);
  assert.match(schema, /model SaleReturnItem \{/);
  assert.match(schema, /model SaleExchangeItem \{/);
  assert.match(schema, /returnedQuantity\s+Int\s+@default\(0\)/);
  assert.match(schema, /direction\s+PaymentDirection/);
  assert.match(schema, /requestHash\s+String/);
  assert.match(schema, /netSubtotal\s+Decimal\?/);
  assert.match(schema, /netTax\s+Decimal\?/);
  assert.match(schema, /@@unique\(\[companyId, requestId\]\)/);

  assert.match(migration, /20260722180000|Phase 7/i);
  assert.match(migration, /"requestHash" TEXT NOT NULL/);
  assert.match(migration, /"netSubtotal" DECIMAL\(12,2\)/);
  assert.match(migration, /"netTax" DECIMAL\(12,2\)/);
  assert.match(migration, /SaleReturn_companyId_requestId_key/);
  assert.match(migration, /Payment_saleReturnId_fkey/);
});

test("dashboard subtracts refunds and reports return operations by operation date", () => {
  const dashboard = read(path.join(
    backendRoot,
    "src/modules/dashboard/dashboard.controller.js"
  ));
  assert.match(dashboard, /signedPaymentAmount/);
  assert.match(dashboard, /payment\?\.direction === "REFUND" \? -1 : 1/);
  assert.match(dashboard, /prisma\.saleReturn\.findMany/);
  assert.match(dashboard, /prisma\.saleExchangeItem\.findMany/);
  assert.match(dashboard, /exchangeItemsForTopSelling/);
  assert.match(dashboard, /statSeries\.salesReturn\[index\] \+= toNumber\(operation\.returnAmount\)/);
  assert.match(dashboard, /Number\(item\.quantity \|\| 0\) - Number\(item\.returnedQuantity \|\| 0\)/);
});

test("company backups preserve complete return and exchange history", () => {
  const backup = read(path.join(
    backendRoot,
    "src/modules/backup/backup.controller.js"
  ));
  assert.match(backup, /saleReturns:/);
  assert.match(backup, /returnOperations:/);
  assert.match(backup, /returnItems: true/);
  assert.match(backup, /exchangeItems: true/);
});

test("protected APIs expose context and atomic processing", () => {
  const routes = read(routesPath);
  const controller = read(controllerPath);

  assert.match(routes, /"\/:id\/return-context"/);
  assert.match(routes, /"\/:id\/return-exchange"/);
  assert.match(routes, /permission\("sales\.update"\)/);
  assert.match(controller, /executeReturnExchange/);
  assert.match(controller, /full-return:\$\{req\.params\.id\}/);
  assert.match(controller, /PARTIALLY_RETURNED/);
});

test("frontend provides quantity selection, exchanges and reconciliation inputs", () => {
  const modal = read(path.join(frontendRoot, "frontend/src/pages/sales/ReturnExchangeModal.jsx"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/sales/SalesTablePage.jsx"));
  const serviceSource = read(path.join(frontendRoot, "frontend/src/services/salesService.js"));

  assert.match(modal, /returnableQuantity/);
  assert.match(modal, /exchangeItems/);
  assert.match(modal, /additionalPaymentAmount/);
  assert.match(modal, /Idempotency|requestId/);
  assert.match(page, /Return \/ Exchange/);
  assert.match(page, /PARTIALLY_RETURNED/);
  assert.match(serviceSource, /return-exchange/);
});

test("a partial return reconciles stock, refund, sale totals and audit in one transaction", async () => {
  const calls = {
    itemClaims: [],
    productRestores: [],
    movements: [],
    payments: [],
    saleUpdates: [],
    audits: [],
  };

  const originalSale = {
    id: "sale-a",
    companyId: "company-a",
    invoiceNo: "INV-001",
    status: "COMPLETED",
    subtotal: 100,
    discount: 10,
    tax: 9,
    shipping: 1,
    grandTotal: 100,
    originalGrandTotal: null,
    returnCreditTotal: 0,
    exchangeChargeTotal: 0,
    paidAmount: 100,
    dueAmount: 0,
    giftCardId: null,
    giftCardAmount: 0,
    couponId: null,
    storeId: "store-a",
    warehouseId: "warehouse-a",
    updatedAt: new Date("2026-07-23T00:00:00Z"),
    items: [
      {
        id: "item-a",
        saleId: "sale-a",
        productId: "product-a",
        productBatchId: "batch-a",
        quantity: 2,
        returnedQuantity: 0,
        price: 50,
        subtotal: 100,
        product: { id: "product-a", name: "Product A" },
        productBatch: {
          id: "batch-a",
          batchNo: "BATCH-A",
          warehouseId: "warehouse-a",
          storeId: "store-a",
        },
      },
    ],
    payments: [{ id: "payment-a", amount: 100 }],
    giftCard: null,
  };

  let updatedSale = { ...originalSale };
  const tx = {
    saleReturn: {
      findFirst: async () => null,
      aggregate: async () => ({
        _sum: {
          discountAmount: null,
          taxAmount: null,
          shippingAmount: null,
          giftCardRefundAmount: null,
          exchangeAmount: null,
        },
      }),
      create: async ({ data }) => ({ id: "return-a", createdAt: new Date(), ...data }),
      findUnique: async () => ({ id: "return-a", returnAmount: 50, type: "RETURN" }),
    },
    sale: {
      findFirst: async ({ include }) =>
        include?.returnOperations
          ? { ...updatedSale, returnOperations: [] }
          : originalSale,
      updateMany: async (query) => {
        calls.saleUpdates.push(query);
        updatedSale = {
          ...updatedSale,
          status: query.data.status,
          grandTotal: query.data.grandTotal,
          paidAmount: query.data.paidAmount,
          dueAmount: query.data.dueAmount,
          returnCreditTotal: 50,
        };
        return { count: 1 };
      },
    },
    saleItem: {
      updateMany: async (query) => {
        calls.itemClaims.push(query);
        return { count: 1 };
      },
    },
    product: {
      updateMany: async (query) => {
        calls.productRestores.push(query);
        return { count: 1 };
      },
      findMany: async () => [],
    },
    productBatch: {
      updateMany: async () => ({ count: 1 }),
      findMany: async () => [],
    },
    stockMovement: {
      create: async ({ data }) => {
        calls.movements.push(data);
        return {};
      },
    },
    saleReturnItem: { create: async () => ({}) },
    saleExchangeItem: { create: async () => ({}) },
    payment: {
      create: async ({ data }) => {
        calls.payments.push(data);
        return {};
      },
    },
    giftCard: { updateMany: async () => ({ count: 1 }) },
    coupon: { updateMany: async () => ({ count: 1 }) },
    auditLog: {
      create: async ({ data }) => {
        calls.audits.push(data);
        return {};
      },
    },
  };
  const behaviorPrisma = {
    saleReturn: { findFirst: async () => null },
    sale: { findFirst: async () => updatedSale },
    $transaction: async (callback) => callback(tx),
  };

  require.cache[prismaModulePath] = {
    id: prismaModulePath,
    filename: prismaModulePath,
    loaded: true,
    exports: behaviorPrisma,
    children: [],
    paths: [],
  };
  delete require.cache[servicePath];
  const behaviorService = require(servicePath);

  const result = await behaviorService.executeReturnExchange({
    companyId: "company-a",
    userId: "user-a",
    saleId: "sale-a",
    requestId: "return-request-001",
    reason: "Customer changed mind",
    returnItems: [{ saleItemId: "item-a", quantity: 1 }],
    exchangeItems: [],
    refundMethod: "CASH",
    additionalPaymentAmount: 0,
  });

  assert.equal(result.duplicate, false);
  assert.equal(calls.itemClaims.length, 1);
  assert.deepEqual(calls.itemClaims[0].data, {
    returnedQuantity: { increment: 1 },
  });
  assert.deepEqual(calls.productRestores[0].data, {
    quantity: { increment: 1 },
  });
  assert.equal(calls.movements[0].type, "RETURN_IN");
  assert.equal(calls.payments.length, 1);
  assert.equal(calls.payments[0].direction, "REFUND");
  assert.equal(calls.payments[0].amount, 50);
  assert.equal(calls.saleUpdates[0].data.status, "PARTIALLY_RETURNED");
  assert.equal(calls.saleUpdates[0].data.netSubtotal, 50);
  assert.equal(calls.saleUpdates[0].data.netDiscount, 5);
  assert.equal(calls.saleUpdates[0].data.netTax, 4.5);
  assert.equal(calls.saleUpdates[0].data.netShipping, 0.5);
  assert.equal(calls.saleUpdates[0].data.grandTotal, 50);
  assert.equal(calls.saleUpdates[0].data.paidAmount, 50);
  assert.equal(calls.saleUpdates[0].data.dueAmount, 0);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].entityType, "SaleReturn");
});

test("an exchange uses current server price, FIFO stock and reconciles the price difference", async () => {
  const calls = { productUpdates: [], batchUpdates: [], exchangeItems: [], payments: [], saleUpdates: [] };
  const originalSale = {
    id: "sale-exchange",
    companyId: "company-a",
    invoiceNo: "INV-EX-001",
    status: "COMPLETED",
    subtotal: 100,
    discount: 0,
    tax: 0,
    shipping: 0,
    grandTotal: 100,
    originalGrandTotal: null,
    returnCreditTotal: 0,
    exchangeChargeTotal: 0,
    paidAmount: 100,
    dueAmount: 0,
    giftCardId: null,
    giftCardAmount: 0,
    couponId: null,
    storeId: "store-a",
    warehouseId: "warehouse-a",
    updatedAt: new Date("2026-07-23T00:00:00Z"),
    items: [{
      id: "sold-item",
      saleId: "sale-exchange",
      productId: "old-product",
      productBatchId: "old-batch",
      quantity: 2,
      returnedQuantity: 0,
      price: 50,
      subtotal: 100,
      product: { id: "old-product", name: "Old Product" },
      productBatch: { id: "old-batch", batchNo: "OLD-1", warehouseId: "warehouse-a", storeId: "store-a" },
    }],
    payments: [{ id: "payment-a", amount: 100 }],
    giftCard: null,
  };
  let updatedSale = { ...originalSale };
  const tx = {
    saleReturn: {
      findFirst: async () => null,
      aggregate: async () => ({ _sum: { discountAmount: null, taxAmount: null, shippingAmount: null, giftCardRefundAmount: null, exchangeAmount: null } }),
      create: async ({ data }) => ({ id: "exchange-operation", createdAt: new Date(), ...data }),
      findUnique: async () => ({ id: "exchange-operation", type: "EXCHANGE", exchangeAmount: 70 }),
    },
    sale: {
      findFirst: async ({ include }) => include?.returnOperations ? { ...updatedSale, returnOperations: [] } : originalSale,
      updateMany: async (query) => {
        calls.saleUpdates.push(query);
        updatedSale = { ...updatedSale, ...query.data };
        return { count: 1 };
      },
    },
    saleItem: { updateMany: async () => ({ count: 1 }) },
    product: {
      findMany: async () => [{ id: "new-product", companyId: "company-a", name: "New Product", quantity: 5, price: 70, status: true }],
      updateMany: async (query) => {
        calls.productUpdates.push(query);
        return { count: 1 };
      },
    },
    productBatch: {
      findMany: async () => [{ id: "new-batch", companyId: "company-a", productId: "new-product", batchNo: "NEW-1", quantity: 5, warehouseId: "warehouse-a", storeId: "store-a", expiryDate: null, createdAt: new Date() }],
      updateMany: async (query) => {
        calls.batchUpdates.push(query);
        return { count: 1 };
      },
    },
    stockMovement: { create: async () => ({}) },
    saleReturnItem: { create: async () => ({}) },
    saleExchangeItem: {
      create: async ({ data }) => {
        calls.exchangeItems.push(data);
        return {};
      },
    },
    payment: {
      create: async ({ data }) => {
        calls.payments.push(data);
        return {};
      },
    },
    giftCard: { updateMany: async () => ({ count: 1 }) },
    coupon: { updateMany: async () => ({ count: 1 }) },
    auditLog: { create: async () => ({}) },
  };
  const behaviorPrisma = {
    saleReturn: { findFirst: async () => null },
    sale: { findFirst: async () => updatedSale },
    $transaction: async (callback) => callback(tx),
  };
  require.cache[prismaModulePath] = { id: prismaModulePath, filename: prismaModulePath, loaded: true, exports: behaviorPrisma, children: [], paths: [] };
  delete require.cache[servicePath];
  const behaviorService = require(servicePath);

  const result = await behaviorService.executeReturnExchange({
    companyId: "company-a",
    userId: "user-a",
    saleId: "sale-exchange",
    requestId: "exchange-request-001",
    reason: "Exchange for another model",
    returnItems: [{ saleItemId: "sold-item", quantity: 1 }],
    exchangeItems: [{ productId: "new-product", quantity: 1 }],
    additionalPaymentMethod: "CARD",
    additionalPaymentAmount: 20,
  });

  assert.equal(result.duplicate, false);
  assert.equal(calls.exchangeItems.length, 1);
  assert.equal(calls.exchangeItems[0].productBatchId, "new-batch");
  assert.equal(calls.exchangeItems[0].unitPrice, 70);
  assert.equal(calls.exchangeItems[0].total, 70);
  assert.ok(calls.productUpdates.some((query) => query.data.quantity?.decrement === 1));
  assert.ok(calls.batchUpdates.some((query) => query.where.id === "new-batch" && query.data.quantity?.decrement === 1));
  assert.equal(calls.payments.length, 1);
  assert.equal(calls.payments[0].direction, "PAYMENT");
  assert.equal(calls.payments[0].paymentMethod, "CARD");
  assert.equal(calls.payments[0].amount, 20);
  assert.equal(calls.saleUpdates[0].data.grandTotal, 120);
  assert.equal(calls.saleUpdates[0].data.paidAmount, 120);
  assert.equal(calls.saleUpdates[0].data.dueAmount, 0);
  assert.equal(calls.saleUpdates[0].data.status, "PARTIALLY_RETURNED");
});
