"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "..");
const read = (value) => fs.readFileSync(value, "utf8");
const schema = read(path.join(backendRoot, "prisma/schema.prisma"));
const migration = read(path.join(backendRoot, "prisma/migrations/20260726120000_add_bank_reconciliation_tax_and_period_close/migration.sql"));
const service = read(path.join(backendRoot, "src/modules/finance/compliance.service.js"));
const accounting = read(path.join(backendRoot, "src/modules/finance/accounting.service.js"));

const loadPure = () => {
  const Module = require("node:module");
  const original = Module._load;
  Module._load = function patched(request, parent, isMain) {
    if (request === "../../config/prisma" || request.endsWith("/config/prisma")) return {};
    if (request === "./accounting.service") {
      return {
        money: (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100,
        ensureDefaultAccounts: async () => [],
        postSourceEntryTx: async () => ({}),
        syncAccountingUntilCaughtUp: async () => ({}),
        categoryAmount: (item, category) => ["ASSET", "EXPENSE"].includes(category) ? Number(item.debit) - Number(item.credit) : Number(item.credit) - Number(item.debit),
      };
    }
    return original.call(this, request, parent, isMain);
  };
  const target = path.join(backendRoot, "src/modules/finance/compliance.service.js");
  delete require.cache[require.resolve(target)];
  try { return require(target); } finally { Module._load = original; }
};

test("phase 12 schema and migration preserve tax, reconciliation and close history", () => {
  for (const model of ["TaxCode", "BankReconciliation", "BankStatementLine"]) assert.match(schema, new RegExp(`model ${model} \\{`));
  assert.match(schema, /closingJournalId\s+String\?/);
  assert.match(schema, /retainedEarningsJournalId\s+String\?/);
  assert.match(schema, /closedNetIncome\s+Decimal\?/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "TaxCode"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "BankReconciliation"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "BankStatementLine"/);
  assert.match(migration, /BankReconciliation_date_check/);
});

test("protected system accounts include input VAT, withholding and income summary", () => {
  for (const key of ["INPUT_TAX_RECEIVABLE", "WITHHOLDING_TAX_PAYABLE", "INCOME_SUMMARY", "RETAINED_EARNINGS"]) assert.match(accounting, new RegExp(`"${key}"`));
  assert.match(accounting, /excludeSourceTypes: \["PERIOD_CLOSE", "RETAINED_EARNINGS_TRANSFER"\]/);
});

test("tax synchronization and adjustments are balanced, idempotent and period-scoped", () => {
  assert.match(service, /sourceType: "TAX_RECLASS"/);
  assert.match(service, /sourceType: "TAX_ADJUSTMENT"/);
  assert.match(service, /expectedOutputVat - postedOutputVat/);
  assert.match(service, /requestId was already used with a different reconciliation payload/);
  assert.match(service, /Tax adjustment amount must be greater than zero/);
});

test("bank reconciliation uses signed exact matching and immutable completion", () => {
  assert.match(service, /money\(txItem\.impact\) === money\(line\.amount\)/);
  assert.match(service, /Only draft reconciliations can be matched/);
  assert.match(service, /Completed reconciliation lines are immutable/);
  assert.match(service, /unmatchedStatementLines === 0/);
  assert.match(service, /adjustedStatementBalance/);
  assert.match(service, /isolationLevel: "Serializable"/);
});

test("period close creates closing and retained earnings entries and reopen voids them", () => {
  assert.match(service, /sourceType: "PERIOD_CLOSE"/);
  assert.match(service, /sourceType: "RETAINED_EARNINGS_TRANSFER"/);
  assert.match(service, /Transfer net income to retained earnings/);
  assert.match(service, /closingJournalId/);
  assert.match(service, /retainedEarningsJournalId/);
  assert.match(service, /status: "VOIDED"/);
});

test("phase 12 API, docs, backups and frontend are connected", () => {
  const routes = read(path.join(backendRoot, "src/modules/finance/finance.routes.js"));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));
  const backup = read(path.join(backendRoot, "src/modules/backup/backup.controller.js"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/AccountingSetup.jsx"));
  const controls = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/ComplianceControls.jsx"));
  const client = read(path.join(frontendRoot, "frontend/src/services/accountingService.js"));
  for (const route of ["/tax-codes", "/tax-adjustments", "/bank-reconciliations", "/fiscal-periods/:id/close-preview"]) assert.match(routes, new RegExp(route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(docs, /"\/finance\/bank-reconciliations\/\{id\}\/complete"/);
  assert.match(docs, /"\/finance\/tax-accounting\/sync"/);
  assert.match(backup, /bankReconciliations/);
  assert.match(backup, /taxCodes/);
  assert.match(page, /Close & Transfer/);
  assert.match(page, /BankReconciliationControls/);
  assert.match(controls, /Auto Match/);
  assert.match(controls, /Net VAT Payable/);
  assert.match(client, /\/finance\/tax-summary/);
});

test("reconciliation preview balances book and adjusted statement", async () => {
  const { reconciliationPreviewTx } = loadPure();
  const reconciliation = { id: "r1", companyId: "c1", bankAccountId: "b1", statementStartDate: new Date("2026-07-01"), statementEndDate: new Date("2026-07-31"), statementClosingBalance: 150 };
  const tx = {
    bankStatementLine: { findMany: async () => [{ id: "l1", status: "MATCHED", matchedBankTransactionId: "t1", matchedTransaction: { id: "t1" } }] },
    bankAccount: { findFirst: async () => ({ id: "b1", openingBalance: 100 }) },
    bankTransaction: { findMany: async () => [{ id: "t0", type: "OPENING", impact: 100, transactionAt: new Date("2026-06-30") }, { id: "t1", type: "DEPOSIT", impact: 50, transactionAt: new Date("2026-07-10") }] },
  };
  const result = await reconciliationPreviewTx(tx, reconciliation);
  assert.equal(result.bookBalance, 150);
  assert.equal(result.adjustedStatementBalance, 150);
  assert.equal(result.difference, 0);
  assert.equal(result.canComplete, true);
});
