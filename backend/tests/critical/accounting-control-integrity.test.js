const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const frontendRoot = path.resolve(backendRoot, "../");
const read = (value) => fs.readFileSync(value, "utf8");
const service = read(path.join(backendRoot, "src/modules/finance/accounting.service.js"));
const operations = read(path.join(backendRoot, "src/modules/finance/financeOperations.service.js"));
const schema = read(path.join(backendRoot, "prisma/schema.prisma"));
const migration = read(path.join(backendRoot, "prisma/migrations/20260726010000_add_chart_of_accounts_and_fiscal_lock/migration.sql"));

const loadPure = () => {
  const Module = require("node:module");
  const original = Module._load;
  Module._load = function patched(request, parent, isMain) {
    if (request === "../../config/prisma" || request.endsWith("/config/prisma")) return {};
    return original.call(this, request, parent, isMain);
  };
  const target = path.join(backendRoot, "src/modules/finance/accounting.service.js");
  delete require.cache[require.resolve(target)];
  try { return require(target); } finally { Module._load = original; }
};

test("phase 11 seeds a complete protected chart of accounts", () => {
  const { DEFAULT_ACCOUNTS } = loadPure();
  const keys = new Set(DEFAULT_ACCOUNTS.map((item) => item[5]));
  for (const key of ["CASH_ON_HAND", "BANK", "ACCOUNTS_RECEIVABLE", "INVENTORY", "ACCOUNTS_PAYABLE", "OWNER_EQUITY", "SALES_REVENUE", "SALES_RETURNS", "OTHER_INCOME", "COGS", "OPERATING_EXPENSE", "CASH_VARIANCE"]) assert.ok(keys.has(key), key);
  assert.equal(new Set(DEFAULT_ACCOUNTS.map((item) => item[0])).size, DEFAULT_ACCOUNTS.length);
});

test("schema and migration preserve account, period and source posting history", () => {
  assert.match(schema, /model ChartOfAccount \{/);
  assert.match(schema, /model FiscalPeriod \{/);
  assert.match(schema, /accountId\s+String\?/);
  assert.match(schema, /sourceKey\s+String\?/);
  assert.match(schema, /isAutomatic\s+Boolean/);
  assert.match(schema, /@@unique\(\[companyId, sourceKey\]\)/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "ChartOfAccount"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "FiscalPeriod"/);
  assert.match(migration, /FiscalPeriod_date_check/);
  assert.match(migration, /JournalEntry_companyId_sourceKey_key/);
  assert.match(migration, /JournalLine_accountId_fkey/);
});

test("automatic posting is idempotent, serializable and period protected", () => {
  assert.match(service, /isolationLevel:\s*"Serializable"/);
  assert.match(service, /sourceKey = `\$\{sourceType\}:\$\{sourceId\}`/);
  assert.match(service, /status !== "OPEN"/);
  assert.match(service, /Fiscal period .* is/);
  for (const type of ["SALE", "PURCHASE", "SALE_RETURN", "PURCHASE_RETURN", "PAYMENT", "PARTY_SETTLEMENT", "INCOME", "EXPENSE", "BANK_OPENING"]) assert.match(service, new RegExp(`sourceType: "${type}"`));
  assert.match(service, /Automatic journal .* is not balanced/);
});

test("manual journals link to chart accounts and obey fiscal locks", () => {
  assert.match(operations, /linkJournalAccounts/);
  assert.match(operations, /account\.allowManual/);
  assert.match(operations, /accounting\.assertPeriodOpen/);
  assert.match(operations, /fiscalPeriodId: period\.id/);
  assert.match(operations, /chartAccounts/);
});

test("journal-backed statements, API, backup and frontend expose phase 11", () => {
  const routes = read(path.join(backendRoot, "src/modules/finance/finance.routes.js"));
  const controller = read(path.join(backendRoot, "src/modules/finance/finance.controller.js"));
  const docs = read(path.join(backendRoot, "src/docs/api.docs.js"));
  const backup = read(path.join(backendRoot, "src/modules/backup/backup.controller.js"));
  const app = read(path.join(frontendRoot, "frontend/src/App.jsx"));
  const sidebar = read(path.join(frontendRoot, "frontend/src/data/SidebarData.js"));
  const page = read(path.join(frontendRoot, "frontend/src/pages/finance&accounts/AccountingSetup.jsx"));
  const client = read(path.join(frontendRoot, "frontend/src/services/accountingService.js"));

  assert.match(routes, /"\/accounting\/sync"/);
  assert.match(routes, /"\/fiscal-periods\/:id\/lock"/);
  assert.match(routes, /"\/financial-statements"/);
  assert.match(controller, /accounting\.getFinancialStatements/);
  assert.match(controller, /accounting\.getGeneralLedger/);
  assert.match(service, /journalEntry: \{ status: "POSTED"/);
  assert.match(docs, /"\/finance\/general-ledger"/);
  assert.match(docs, /"\/finance\/fiscal-periods\/\{id\}\/lock"/);
  assert.match(backup, /chartOfAccounts/);
  assert.match(backup, /fiscalPeriods/);
  assert.match(app, /AccountingSetup/);
  assert.match(sidebar, /Accounting Control/);
  assert.match(page, /Sync Posting/);
  assert.match(page, /Locked periods are permanently immutable/);
  assert.match(client, /\/finance\/accounting\/sync/);
});

test("automatic source entry creates one balanced posted journal in an open period", async () => {
  const { postSourceEntryTx } = loadPure();
  const created = [];
  const tx = {
    journalEntry: {
      findFirst: async () => null,
      create: async ({ data }) => { created.push(data); return { id: "je-1", ...data, lines: data.lines.create }; },
    },
    fiscalPeriod: {
      findFirst: async () => ({ id: "period-1", name: "2026-07", status: "OPEN" }),
    },
  };
  const result = await postSourceEntryTx(tx, {
    companyId: "company-1",
    sourceType: "TEST_SOURCE",
    sourceId: "source-1",
    entryDate: "2026-07-25",
    description: "Test automatic posting",
    lines: [
      { accountId: "a1", accountType: "CASH", accountCode: "1000", accountName: "Cash", debit: 25, credit: 0 },
      { accountId: "a2", accountType: "REVENUE", accountCode: "4000", accountName: "Revenue", debit: 0, credit: 25 },
    ],
  });
  assert.equal(result.duplicate, false);
  assert.equal(created.length, 1);
  assert.equal(created[0].status, "POSTED");
  assert.equal(created[0].sourceKey, "TEST_SOURCE:source-1");
  assert.equal(created[0].fiscalPeriodId, "period-1");
  assert.equal(Number(created[0].totalDebit), 25);
  assert.equal(Number(created[0].totalCredit), 25);
});

test("automatic posting rejects a closed fiscal period", async () => {
  const { postSourceEntryTx } = loadPure();
  const tx = {
    journalEntry: { findFirst: async () => null },
    fiscalPeriod: { findFirst: async () => ({ id: "period-1", name: "2026-07", status: "CLOSED" }) },
  };
  await assert.rejects(() => postSourceEntryTx(tx, {
    companyId: "company-1", sourceType: "TEST", sourceId: "1", entryDate: "2026-07-25", description: "Locked",
    lines: [
      { accountId: "a1", accountType: "OTHER", accountCode: "1000", accountName: "A", debit: 1, credit: 0 },
      { accountId: "a2", accountType: "OTHER", accountCode: "2000", accountName: "B", debit: 0, credit: 1 },
    ],
  }), /Fiscal period 2026-07 is closed/);
});

test("posted automatic sources cannot be silently edited or deleted", async () => {
  const { assertSourceMutable } = loadPure();
  const db = {
    journalEntry: {
      findFirst: async ({ where }) => ({ id: "journal-1", entryNo: `AUTO-${where.sourceKey}` }),
    },
  };
  await assert.rejects(
    () => assertSourceMutable({ companyId: "company-1", sourceType: "INCOME", sourceId: "income-1", db }),
    /use a reversing or adjustment journal instead/,
  );
  const controller = read(path.join(backendRoot, "src/modules/finance/finance.controller.js"));
  assert.match(controller, /assertSourceMutable\(\{ companyId: req\.user\.companyId, sourceType: "INCOME"/);
  assert.match(controller, /assertSourceMutable\(\{ companyId: req\.user\.companyId, sourceType: "EXPENSE"/);
});

test("contra revenue and natural account sides are signed correctly", () => {
  const { categoryAmount } = loadPure();
  assert.equal(categoryAmount({ debit: 0, credit: 100 }, "REVENUE"), 100);
  assert.equal(categoryAmount({ debit: 25, credit: 0 }, "REVENUE"), -25);
  assert.equal(categoryAmount({ debit: 80, credit: 10 }, "ASSET"), 70);
  assert.equal(categoryAmount({ debit: 5, credit: 45 }, "LIABILITY"), 40);
});

test("closing a fiscal period catches up all automatic posting batches", () => {
  const controller = read(path.join(backendRoot, "src/modules/finance/accounting.controller.js"));
  assert.match(service, /syncAccountingUntilCaughtUp/);
  assert.match(service, /maxPasses = 50/);
  assert.match(controller, /syncAccountingUntilCaughtUp/);
});


test("manufacturing reversal journals have distinct entry numbers and preserve original posting idempotency", async () => {
  const { postSourceEntryTx } = loadPure();
  const created = [];
  const tx = {
    journalEntry: {
      findFirst: async ({ where }) => created.find(row => row.companyId === where.companyId && row.sourceKey === where.sourceKey) || null,
      create: async ({ data }) => {
        assert.ok(!created.some(row => row.companyId === data.companyId &&
          (row.entryNo === data.entryNo || row.requestId === data.requestId || row.sourceKey === data.sourceKey)),
          "Duplicate journal identity");
        const row = { ...data, id: `je-${created.length + 1}`, lines: data.lines.create };
        created.push(row);
        return row;
      },
    },
    fiscalPeriod: { findFirst: async () => ({ id: "period-1", name: "2026-07", status: "OPEN" }) },
  };
  const sourceId = "abcdef12-3456-4000-8000-000000000001";
  const payload = {
    companyId: "company-1", sourceType: "MANUFACTURING", sourceId,
    entryDate: "2026-07-25", description: "Production",
    lines: [
      { accountId: "a1", accountType: "INVENTORY", accountCode: "1200", accountName: "Inventory", debit: 8, credit: 0 },
      { accountId: "a2", accountType: "INVENTORY", accountCode: "1200", accountName: "Inventory", debit: 0, credit: 8 },
    ],
  };
  const original = await postSourceEntryTx(tx, payload);
  assert.equal(original.journalEntry.entryNo, "AUTO-MANUFACT-abcdef123456");
  const reversePayload = { ...payload, sourceType: "MANUFACTURING_REVERSAL", description: "Reversal", requestHash: "qa-reversal-hash",
    lines: payload.lines.map(line => ({ ...line, debit: line.credit, credit: line.debit })) };
  const reversal = await postSourceEntryTx(tx, reversePayload);
  assert.equal(reversal.duplicate, false);
  assert.equal(reversal.journalEntry.entryNo, `AUTO-MFGREV-${sourceId}`);
  assert.equal(reversal.journalEntry.sourceKey, `MANUFACTURING_REVERSAL:${sourceId}`);
  assert.equal(reversal.journalEntry.requestId, `AUTO:MANUFACTURING_REVERSAL:${sourceId}`);
  assert.equal(reversal.journalEntry.totalDebit, 8);
  assert.equal(reversal.journalEntry.totalCredit, 8);
  assert.deepEqual(reversal.journalEntry.lines.map(line => [line.debit, line.credit]), [[0, 8], [8, 0]]);
  assert.equal((await postSourceEntryTx(tx, payload)).duplicate, true);
  const retry = await postSourceEntryTx(tx, reversePayload);
  assert.equal(retry.duplicate, true);
  assert.equal(retry.journalEntry.id, reversal.journalEntry.id);
  await assert.rejects(() => postSourceEntryTx(tx, { ...reversePayload, requestHash: "changed" }), /different payload/);
  assert.equal(created.length, 2);
  const otherId = "abcdef12-3456-4000-8000-000000000002";
  const another = await postSourceEntryTx(tx, { ...reversePayload, sourceId: otherId });
  assert.notEqual(another.journalEntry.entryNo, reversal.journalEntry.entryNo);
  assert.equal(created.length, 3);
});
