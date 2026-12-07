"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "..");
const servicePath = path.join(backendRoot, "src/modules/ledger/ledger.service.js");
const prismaPath = path.join(backendRoot, "src/config/prisma.js");
const schemaPath = path.join(backendRoot, "prisma/schema.prisma");
const migrationPath = path.join(
  backendRoot,
  "prisma/migrations/20260724020000_add_party_ledgers_and_settlements/migration.sql"
);
const read = (filePath) => fs.readFileSync(filePath, "utf8");

const loadService = (prismaMock) => {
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

test("ledger settlement impact follows customer and supplier balance rules", () => {
  const service = loadService({});
  assert.equal(service.settlementImpact({ partyType: "CUSTOMER", type: "CUSTOMER_RECEIPT", amount: 50 }), -50);
  assert.equal(service.settlementImpact({ partyType: "CUSTOMER", type: "CUSTOMER_REFUND", amount: 20 }), 20);
  assert.equal(service.settlementImpact({ partyType: "SUPPLIER", type: "SUPPLIER_PAYMENT", amount: 40 }), -40);
  assert.equal(service.settlementImpact({ partyType: "SUPPLIER", type: "SUPPLIER_REFUND", amount: 10 }), 10);
  assert.equal(service.settlementImpact({ partyType: "CUSTOMER", type: "ADJUSTMENT", adjustmentImpact: -5 }), -5);
});

test("settlement rejects invalid idempotency keys before opening a transaction", async () => {
  let transactionCalled = false;
  const service = loadService({
    $transaction: async () => {
      transactionCalled = true;
    },
  });

  await assert.rejects(
    service.createSettlement({
      companyId: "company-a",
      userId: "user-a",
      payload: {
        partyType: "CUSTOMER",
        partyId: "customer-a",
        type: "CUSTOMER_RECEIPT",
        amount: 10,
        paymentMethod: "CASH",
        requestId: "short",
      },
    }),
    (error) => error.statusCode === 400 && /requestId/i.test(error.message)
  );
  assert.equal(transactionCalled, false);
});


test("settlement rejects over-allocation and malformed allocation rows before transaction", async () => {
  let transactionCalled = false;
  const service = loadService({
    $transaction: async () => {
      transactionCalled = true;
    },
  });

  await assert.rejects(
    service.createSettlement({
      companyId: "company-a",
      userId: "user-a",
      payload: {
        partyType: "CUSTOMER",
        partyId: "customer-a",
        type: "CUSTOMER_RECEIPT",
        amount: 10,
        paymentMethod: "CASH",
        requestId: "ledger-request-over-allocation",
        allocations: [{ saleId: "sale-a", amount: 11 }],
      },
    }),
    (error) => error.statusCode === 400 && /Allocation total/i.test(error.message)
  );

  await assert.rejects(
    service.createSettlement({
      companyId: "company-a",
      userId: "user-a",
      payload: {
        partyType: "SUPPLIER",
        partyId: "supplier-a",
        type: "SUPPLIER_PAYMENT",
        amount: 10,
        paymentMethod: "CASH",
        requestId: "ledger-request-bad-allocation",
        allocations: [{ amount: 5 }],
      },
    }),
    (error) => error.statusCode === 400 && /purchaseId/i.test(error.message)
  );
  assert.equal(transactionCalled, false);
});

test("customer receipt allocates due and keeps excess as advance atomically", async () => {
  const calls = { updates: [], allocations: [], payments: [], audits: [], settlementUpdates: [] };
  const createdSettlement = {
    id: "settlement-a",
    companyId: "company-a",
    requestId: "ledger-request-0001",
    requestHash: "hash",
  };
  const tx = {
    partySettlement: {
      findFirst: async () => null,
      create: async ({ data }) => ({ ...createdSettlement, ...data }),
      update: async (query) => {
        calls.settlementUpdates.push(query);
        return query;
      },
      findUnique: async () => ({
        ...createdSettlement,
        amount: 70,
        appliedAmount: 50,
        unappliedAmount: 20,
        allocations: calls.allocations,
        payments: calls.payments,
      }),
    },
    customer: {
      findFirst: async () => ({
        id: "customer-a",
        code: "CU001",
        name: "Test Customer",
        openingBalance: 0,
        creditLimit: 100,
        paymentTermsDays: 30,
        status: true,
        createdAt: new Date("2026-07-01T00:00:00Z"),
      }),
    },
    sale: {
      findMany: async () => [
        {
          id: "sale-a",
          invoiceNo: "INV-001",
          dueAmount: 50,
          paidAmount: 50,
          updatedAt: new Date("2026-07-23T00:00:00Z"),
          createdAt: new Date("2026-07-20T00:00:00Z"),
          dueDate: new Date("2026-07-22T00:00:00Z"),
        },
      ],
      updateMany: async (query) => {
        calls.updates.push(query);
        return { count: 1 };
      },
    },
    partySettlementAllocation: {
      create: async ({ data }) => {
        calls.allocations.push(data);
        return data;
      },
    },
    payment: {
      create: async ({ data }) => {
        calls.payments.push(data);
        return data;
      },
    },
    auditLog: {
      create: async ({ data }) => {
        calls.audits.push(data);
        return data;
      },
    },
  };
  const prismaMock = {
    $transaction: async (work, options) => {
      assert.equal(options.isolationLevel, "Serializable");
      return work(tx);
    },
    partySettlement: { findFirst: async () => null },
  };
  const service = loadService(prismaMock);
  const result = await service.createSettlement({
    companyId: "company-a",
    userId: "user-a",
    payload: {
      partyType: "CUSTOMER",
      partyId: "customer-a",
      type: "CUSTOMER_RECEIPT",
      amount: 70,
      paymentMethod: "BANK",
      requestId: "ledger-request-0001",
      effectiveAt: "2026-07-24T00:00:00.000Z",
      autoAllocate: true,
    },
  });

  assert.equal(result.duplicate, false);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].data.paidAmount, { increment: 50 });
  assert.deepEqual(calls.updates[0].data.dueAmount, { decrement: 50 });
  assert.equal(calls.allocations[0].amount, 50);
  assert.equal(calls.payments.length, 2);
  assert.equal(calls.payments[0].saleId, "sale-a");
  assert.equal(calls.payments[0].amount, 50);
  assert.equal(calls.payments[1].saleId, undefined);
  assert.equal(calls.payments[1].amount, 20);
  assert.equal(calls.settlementUpdates[0].data.appliedAmount, 50);
  assert.equal(calls.settlementUpdates[0].data.unappliedAmount, 20);
  assert.equal(calls.audits[0].action, "PARTY_SETTLEMENT_CREATED");
});

test("phase 9 schema and migration preserve party finance controls and settlement history", () => {
  const schema = read(schemaPath);
  const migration = read(migrationPath);

  assert.match(schema, /enum PartyType[\s\S]*CUSTOMER[\s\S]*SUPPLIER/);
  assert.match(schema, /enum PartySettlementType/);
  assert.match(schema, /model PartySettlement \{/);
  assert.match(schema, /model PartySettlementAllocation \{/);
  assert.match(schema, /openingBalance\s+Decimal/);
  assert.match(schema, /creditLimit\s+Decimal\?/);
  assert.match(schema, /paymentTermsDays\s+Int/);
  assert.match(schema, /partySettlementId\s+String\?/);
  assert.match(schema, /@@unique\(\[companyId, requestId\]\)/);

  assert.match(migration, /Phase 9/i);
  assert.match(migration, /PartySettlement_exactly_one_party_check/);
  assert.match(migration, /PartySettlement_companyId_requestId_key/);
  assert.match(migration, /Payment_partySettlementId_fkey/);
  assert.match(migration, /PartySettlementAllocation_exactly_one_document_check/);
});


test("financial history prevents destructive party deletion and unsafe refunds", () => {
  const service = read(servicePath);
  const customerController = read(path.join(backendRoot, "src/modules/customer/customer.controller.js"));
  const supplierController = read(path.join(backendRoot, "src/modules/supplier/supplier.controller.js"));
  const purchaseController = read(path.join(backendRoot, "src/modules/purchase/purchase.controller.js"));

  assert.match(service, /Refund exceeds the available advance\/credit/);
  assert.match(service, /requestedEffectiveAt \? requestedEffectiveAt\.toISOString\(\) : null/);
  assert.match(service, /Allocated amount exceeds the current due balance/);
  assert.match(customerController, /prisma\.partySettlement\.count/);
  assert.match(customerController, /Deactivate the customer instead of deleting it/);
  assert.match(supplierController, /partySettlements: true/);
  assert.match(supplierController, /Deactivate the supplier instead of deleting it/);
  assert.match(purchaseController, /Purchase payment status cannot be rewritten after a supplier ledger settlement/);
  assert.match(purchaseController, /partySettlementId: null/);
});

test("ledger API, frontend statement and backups expose the complete workflow", () => {
  const routes = read(path.join(backendRoot, "src/modules/ledger/ledger.routes.js"));
  const service = read(servicePath);
  const routeIndex = read(path.join(backendRoot, "src/routes/index.js"));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));
  const backup = read(path.join(backendRoot, "src/modules/backup/backup.controller.js"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/PartyLedger.jsx"));
  const frontendService = read(path.join(frontendRoot, "frontend/src/services/ledgerService.js"));
  const app = read(path.join(frontendRoot, "frontend/src/App.jsx"));
  const sidebar = read(path.join(frontendRoot, "frontend/src/data/SidebarData.js"));

  assert.match(routeIndex, /"\/ledgers"/);
  assert.match(routes, /anyPermission\(\["ledgers\.customer\.view", "ledgers\.supplier\.view"\]\)/);
  assert.match(routes, /requireLedgerPartyView, requireLedgerExport, getPartyStatement/);
  assert.match(routes, /requireLedgerPartyView, requireLedgerSettlement, postPartySettlement/);
  assert.match(service, /isolationLevel:\s*"Serializable"/);
  assert.match(service, /error\?\.code !== "P2034"/);
  assert.match(service, /error\?\.code === "P2002"/);
  assert.match(service, /tx\.sale\.updateMany/);
  assert.match(service, /tx\.purchase\.updateMany/);
  assert.match(service, /unappliedAmount/);
  assert.match(service, /bucket90Plus/);
  assert.match(docs, /"\/ledgers\/settlements"/);
  assert.match(backup, /partySettlements/);
  assert.match(page, /runningBalance/);
  assert.match(page, /printWindow\.print/);
  assert.match(page, /text\/csv/);
  assert.match(page, /autoAllocate/);
  assert.match(frontendService, /\/ledgers\/statement/);
  assert.match(app, /PartyLedger/);
  assert.match(sidebar, /Party Ledger/);
});
