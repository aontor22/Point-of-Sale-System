"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "..");
const read = (filePath) => fs.readFileSync(filePath, "utf8");
const financeControllerPath = path.join(backendRoot, "src/modules/finance/finance.controller.js");
const accountingControllerPath = path.join(backendRoot, "src/modules/finance/accounting.controller.js");
const accountingServicePath = path.join(backendRoot, "src/modules/finance/accounting.service.js");

const loadWithMocks = (target, mocks) => {
  const originalLoad = Module._load;
  Module._load = function patched(request, parent, isMain) {
    if (Object.prototype.hasOwnProperty.call(mocks, request)) return mocks[request];
    return originalLoad.call(this, request, parent, isMain);
  };
  delete require.cache[require.resolve(target)];
  try {
    return require(target);
  } finally {
    Module._load = originalLoad;
  }
};

const response = () => {
  const state = { statusCode: null, body: null };
  return {
    state,
    status(code) {
      state.statusCode = code;
      return this;
    },
    json(body) {
      state.body = body;
      return this;
    },
  };
};

test("automatic CASH and BANK journals can be ledger-only without cross-linking physical targets", () => {
  const migration = read(path.join(
    backendRoot,
    "prisma/migrations/20260802130000_relax_automatic_journal_targets/migration.sql"
  ));
  const manualService = read(path.join(backendRoot, "src/modules/finance/financeOperations.service.js"));

  assert.match(migration, /DROP CONSTRAINT IF EXISTS "JournalLine_target_check"/);
  assert.match(migration, /"accountType" = 'BANK' AND "cashSessionId" IS NULL/);
  assert.match(migration, /"accountType" = 'CASH' AND "bankAccountId" IS NULL/);
  assert.doesNotMatch(migration, /"accountType"\s*=\s*'BANK'[\s\S]{0,80}"bankAccountId" IS NOT NULL/);
  assert.doesNotMatch(migration, /"accountType"\s*=\s*'CASH'[\s\S]{0,80}"cashSessionId" IS NOT NULL/);
  assert.match(manualService, /accountType === "BANK" && !line\.bankAccountId[\s\S]{0,100}requires a bank account/);
  assert.match(manualService, /accountType === "CASH" && !line\.cashSessionId[\s\S]{0,100}requires a cash session/);
});

test("financial statement reads do not open an accounting sync transaction by default", async () => {
  const prismaMock = {
    $transaction: async () => {
      throw new Error("read path attempted to write");
    },
    chartOfAccount: {
      findMany: async () => [],
    },
  };
  const accounting = loadWithMocks(accountingServicePath, {
    "../../config/prisma": prismaMock,
  });

  const statements = await accounting.getFinancialStatements({ companyId: "company-safe" });
  assert.deepEqual(statements.trialBalance.items, []);
  assert.equal(statements.trialBalance.summary.balanced, true);
  assert.equal(statements.balanceSheet.summary.balanced, true);
});

test("explicit accounting synchronization catches up in bounded batches", async () => {
  const calls = [];
  const controller = loadWithMocks(accountingControllerPath, {
    "./accounting.service": {
      syncAccounting: async () => {
        throw new Error("single oversized sync must not be used");
      },
      syncAccountingUntilCaughtUp: async input => {
        calls.push(input);
        return { created: 4 };
      },
    },
    "./compliance.service": {},
  });

  const res = response();
  await controller.syncAccounting({
    user: { companyId: "company-safe", id: "user-safe" },
    body: { limit: 5000 },
  }, res, assert.fail);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].companyId, "company-safe");
  assert.equal(calls[0].userId, "user-safe");
  assert.equal(calls[0].limit, 250);
  assert.equal(res.state.body.data.created, 4);
});

test("legacy finance reports are tenant-safe, read-only, searchable and paginated", async () => {
  const calls = [];
  let syncCalls = 0;
  const accountingMock = {
    getFinancialStatements: async (input) => {
      calls.push(input);
      return {
        balanceSheet: {
          items: [
            { id: "a", section: "Assets", account: "Cash on Hand", amount: 10 },
            { id: "b", section: "Assets", account: "Bank Cash", amount: 20 },
            { id: "c", section: "Equity", account: "Capital", amount: 30 },
          ],
          summary: { assets: 30, liabilities: 0, equity: 30 },
        },
      };
    },
    getGeneralLedger: async (input) => {
      calls.push(input);
      return {
        items: [{ id: "line-1", entryNo: "JE-1", description: "Opening", sourceType: "BANK_OPENING" }],
        summary: {},
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      };
    },
    syncAccounting: async () => {
      syncCalls += 1;
    },
  };
  const controller = loadWithMocks(financeControllerPath, {
    "../../config/prisma": {},
    "./accounting.service": accountingMock,
    "./planning.service": {},
    "./financeOperations.service": { createAtomicMoneyTransfer: async () => ({}) },
  });

  const balanceResponse = response();
  await controller.getBalanceSheet({
    user: { companyId: "company-safe", id: "user-safe" },
    query: { companyId: "company-attacker", search: "cash", page: "1", limit: "1" },
  }, balanceResponse, assert.fail);

  assert.equal(calls[0].companyId, "company-safe");
  assert.equal(calls[0].autoSync, false);
  assert.equal(balanceResponse.state.body.data.items.length, 1);
  assert.equal(balanceResponse.state.body.data.pagination.total, 2);
  assert.equal(balanceResponse.state.body.data.pagination.totalPages, 2);

  const statementResponse = response();
  await controller.getAccountStatement({
    user: { companyId: "company-safe", id: "user-safe" },
    query: { companyId: "company-attacker", page: "1", limit: "10" },
  }, statementResponse, assert.fail);

  assert.equal(calls[1].companyId, "company-safe");
  assert.equal(syncCalls, 0);
  assert.equal(statementResponse.state.body.data.items[0].type, "BANK_OPENING");
});

test("all Finance list controllers preserve authenticated tenant scope", () => {
  const files = [
    "src/modules/finance/accounting.controller.js",
    "src/modules/finance/finance.controller.js",
    "src/modules/finance/financeOperations.controller.js",
    "src/modules/finance/compliance.controller.js",
    "src/modules/finance/planning.controller.js",
    "src/modules/ledger/ledger.controller.js",
  ].map((name) => read(path.join(backendRoot, name))).join("\n");

  assert.doesNotMatch(files, /companyId:\s*req\.user\.companyId\s*,\s*\.\.\.req\.query/);
  assert.match(files, /\.\.\.req\.query\s*,\s*companyId:\s*req\.user\.companyId/);
});

test("Finance UI uses the shared shell, real CSV export and read-only report tables", () => {
  const tablePage = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/FinanceTablePage.jsx"));
  const configs = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/financeConfigs.jsx"));
  const ledger = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/PartyLedger.jsx"));
  const operations = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/FinanceOperations.jsx"));
  const accounting = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/AccountingSetup.jsx"));

  assert.match(tablePage, /new Blob/);
  assert.match(tablePage, /records exported/);
  assert.doesNotMatch(tablePage, /Export is ready for this page/);
  assert.match(tablePage, /!readOnly && <TableHead>Action<\/TableHead>/);
  assert.match(configs, /readOnly:\s*true/);
  assert.match(configs, /syncItem:\s*\(\) => syncAccounting/);
  assert.doesNotMatch(configs, /value:\s*"FAILED"/);
  for (const page of [ledger, operations, accounting]) {
    assert.match(page, /FinancePageShell/);
    assert.doesNotMatch(page, /className="min-h-screen/);
  }
  assert.match(ledger, /grid items-start gap-4/);
  assert.match(accounting, /getFinancialStatements\(filters\)/);
});

test("Finance UI explains operation prerequisites and constrains long tables", () => {
  const tablePage = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/FinanceTablePage.jsx"));
  const operations = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/FinanceOperations.jsx"));
  const accounting = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/AccountingSetup.jsx"));

  assert.match(operations, /Enter a register name and unique code/);
  assert.match(operations, /Open a cash session before recording movement/);
  assert.match(operations, /Movement amount must be greater than zero/);
  assert.match(operations, /Journal entry must be balanced/);
  assert.doesNotMatch(operations, /disabled=\{saving \|\| !registerForm\.name/);
  assert.doesNotMatch(operations, /disabled=\{saving \|\| !openForm\.cashRegisterId/);

  assert.match(accounting, /max-h-\[28rem\] overflow-auto/);
  assert.match(accounting, /sticky top-0 z-10/);
  assert.match(accounting, /Protected<\/span>/);
  assert.match(accounting, /grid items-start gap-5/);

  assert.match(tablePage, /flex min-h-0 flex-1 flex-col gap-4/);
  assert.match(tablePage, /min-h-\[20rem\] flex-1 flex-col overflow-hidden/);
  assert.match(tablePage, /min-h-\[12rem\] flex-1 overflow-auto/);
  assert.match(tablePage, /shrink-0 flex-wrap items-center justify-between gap-3 border-t/);
});

test("Finance writes reject invalid amounts and completed transfer actions stay hidden", () => {
  const controller = read(financeControllerPath);
  const configs = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/financeConfigs.jsx"));

  assert.match(controller, /Income amount must be greater than zero/);
  assert.match(controller, /Expense amount must be greater than zero/);
  assert.match(controller, /Opening balance must be a valid non-negative amount/);
  assert.match(controller, /A draft transfer status must remain PENDING/);
  assert.match(configs, /canEdit:\s*\(item\) => item\.status === "PENDING"/);
  assert.match(configs, /canDelete:\s*\(item\) => item\.status === "PENDING"/);
});
