const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "../");
const read = (file) => fs.readFileSync(file, "utf8");

const servicePath = path.join(backendRoot, "src/modules/finance/financeOperations.service.js");
const service = read(servicePath);
const schema = read(path.join(backendRoot, "prisma/schema.prisma"));
const migration = read(path.join(backendRoot, "prisma/migrations/20260725010000_add_finance_operations_and_daily_closing/migration.sql"));

const loadPureService = () => {
  const Module = require("node:module");
  const originalLoad = Module._load;
  Module._load = function patched(request, parent, isMain) {
    if (request.endsWith("/config/prisma") || request === "../../config/prisma") return {};
    return originalLoad.call(this, request, parent, isMain);
  };
  delete require.cache[require.resolve(servicePath)];
  try { return require(servicePath); } finally { Module._load = originalLoad; }
};

test("journal validation enforces true double-entry accounting", () => {
  const { normalizeJournalLines } = loadPureService();
  const balanced = normalizeJournalLines([
    { accountType: "BANK", accountCode: "1001", accountName: "Bank", bankAccountId: "bank-1", debit: 125, credit: 0 },
    { accountType: "EQUITY", accountCode: "3001", accountName: "Capital", debit: 0, credit: 125 },
  ]);
  assert.equal(balanced.totalDebit, 125);
  assert.equal(balanced.totalCredit, 125);
  assert.throws(() => normalizeJournalLines([
    { accountType: "OTHER", accountCode: "1", accountName: "A", debit: 100, credit: 0 },
    { accountType: "OTHER", accountCode: "2", accountName: "B", debit: 0, credit: 99 },
  ]), /must be balanced/);
  assert.throws(() => normalizeJournalLines([
    { accountType: "BANK", accountCode: "1", accountName: "Bank", debit: 1, credit: 0 },
    { accountType: "OTHER", accountCode: "2", accountName: "Other", debit: 0, credit: 1 },
  ]), /requires a bank account/);
});

test("cash impact classifies customer, supplier, sale and return payments", () => {
  const { paymentCashImpact } = loadPureService();
  assert.equal(paymentCashImpact({ amount: 50, paymentMethod: "CASH", direction: "PAYMENT", saleId: "s" }), 50);
  assert.equal(paymentCashImpact({ amount: 10, paymentMethod: "CASH", direction: "REFUND", saleReturnId: "r" }), -10);
  assert.equal(paymentCashImpact({ amount: 40, paymentMethod: "CASH", direction: "PAYMENT", purchaseId: "p" }), -40);
  assert.equal(paymentCashImpact({ amount: 20, paymentMethod: "CASH", direction: "REFUND", purchaseReturnId: "pr" }), 20);
  assert.equal(paymentCashImpact({ amount: 30, paymentMethod: "CARD", direction: "PAYMENT", saleId: "s" }), 0);
  assert.equal(paymentCashImpact({ amount: 15, paymentMethod: "CASH", partySettlement: { type: "SUPPLIER_REFUND" } }), 15);
});

test("phase 10 schema and migration preserve immutable finance history", () => {
  for (const model of ["CashRegister", "CashRegisterSession", "CashMovement", "BankTransaction", "JournalEntry", "JournalLine", "DailyClosing"]) {
    assert.match(schema, new RegExp(`model ${model} \\{`));
    assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS "${model}"`));
  }
  assert.match(migration, /CashRegisterSession_one_open_per_register_idx/);
  assert.match(migration, /JournalLine_one_side_check/);
  assert.match(migration, /JournalEntry_balanced_totals_check/);
  assert.match(migration, /DailyClosing_cashSessionId_key/);
  assert.match(schema, /requestHash\s+String/);
  assert.match(schema, /@@unique\(\[companyId, requestId\]\)/);
});

test("cash close, journal posting and bank transfers are serializable and concurrency protected", () => {
  assert.match(service, /isolationLevel:\s*"Serializable"/);
  assert.match(service, /error\?\.code !== "P2034"/);
  assert.match(service, /error\?\.code === "P2002"/);
  assert.match(service, /status:\s*"OPEN"/);
  assert.match(service, /Cash session changed while closing/);
  assert.match(service, /Journal entry changed while posting/);
  assert.match(service, /currentBalance:\s*\{ gte: amount \}/);
  assert.match(service, /Source bank balance is insufficient or changed concurrently/);
  assert.match(read(path.join(backendRoot, "src/modules/finance/finance.controller.js")), /Completed transfers are immutable|Completed transfers cannot be deleted/);
});

test("phase 10 API, backup and frontend expose the complete workflow", () => {
  const routes = read(path.join(backendRoot, "src/modules/finance/finance.routes.js"));
  const controller = read(path.join(backendRoot, "src/modules/finance/financeOperations.controller.js"));
  const financeController = read(path.join(backendRoot, "src/modules/finance/finance.controller.js"));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));
  const backup = read(path.join(backendRoot, "src/modules/backup/backup.controller.js"));
  const app = read(path.join(frontendRoot, "frontend/src/App.jsx"));
  const sidebar = read(path.join(frontendRoot, "frontend/src/data/SidebarData.js"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/FinanceOperations.jsx"));
  const frontendService = read(path.join(frontendRoot, "frontend/src/services/financeOperationsService.js"));

  assert.match(routes, /"\/cash-sessions\/:id\/close"/);
  assert.match(routes, /"\/journal-entries\/:id\/post"/);
  assert.match(routes, /permission\("finance\.cash-sessions\.close"\)/);
  assert.match(controller, /closeCashSession/);
  assert.match(financeController, /createAtomicMoneyTransfer/);
  assert.match(financeController, /Deactivate this bank account instead of deleting financial history/);
  assert.match(docs, /"\/finance\/bank-transactions"/);
  assert.match(docs, /"\/finance\/daily-closings\/preview"/);
  assert.match(docs, /"\/finance\/journal-entries\/\{id\}\/void"/);
  assert.match(backup, /cashRegisterSessions/);
  assert.match(backup, /bankTransactions/);
  assert.match(backup, /journalEntries/);
  assert.match(backup, /dailyClosings/);
  assert.match(app, /FinanceOperations/);
  assert.match(sidebar, /Finance Operations/);
  assert.match(page, /Counted cash/);
  assert.match(page, /Journal Entries/);
  assert.match(frontendService, /\/finance\/bank-transactions/);
  assert.match(frontendService, /\/finance\/cash-sessions\/\$\{sessionId\}\/close/);
});
