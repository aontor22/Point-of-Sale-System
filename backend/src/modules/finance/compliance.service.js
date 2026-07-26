const crypto = require("crypto");
const prisma = require("../../config/prisma");
const accounting = require("./accounting.service");

const money = accounting.money;
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const normalizeDate = (value, fallback = new Date()) => {
  const date = value ? new Date(value) : fallback;
  if (Number.isNaN(date.getTime())) throw httpError(400, "Date is invalid");
  return date;
};
const dateOnly = (value) => {
  const date = normalizeDate(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};
const endOfDay = (value) => {
  const date = normalizeDate(value);
  date.setUTCHours(23, 59, 59, 999);
  return date;
};
const hashPayload = (payload) => crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
const runSerializable = async (work) => {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, { isolationLevel: "Serializable", maxWait: 5000, timeout: 30000 });
    } catch (error) {
      lastError = error;
      if (error?.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw lastError;
};

const TAX_TYPES = new Set(["OUTPUT_VAT", "INPUT_VAT", "WITHHOLDING", "OTHER"]);

const systemAccountMap = async (tx, companyId, userId = null) => {
  const accounts = await accounting.ensureDefaultAccounts(tx, companyId, userId);
  return new Map(accounts.filter((item) => item.systemKey).map((item) => [item.systemKey, item]));
};
const makeLine = (account, debit = 0, credit = 0, memo = null) => ({
  accountId: account.id,
  accountType: account.accountType,
  accountCode: account.code,
  accountName: account.name,
  debit: money(debit),
  credit: money(credit),
  memo,
});

const ensureDefaultTaxCodes = async (tx, companyId, userId = null) => {
  const accounts = await systemAccountMap(tx, companyId, userId);
  const defaults = [
    ["VAT-OUTPUT", "Output VAT", "OUTPUT_VAT", "SALES_TAX_PAYABLE"],
    ["VAT-INPUT", "Input VAT", "INPUT_VAT", "INPUT_TAX_RECEIVABLE"],
    ["WHT-PAY", "Withholding Tax Payable", "WITHHOLDING", "WITHHOLDING_TAX_PAYABLE"],
  ];
  if (tx.taxCode?.createMany) {
    await tx.taxCode.createMany({
      data: defaults.map(([code, name, type, systemKey]) => ({
        id: crypto.randomUUID(), companyId, code, name, type, rate: 0,
        accountId: accounts.get(systemKey).id, createdById: userId || null,
      })),
      skipDuplicates: true,
    });
  }
  return tx.taxCode?.findMany
    ? tx.taxCode.findMany({ where: { companyId }, include: { account: true }, orderBy: { code: "asc" } })
    : [];
};

const listTaxCodes = async ({ companyId, active }) => runSerializable(async (tx) => {
  await ensureDefaultTaxCodes(tx, companyId);
  return {
    taxCodes: await tx.taxCode.findMany({
      where: { companyId, ...(active !== undefined && { active: String(active) !== "false" }) },
      include: { account: true }, orderBy: { code: "asc" },
    }),
  };
});

const validateTaxAccount = async (tx, companyId, accountId) => {
  const account = await tx.chartOfAccount.findFirst({ where: { id: accountId, companyId, active: true } });
  if (!account) throw httpError(400, "Tax account is invalid or belongs to another company");
  return account;
};

const createTaxCode = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const code = String(payload.code || "").trim().toUpperCase();
  const name = String(payload.name || "").trim();
  const type = String(payload.type || "").toUpperCase();
  const rate = Number(payload.rate || 0);
  if (!code || !name || !TAX_TYPES.has(type)) throw httpError(400, "Code, name and valid tax type are required");
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw httpError(400, "Tax rate must be between 0 and 100");
  await validateTaxAccount(tx, companyId, payload.accountId);
  return tx.taxCode.create({
    data: { companyId, code, name, type, rate, inclusive: Boolean(payload.inclusive), accountId: payload.accountId, active: payload.active !== false, createdById: userId || null },
    include: { account: true },
  });
});

const updateTaxCode = async ({ companyId, id, payload }) => runSerializable(async (tx) => {
  const existing = await tx.taxCode.findFirst({ where: { id, companyId } });
  if (!existing) throw httpError(404, "Tax code not found");
  const data = {};
  if (payload.name !== undefined) data.name = String(payload.name || "").trim();
  if (payload.rate !== undefined) {
    const rate = Number(payload.rate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw httpError(400, "Tax rate must be between 0 and 100");
    data.rate = rate;
  }
  if (payload.inclusive !== undefined) data.inclusive = Boolean(payload.inclusive);
  if (payload.active !== undefined) data.active = Boolean(payload.active);
  if (payload.accountId !== undefined) {
    await validateTaxAccount(tx, companyId, payload.accountId);
    data.accountId = payload.accountId;
  }
  return tx.taxCode.update({ where: { id }, data, include: { account: true } });
});

const calculateExpectedOutputVat = async (tx, companyId, startDate, endDate) => {
  const range = { gte: dateOnly(startDate), lte: endOfDay(endDate) };
  const [sales, returns] = await Promise.all([
    tx.sale.aggregate({
      where: { companyId, status: { in: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED"] }, createdAt: range },
      _sum: { tax: true },
    }),
    tx.saleReturn.aggregate({
      where: { companyId, createdAt: range },
      _sum: { taxAmount: true, exchangeTax: true },
    }),
  ]);
  return money(Number(sales._sum.tax || 0) - Number(returns._sum.taxAmount || 0) + Number(returns._sum.exchangeTax || 0));
};

const taxAccountMovement = async (tx, { companyId, accountId, startDate, endDate }) => {
  const aggregate = await tx.journalLine.aggregate({
    where: {
      companyId, accountId,
      journalEntry: { status: "POSTED", entryDate: { gte: dateOnly(startDate), lte: endOfDay(endDate) }, sourceType: { not: "PERIOD_CLOSE" } },
    },
    _sum: { debit: true, credit: true },
  });
  return { debit: money(aggregate._sum.debit), credit: money(aggregate._sum.credit) };
};

const syncTaxAccountingTx = async (tx, { companyId, userId = null, period }) => {
  const accounts = await systemAccountMap(tx, companyId, userId);
  const expectedOutputVat = await calculateExpectedOutputVat(tx, companyId, period.startDate, period.endDate);
  const vatAccount = accounts.get("SALES_TAX_PAYABLE");
  const movement = await taxAccountMovement(tx, { companyId, accountId: vatAccount.id, startDate: period.startDate, endDate: period.endDate });
  const postedOutputVat = money(movement.credit - movement.debit);
  const difference = money(expectedOutputVat - postedOutputVat);
  if (Math.abs(difference) < 0.01) return { expectedOutputVat, postedOutputVat, difference: 0, journalEntry: null };
  const revenue = accounts.get("SALES_REVENUE");
  const sourceId = `${period.id}:${expectedOutputVat}:${postedOutputVat}`;
  const lines = difference > 0
    ? [makeLine(revenue, difference, 0, "Reclassify gross sales to output VAT"), makeLine(vatAccount, 0, difference, "Output VAT payable")]
    : [makeLine(vatAccount, -difference, 0, "Reduce output VAT payable"), makeLine(revenue, 0, -difference, "Reverse excess VAT reclassification")];
  const result = await accounting.postSourceEntryTx(tx, {
    companyId, userId, sourceType: "TAX_RECLASS", sourceId, entryDate: period.endDate,
    description: `Output VAT reclassification - ${period.name}`, lines,
  });
  return { expectedOutputVat, postedOutputVat: money(postedOutputVat + difference), difference: 0, journalEntry: result.journalEntry };
};

const syncTaxAccounting = async ({ companyId, userId, fiscalPeriodId }) => runSerializable(async (tx) => {
  const period = await tx.fiscalPeriod.findFirst({ where: { id: fiscalPeriodId, companyId } });
  if (!period) throw httpError(404, "Fiscal period not found");
  if (period.status !== "OPEN") throw httpError(409, "Tax reclassification requires an open fiscal period");
  return syncTaxAccountingTx(tx, { companyId, userId, period });
});

const getTaxSummary = async ({ companyId, userId = null, startDate, endDate }) => runSerializable(async (tx) => {
  await ensureDefaultTaxCodes(tx, companyId, userId);
  const start = startDate || new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const end = endDate || new Date();
  const taxCodes = await tx.taxCode.findMany({ where: { companyId, active: true }, include: { account: true }, orderBy: { code: "asc" } });
  const items = [];
  for (const code of taxCodes) {
    const movement = await taxAccountMovement(tx, { companyId, accountId: code.accountId, startDate: start, endDate: end });
    const amount = code.account.normalBalance === "DEBIT" ? money(movement.debit - movement.credit) : money(movement.credit - movement.debit);
    items.push({ ...code, debit: movement.debit, credit: movement.credit, amount });
  }
  const expectedOutputVat = await calculateExpectedOutputVat(tx, companyId, start, end);
  const outputVat = money(items.filter((item) => item.type === "OUTPUT_VAT").reduce((sum, item) => sum + item.amount, 0));
  const inputVat = money(items.filter((item) => item.type === "INPUT_VAT").reduce((sum, item) => sum + item.amount, 0));
  const withholding = money(items.filter((item) => item.type === "WITHHOLDING").reduce((sum, item) => sum + item.amount, 0));
  return { items, summary: { expectedOutputVat, postedOutputVat: outputVat, outputDifference: money(expectedOutputVat - outputVat), inputVat, withholding, netVatPayable: money(outputVat - inputVat) } };
});

const createTaxAdjustment = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const requestId = String(payload.requestId || "").trim();
  if (requestId.length < 8 || requestId.length > 120) throw httpError(400, "A stable requestId of 8-120 characters is required");
  const amount = money(payload.amount);
  if (amount <= 0) throw httpError(400, "Tax adjustment amount must be greater than zero");
  const direction = String(payload.direction || "INCREASE").toUpperCase();
  if (!new Set(["INCREASE", "DECREASE"]).has(direction)) throw httpError(400, "Tax adjustment direction is invalid");
  const taxCode = await tx.taxCode.findFirst({ where: { id: payload.taxCodeId, companyId, active: true }, include: { account: true } });
  if (!taxCode) throw httpError(404, "Tax code not found");
  const offset = await validateTaxAccount(tx, companyId, payload.offsetAccountId);
  if (offset.id === taxCode.accountId) throw httpError(400, "Tax and offset accounts must be different");
  const taxIsDebit = taxCode.account.normalBalance === "DEBIT";
  const increaseTaxDebit = direction === "INCREASE" ? taxIsDebit : !taxIsDebit;
  const lines = increaseTaxDebit
    ? [makeLine(taxCode.account, amount, 0, payload.description), makeLine(offset, 0, amount, payload.description)]
    : [makeLine(offset, amount, 0, payload.description), makeLine(taxCode.account, 0, amount, payload.description)];
  const adjustmentHash = hashPayload({ taxCodeId: taxCode.id, offsetAccountId: offset.id, direction, amount, taxDate: dateOnly(payload.taxDate || new Date()).toISOString(), description: String(payload.description || "").trim() });
  const result = await accounting.postSourceEntryTx(tx, {
    companyId, userId, sourceType: "TAX_ADJUSTMENT", sourceId: requestId, requestHash: adjustmentHash,
    entryDate: payload.taxDate || new Date(), description: String(payload.description || `${taxCode.name} adjustment`).trim(), lines,
  });
  return { journalEntry: result.journalEntry, duplicate: result.duplicate };
});

const normalizeStatementLines = (lines) => {
  if (!Array.isArray(lines) || !lines.length) throw httpError(400, "At least one bank statement line is required");
  if (lines.length > 2000) throw httpError(400, "A reconciliation supports at most 2000 statement lines");
  return lines.map((line, index) => {
    const amount = money(line.amount);
    if (!amount) throw httpError(400, `Statement line ${index + 1} amount cannot be zero`);
    return { lineNo: index + 1, transactionDate: dateOnly(line.transactionDate), reference: String(line.reference || "").trim() || null, description: String(line.description || "").trim() || null, amount };
  });
};

const listBankReconciliations = async ({ companyId, bankAccountId, status, limit = 100 }) => ({
  reconciliations: await prisma.bankReconciliation.findMany({
    where: { companyId, ...(bankAccountId && { bankAccountId }), ...(status && { status: String(status).toUpperCase() }) },
    include: { bankAccount: true, lines: { include: { matchedTransaction: true }, orderBy: { lineNo: "asc" } } },
    orderBy: { statementEndDate: "desc" }, take: Math.min(Math.max(Number(limit || 100), 1), 500),
  }),
});

const createBankReconciliation = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const requestId = String(payload.requestId || "").trim();
  if (requestId.length < 8 || requestId.length > 120) throw httpError(400, "A stable requestId of 8-120 characters is required");
  const start = dateOnly(payload.statementStartDate);
  const end = dateOnly(payload.statementEndDate);
  if (end < start) throw httpError(400, "Statement end date must be on or after start date");
  const bankAccount = await tx.bankAccount.findFirst({ where: { id: payload.bankAccountId, companyId, status: true } });
  if (!bankAccount) throw httpError(404, "Bank account not found");
  const lines = normalizeStatementLines(payload.lines);
  const canonical = { bankAccountId: bankAccount.id, start: start.toISOString(), end: end.toISOString(), opening: money(payload.statementOpeningBalance), closing: money(payload.statementClosingBalance), lines };
  const requestHash = hashPayload(canonical);
  const existing = await tx.bankReconciliation.findFirst({ where: { companyId, requestId }, include: { lines: true, bankAccount: true } });
  if (existing) {
    if (existing.requestHash !== requestHash) throw httpError(409, "requestId was already used with a different reconciliation payload");
    return { reconciliation: existing, duplicate: true };
  }
  const overlap = await tx.bankReconciliation.findFirst({ where: { companyId, bankAccountId: bankAccount.id, status: { not: "VOIDED" }, statementStartDate: { lte: end }, statementEndDate: { gte: start } } });
  if (overlap) throw httpError(409, "Bank reconciliation overlaps an existing statement period");
  const statementCalculated = money(money(payload.statementOpeningBalance) + lines.reduce((sum, item) => sum + item.amount, 0));
  if (statementCalculated !== money(payload.statementClosingBalance)) throw httpError(400, `Statement lines calculate to ${statementCalculated}, not the supplied closing balance`);
  const reconciliation = await tx.bankReconciliation.create({
    data: {
      companyId, bankAccountId: bankAccount.id, requestId, requestHash, statementStartDate: start, statementEndDate: end,
      statementOpeningBalance: money(payload.statementOpeningBalance), statementClosingBalance: money(payload.statementClosingBalance), note: String(payload.note || "").trim() || null,
      createdById: userId || null, lines: { create: lines.map((line) => ({ companyId, ...line })) },
    }, include: { bankAccount: true, lines: true },
  });
  return { reconciliation, duplicate: false };
});

const autoMatchBankReconciliation = async ({ companyId, id }) => runSerializable(async (tx) => {
  const reconciliation = await tx.bankReconciliation.findFirst({ where: { id, companyId }, include: { lines: true } });
  if (!reconciliation) throw httpError(404, "Bank reconciliation not found");
  if (reconciliation.status !== "DRAFT") throw httpError(409, "Only draft reconciliations can be matched");
  const transactions = await tx.bankTransaction.findMany({
    where: { companyId, bankAccountId: reconciliation.bankAccountId, type: { not: "OPENING" }, transactionAt: { gte: reconciliation.statementStartDate, lte: endOfDay(reconciliation.statementEndDate) } },
    orderBy: { transactionAt: "asc" },
  });
  const used = new Set(reconciliation.lines.filter((line) => line.matchedBankTransactionId).map((line) => line.matchedBankTransactionId));
  let matched = 0;
  for (const line of reconciliation.lines.filter((item) => item.status === "UNMATCHED")) {
    const lineDate = new Date(line.transactionDate).getTime();
    const candidate = transactions.find((txItem) => !used.has(txItem.id) && money(txItem.impact) === money(line.amount) && Math.abs(new Date(txItem.transactionAt).getTime() - lineDate) <= 3 * 86400000);
    if (!candidate) continue;
    used.add(candidate.id);
    matched += 1;
    await tx.bankStatementLine.update({ where: { id: line.id }, data: { matchedBankTransactionId: candidate.id, status: "MATCHED", matchNote: "Auto matched by amount and date" } });
  }
  return { matched, reconciliation: await tx.bankReconciliation.findUnique({ where: { id }, include: { bankAccount: true, lines: { include: { matchedTransaction: true }, orderBy: { lineNo: "asc" } } } }) };
});

const matchBankStatementLine = async ({ companyId, reconciliationId, lineId, payload }) => runSerializable(async (tx) => {
  const reconciliation = await tx.bankReconciliation.findFirst({ where: { id: reconciliationId, companyId } });
  if (!reconciliation) throw httpError(404, "Bank reconciliation not found");
  if (reconciliation.status !== "DRAFT") throw httpError(409, "Completed reconciliation lines are immutable");
  const line = await tx.bankStatementLine.findFirst({ where: { id: lineId, companyId, bankReconciliationId: reconciliationId } });
  if (!line) throw httpError(404, "Statement line not found");
  const action = String(payload.action || "MATCH").toUpperCase();
  if (action === "UNMATCH") return tx.bankStatementLine.update({ where: { id: line.id }, data: { matchedBankTransactionId: null, status: "UNMATCHED", matchNote: null } });
  if (action === "IGNORE") return tx.bankStatementLine.update({ where: { id: line.id }, data: { matchedBankTransactionId: null, status: "IGNORED", matchNote: String(payload.note || "Ignored with review").trim() } });
  const transaction = await tx.bankTransaction.findFirst({ where: { id: payload.bankTransactionId, companyId, bankAccountId: reconciliation.bankAccountId } });
  if (!transaction) throw httpError(400, "Bank transaction is invalid or belongs to another bank account");
  const transactionTime = new Date(transaction.transactionAt).getTime();
  if (transactionTime < new Date(reconciliation.statementStartDate).getTime() || transactionTime > endOfDay(reconciliation.statementEndDate).getTime()) throw httpError(409, "Book transaction falls outside the statement period");
  if (money(transaction.impact) !== money(line.amount)) throw httpError(409, "Statement and book transaction amounts must match exactly");
  const alreadyUsed = await tx.bankStatementLine.findFirst({ where: { companyId, matchedBankTransactionId: transaction.id, id: { not: line.id }, bankReconciliation: { is: { status: { in: ["DRAFT", "COMPLETED"] } } } } });
  if (alreadyUsed) throw httpError(409, "Bank transaction is already matched to another statement line");
  return tx.bankStatementLine.update({ where: { id: line.id }, data: { matchedBankTransactionId: transaction.id, status: "MATCHED", matchNote: String(payload.note || "Manual match").trim() } });
});

const reconciliationPreviewTx = async (tx, reconciliation) => {
  const lines = await tx.bankStatementLine.findMany({ where: { bankReconciliationId: reconciliation.id }, include: { matchedTransaction: true }, orderBy: { lineNo: "asc" } });
  const bankAccount = await tx.bankAccount.findFirst({ where: { id: reconciliation.bankAccountId, companyId: reconciliation.companyId } });
  const bookTransactions = await tx.bankTransaction.findMany({
    where: { companyId: reconciliation.companyId, bankAccountId: reconciliation.bankAccountId, transactionAt: { lte: endOfDay(reconciliation.statementEndDate) } },
    orderBy: { transactionAt: "asc" },
  });
  const bookBalance = money(bookTransactions.reduce((sum, item) => sum + Number(item.impact || 0), 0));
  const matchedIds = new Set(lines.filter((line) => line.status === "MATCHED" && line.matchedBankTransactionId).map((line) => line.matchedBankTransactionId));
  const periodBookTransactions = bookTransactions.filter((item) => item.type !== "OPENING" && new Date(item.transactionAt) >= new Date(reconciliation.statementStartDate));
  const outstandingBook = money(periodBookTransactions.filter((item) => !matchedIds.has(item.id)).reduce((sum, item) => sum + Number(item.impact || 0), 0));
  const adjustedStatementBalance = money(Number(reconciliation.statementClosingBalance) + outstandingBook);
  const difference = money(bookBalance - adjustedStatementBalance);
  const unmatchedStatementLines = lines.filter((line) => line.status === "UNMATCHED").length;
  return { lines, bookBalance, outstandingBook, adjustedStatementBalance, difference, unmatchedStatementLines, canComplete: unmatchedStatementLines === 0 && Math.abs(difference) < 0.01 };
};

const completeBankReconciliation = async ({ companyId, userId, id }) => runSerializable(async (tx) => {
  const reconciliation = await tx.bankReconciliation.findFirst({ where: { id, companyId } });
  if (!reconciliation) throw httpError(404, "Bank reconciliation not found");
  if (reconciliation.status === "COMPLETED") return { reconciliation, duplicate: true };
  if (reconciliation.status !== "DRAFT") throw httpError(409, "Bank reconciliation cannot be completed");
  const preview = await reconciliationPreviewTx(tx, reconciliation);
  if (!preview.canComplete) throw httpError(409, `Reconciliation is not balanced: ${preview.unmatchedStatementLines} unmatched line(s), difference ${preview.difference}`);
  const completed = await tx.bankReconciliation.update({
    where: { id }, data: { status: "COMPLETED", bookBalance: preview.bookBalance, adjustedStatementBalance: preview.adjustedStatementBalance, difference: preview.difference, completedAt: new Date(), completedById: userId || null, snapshot: preview },
    include: { bankAccount: true, lines: { include: { matchedTransaction: true }, orderBy: { lineNo: "asc" } } },
  });
  return { reconciliation: completed, duplicate: false };
});

const monthEndDate = (value) => {
  const date = dateOnly(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
};

const periodMonthEnds = (startValue, endValue) => {
  const start = monthEndDate(startValue);
  const end = monthEndDate(endValue);
  const months = [];
  for (let cursor = start; cursor <= end; cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 2, 0))) {
    months.push(new Date(cursor));
    if (months.length > 1200) throw httpError(409, "Fiscal period exceeds the depreciation safety limit");
  }
  return months;
};

const pendingDepreciationTx = async (tx, { companyId, period }) => {
  if (!tx.fixedAsset?.findMany) return { pendingDepreciationAssets: 0, pendingDepreciationMonths: 0 };
  const months = periodMonthEnds(period.startDate, period.endDate);
  if (!months.length) return { pendingDepreciationAssets: 0, pendingDepreciationMonths: 0 };
  const periodStart = months[0];
  const periodEnd = months[months.length - 1];
  const assets = await tx.fixedAsset.findMany({
    where: {
      companyId,
      placedInServiceDate: { lte: periodEnd },
      status: { in: ["ACTIVE", "FULLY_DEPRECIATED", "DISPOSED"] },
      OR: [{ disposalDate: null }, { disposalDate: { gte: period.startDate } }],
    },
    include: {
      depreciationEntries: {
        where: { periodDate: { lte: periodEnd } },
        orderBy: { periodDate: "asc" },
      },
    },
  });
  const affectedAssets = new Set();
  let pendingDepreciationMonths = 0;
  for (const asset of assets) {
    const serviceMonth = monthEndDate(asset.placedInServiceDate);
    const disposalMonth = asset.disposalDate ? monthEndDate(asset.disposalDate) : null;
    const entries = new Map(asset.depreciationEntries.map((entry) => [monthEndDate(entry.periodDate).toISOString().slice(0, 10), Number(entry.amount || 0)]));
    const depreciableBase = money(Number(asset.cost) - Number(asset.salvageValue));
    const monthlyAmount = Number(asset.usefulLifeMonths) > 0 ? money(depreciableBase / Number(asset.usefulLifeMonths)) : 0;
    let accumulated = money(asset.depreciationEntries
      .filter((entry) => monthEndDate(entry.periodDate) < periodStart)
      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0));
    for (const month of months) {
      if (month < serviceMonth || (disposalMonth && month > disposalMonth)) continue;
      const remaining = money(depreciableBase - accumulated);
      if (remaining <= 0 || monthlyAmount <= 0) break;
      const key = month.toISOString().slice(0, 10);
      if (entries.has(key)) {
        accumulated = Math.min(depreciableBase, money(accumulated + entries.get(key)));
        continue;
      }
      pendingDepreciationMonths += 1;
      affectedAssets.add(asset.id);
      accumulated = Math.min(depreciableBase, money(accumulated + Math.min(monthlyAmount, remaining)));
    }
  }
  return { pendingDepreciationAssets: affectedAssets.size, pendingDepreciationMonths };
};

const periodClosePreviewTx = async (tx, { companyId, period }) => {
  const drafts = await tx.journalEntry.count({ where: { companyId, status: "DRAFT", entryDate: { gte: period.startDate, lte: endOfDay(period.endDate) } } });
  const rows = await tx.journalLine.findMany({
    where: {
      companyId,
      accountId: { not: null },
      journalEntry: { status: "POSTED", entryDate: { gte: period.startDate, lte: endOfDay(period.endDate) }, sourceType: { notIn: ["PERIOD_CLOSE", "RETAINED_EARNINGS_TRANSFER"] } },
      account: { is: { category: { in: ["REVENUE", "EXPENSE"] } } },
    },
    include: { account: true },
  });
  const grouped = new Map();
  for (const row of rows) {
    if (!row.account) continue;
    const current = grouped.get(row.accountId) || { account: row.account, debit: 0, credit: 0 };
    current.debit = money(current.debit + Number(row.debit || 0));
    current.credit = money(current.credit + Number(row.credit || 0));
    grouped.set(row.accountId, current);
  }
  const items = [...grouped.values()].map((item) => ({ ...item, netDebit: money(item.debit - item.credit) })).filter((item) => Math.abs(item.netDebit) >= 0.01);
  const rawRevenue = money(items.filter((item) => item.account.category === "REVENUE").reduce((sum, item) => sum + accounting.categoryAmount({ debit: item.debit, credit: item.credit }, "REVENUE"), 0));
  const expenses = money(items.filter((item) => item.account.category === "EXPENSE").reduce((sum, item) => sum + accounting.categoryAmount({ debit: item.debit, credit: item.credit }, "EXPENSE"), 0));
  const accounts = await systemAccountMap(tx, companyId);
  const expectedOutputVat = await calculateExpectedOutputVat(tx, companyId, period.startDate, period.endDate);
  const vatMovement = await taxAccountMovement(tx, { companyId, accountId: accounts.get("SALES_TAX_PAYABLE").id, startDate: period.startDate, endDate: period.endDate });
  const postedOutputVat = money(vatMovement.credit - vatMovement.debit);
  const pendingTaxReclassification = money(expectedOutputVat - postedOutputVat);
  const revenue = money(rawRevenue - pendingTaxReclassification);
  const netIncome = money(revenue - expenses);
  const draftReconciliations = await tx.bankReconciliation.count({ where: { companyId, status: "DRAFT", statementEndDate: { lte: period.endDate } } });
  const startMonth = `${period.startDate.getUTCFullYear()}-${String(period.startDate.getUTCMonth() + 1).padStart(2, "0")}`;
  const endMonth = `${period.endDate.getUTCFullYear()}-${String(period.endDate.getUTCMonth() + 1).padStart(2, "0")}`;
  const unpostedPayrolls = tx.payroll?.count ? await tx.payroll.count({ where: { companyId, accountingStatus: "UNPOSTED", payrollMonth: { gte: startMonth, lte: endMonth } } }) : 0;
  const depreciation = await pendingDepreciationTx(tx, { companyId, period });
  return {
    items, drafts, rawRevenue, revenue, expenses, netIncome, expectedOutputVat, postedOutputVat,
    pendingTaxReclassification, draftReconciliations, unpostedPayrolls,
    pendingDepreciationAssets: depreciation.pendingDepreciationAssets,
    pendingDepreciationMonths: depreciation.pendingDepreciationMonths,
    canClose: drafts === 0 && draftReconciliations === 0 && unpostedPayrolls === 0 && depreciation.pendingDepreciationMonths === 0,
  };
};

const getPeriodClosePreview = async ({ companyId, id }) => runSerializable(async (tx) => {
  const period = await tx.fiscalPeriod.findFirst({ where: { id, companyId } });
  if (!period) throw httpError(404, "Fiscal period not found");
  return { period, ...(await periodClosePreviewTx(tx, { companyId, period })) };
});

const closeFiscalPeriod = async ({ companyId, userId, id }) => {
  await accounting.syncAccountingUntilCaughtUp({ companyId, userId, limit: 1000 });
  return runSerializable(async (tx) => {
    const period = await tx.fiscalPeriod.findFirst({ where: { id, companyId } });
    if (!period) throw httpError(404, "Fiscal period not found");
    if (period.status === "LOCKED") throw httpError(409, "Locked periods cannot be changed");
    if (period.status === "CLOSED") return { fiscalPeriod: period, duplicate: true };
    await syncTaxAccountingTx(tx, { companyId, userId, period });
    const preview = await periodClosePreviewTx(tx, { companyId, period });
    if (!preview.canClose) throw httpError(409, `Resolve ${preview.drafts} draft journal(s), ${preview.draftReconciliations} draft bank reconciliation(s), ${preview.unpostedPayrolls} unposted payroll(s), and ${preview.pendingDepreciationMonths} pending depreciation month(s) across ${preview.pendingDepreciationAssets} asset(s) before closing this period`);
    const accounts = await systemAccountMap(tx, companyId, userId);
    const closeLines = [];
    let closeDebit = 0; let closeCredit = 0;
    for (const item of preview.items) {
      if (item.netDebit > 0) { closeLines.push(makeLine(item.account, 0, item.netDebit, "Close temporary account")); closeCredit += item.netDebit; }
      else { closeLines.push(makeLine(item.account, -item.netDebit, 0, "Close temporary account")); closeDebit += -item.netDebit; }
    }
    const incomeSummary = accounts.get("INCOME_SUMMARY");
    const retained = accounts.get("RETAINED_EARNINGS");
    let closingJournal = null; let retainedJournal = null;
    const balancing = money(closeDebit - closeCredit);
    if (Math.abs(balancing) >= 0.01) {
      if (balancing > 0) closeLines.push(makeLine(incomeSummary, 0, balancing, "Period net income"));
      else closeLines.push(makeLine(incomeSummary, -balancing, 0, "Period net loss"));
    }
    if (closeLines.length >= 2) {
      closingJournal = (await accounting.postSourceEntryTx(tx, { companyId, userId, sourceType: "PERIOD_CLOSE", sourceId: period.id, entryDate: period.endDate, description: `Close revenue and expense accounts - ${period.name}`, lines: closeLines })).journalEntry;
      const netIncome = preview.netIncome;
      if (Math.abs(netIncome) >= 0.01) {
        const transferLines = netIncome > 0
          ? [makeLine(incomeSummary, netIncome, 0, "Transfer profit"), makeLine(retained, 0, netIncome, "Retained earnings")]
          : [makeLine(retained, -netIncome, 0, "Retained loss"), makeLine(incomeSummary, 0, -netIncome, "Transfer loss")];
        retainedJournal = (await accounting.postSourceEntryTx(tx, { companyId, userId, sourceType: "RETAINED_EARNINGS_TRANSFER", sourceId: period.id, entryDate: period.endDate, description: `Transfer net income to retained earnings - ${period.name}`, lines: transferLines })).journalEntry;
      }
    }
    const fiscalPeriod = await tx.fiscalPeriod.update({
      where: { id }, data: { status: "CLOSED", closedAt: new Date(), closedById: userId || null, closingJournalId: closingJournal?.id || null, retainedEarningsJournalId: retainedJournal?.id || null, closedNetIncome: preview.netIncome, closeSnapshot: { revenue: preview.revenue, expenses: preview.expenses, netIncome: preview.netIncome, unpostedPayrolls: preview.unpostedPayrolls, pendingDepreciationAssets: preview.pendingDepreciationAssets, pendingDepreciationMonths: preview.pendingDepreciationMonths, tax: await getTaxSummaryTx(tx, companyId, period.startDate, period.endDate) } },
    });
    return { fiscalPeriod, closingJournal, retainedEarningsJournal: retainedJournal, duplicate: false };
  });
};

const getTaxSummaryTx = async (tx, companyId, startDate, endDate) => {
  const accounts = await systemAccountMap(tx, companyId);
  const output = await taxAccountMovement(tx, { companyId, accountId: accounts.get("SALES_TAX_PAYABLE").id, startDate, endDate });
  const input = await taxAccountMovement(tx, { companyId, accountId: accounts.get("INPUT_TAX_RECEIVABLE").id, startDate, endDate });
  return { outputVat: money(output.credit - output.debit), inputVat: money(input.debit - input.credit), netVatPayable: money(output.credit - output.debit - input.debit + input.credit) };
};

const reopenFiscalPeriod = async ({ companyId, userId, id }) => runSerializable(async (tx) => {
  const period = await tx.fiscalPeriod.findFirst({ where: { id, companyId } });
  if (!period) throw httpError(404, "Fiscal period not found");
  if (period.status === "LOCKED") throw httpError(409, "Locked periods are immutable");
  if (period.status === "OPEN") return { fiscalPeriod: period, duplicate: true };
  const ids = [period.closingJournalId, period.retainedEarningsJournalId].filter(Boolean);
  if (ids.length) await tx.journalEntry.updateMany({ where: { companyId, id: { in: ids }, status: "POSTED" }, data: { status: "VOIDED", voidedAt: new Date(), voidedById: userId || null } });
  const fiscalPeriod = await tx.fiscalPeriod.update({ where: { id }, data: { status: "OPEN", closedAt: null, closedById: null, closingJournalId: null, retainedEarningsJournalId: null, closedNetIncome: null, closeSnapshot: null } });
  return { fiscalPeriod, duplicate: false };
});

module.exports = {
  ensureDefaultTaxCodes,
  listTaxCodes,
  createTaxCode,
  updateTaxCode,
  getTaxSummary,
  createTaxAdjustment,
  syncTaxAccounting,
  listBankReconciliations,
  createBankReconciliation,
  autoMatchBankReconciliation,
  matchBankStatementLine,
  completeBankReconciliation,
  getPeriodClosePreview,
  closeFiscalPeriod,
  reopenFiscalPeriod,
  reconciliationPreviewTx,
  periodClosePreviewTx,
  periodMonthEnds,
  pendingDepreciationTx,
};
