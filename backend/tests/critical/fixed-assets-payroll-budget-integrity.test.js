"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "..");
const read = (file) => fs.readFileSync(file, "utf8");
const schema = read(path.join(backendRoot, "prisma/schema.prisma"));
const migration = read(path.join(backendRoot, "prisma/migrations/20260726180000_add_fixed_assets_payroll_accounting_and_budgets/migration.sql"));
const service = read(path.join(backendRoot, "src/modules/finance/planning.service.js"));
const compliance = read(path.join(backendRoot, "src/modules/finance/compliance.service.js"));

const loadPure = () => {
  const Module = require("node:module");
  const oldLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === "../../config/prisma" || request.endsWith("/config/prisma")) return {};
    if (request === "./accounting.service") {
      return {
        money: (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100,
        ensureDefaultAccounts: async () => [],
        assertPeriodOpen: async () => ({}),
        postSourceEntryTx: async () => ({}),
      };
    }
    return oldLoad.call(this, request, parent, isMain);
  };
  const target = path.join(backendRoot, "src/modules/finance/planning.service.js");
  delete require.cache[require.resolve(target)];
  try {
    return require(target);
  } finally {
    Module._load = oldLoad;
  }
};

test("phase 13 schema and migration preserve assets, depreciation, payroll and budgets", () => {
  for (const model of ["FixedAsset", "DepreciationEntry", "Budget", "BudgetLine"]) {
    assert.match(schema, new RegExp(`model ${model} \\{`));
  }
  for (const field of ["accountingStatus", "accrualJournalId", "paymentJournalId"]) {
    assert.match(schema, new RegExp(`${field}\\s+`));
  }
  for (const table of ["FixedAsset", "DepreciationEntry", "Budget", "BudgetLine"]) {
    assert.match(migration, new RegExp(`CREATE TABLE "${table}"`));
  }
});

test("system accounts cover asset and payroll accounting", () => {
  const accounting = read(path.join(backendRoot, "src/modules/finance/accounting.service.js"));
  for (const key of [
    "FIXED_ASSETS",
    "ACCUMULATED_DEPRECIATION",
    "DEPRECIATION_EXPENSE",
    "PAYROLL_PAYABLE",
    "PAYROLL_EXPENSE",
    "ASSET_DISPOSAL_GAIN",
    "ASSET_DISPOSAL_LOSS",
  ]) assert.match(accounting, new RegExp(`"${key}"`));
});

test("straight line depreciation caps remaining value", () => {
  const { calculateMonthlyDepreciation } = loadPure();
  assert.equal(calculateMonthlyDepreciation({ cost: 1200, salvageValue: 0, usefulLifeMonths: 12, accumulatedDepreciation: 0 }), 100);
  assert.equal(calculateMonthlyDepreciation({ cost: 1200, salvageValue: 200, usefulLifeMonths: 10, accumulatedDepreciation: 950 }), 50);
});

test("month schedule covers every month in a flexible fiscal period", () => {
  const { monthEndsBetween } = loadPure();
  assert.deepEqual(
    monthEndsBetween("2026-01-15", "2026-03-10").map((date) => date.toISOString().slice(0, 10)),
    ["2026-01-31", "2026-02-28", "2026-03-31"],
  );
});

test("budget projection reports overrun", () => {
  const { calculateBudgetProjection } = loadPure();
  assert.deepEqual(
    calculateBudgetProjection({ current: 900, requested: 200, limit: 1000 }),
    { projected: 1100, overBudget: true, remaining: -100 },
  );
});

test("posting is serializable, period controlled, and validates depreciation request reuse", () => {
  for (const sourceType of [
    "FIXED_ASSET_ACQUISITION",
    "ASSET_DEPRECIATION",
    "FIXED_ASSET_DISPOSAL",
    "PAYROLL_ACCRUAL",
    "PAYROLL_PAYMENT",
  ]) assert.match(service, new RegExp(sourceType));
  assert.match(service, /assertPeriodOpen/);
  assert.match(service, /isolationLevel: "Serializable"/);
  assert.match(service, /different asset or period/);
  assert.match(service, /fixedAssetId: asset\.id, periodDate: normalizedPeriod/);
});

test("asset and payroll cash/bank movements update operational records atomically", () => {
  assert.match(service, /bankAccount\.updateMany/);
  assert.match(service, /bankTransaction\.create/);
  assert.match(service, /cashMovement\.create/);
  assert.match(service, /bankAccountId is required for bank transactions/);
  assert.match(service, /cashSessionId is required for cash transactions/);
  assert.match(service, /insufficient balance/);
  assert.match(service, /type: "JOURNAL"/);
});

test("asset dates and disposal depreciation are protected", () => {
  assert.match(service, /Placed-in-service date cannot be before purchase date/);
  assert.match(service, /Disposal date cannot be before purchase or placed-in-service date/);
  assert.match(service, /ensureDepreciatedThroughTx/);
  assert.match(service, /DISPOSAL-DEP:/);
  assert.match(service, /depreciationEntriesCreated/);
});

test("period close checks every required depreciation month", () => {
  assert.match(compliance, /periodMonthEnds/);
  assert.match(compliance, /pendingDepreciationMonths/);
  assert.match(compliance, /depreciationEntries/);
  assert.match(compliance, /pending depreciation month\(s\)/);
  assert.doesNotMatch(compliance, /depreciationEntries: \{ none: \{ periodDate: depreciationPeriod/);
});

test("BLOCK budgets protect expenses and payroll", () => {
  assert.match(service, /controlMode === "BLOCK"/);
  assert.match(service, /Budget limit exceeded/);
  assert.match(service, /accountSystemKey: "PAYROLL_EXPENSE"/);
  assert.match(read(path.join(backendRoot, "src/modules/finance/finance.controller.js")), /accountSystemKey: "OPERATING_EXPENSE"/);
});

test("approved budgets cannot overlap for the same account and month", () => {
  assert.match(service, /assertNoOverlappingApprovedBudgetTx/);
  assert.match(service, /status: \{ in: \["APPROVED", "LOCKED"\] \}/);
  assert.match(service, /same account and month/);
});

test("posted payroll becomes immutable", () => {
  const hrm = read(path.join(backendRoot, "src/modules/hrm/hrm.controller.js"));
  assert.match(hrm, /Posted payroll cannot be edited/);
  assert.match(hrm, /Posted payroll cannot be deleted/);
});

test("routes, docs, backup and frontend expose reconciled payment targets", () => {
  const routes = read(path.join(backendRoot, "src/modules/finance/finance.routes.js"));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));
  const backup = read(path.join(backendRoot, "src/modules/backup/backup.controller.js"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/PlanningControls.jsx"));
  const client = read(path.join(frontendRoot, "frontend/src/services/accountingService.js"));
  for (const route of ["/fixed-assets", "/budgets", "/budget-variance", "/payroll-accounting"]) {
    assert.match(routes, new RegExp(route));
  }
  assert.match(docs, /bankAccountId/);
  assert.match(docs, /cashSessionId/);
  assert.match(docs, /depreciate through disposal/i);
  for (const key of ["fixedAssets", "depreciationEntries", "budgets"]) assert.match(backup, new RegExp(key));
  assert.match(page, /getFinanceOperationsOptions/);
  assert.match(page, /Select bank account/);
  assert.match(page, /Select open cash session/);
  assert.match(page, /Payroll payment source/);
  assert.match(client, /finance\/budget-variance/);
});
