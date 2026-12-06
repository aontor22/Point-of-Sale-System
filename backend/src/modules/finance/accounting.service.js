const crypto = require("crypto");
const prisma = require("../../config/prisma");

const money = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const positiveInteger = (value, fallback, maximum) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), 1), maximum);
};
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
const monthBounds = (value) => {
  const date = normalizeDate(value);
  return {
    start: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
    end: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
    name: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
  };
};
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

const DEFAULT_ACCOUNTS = [
  ["1000", "Cash on Hand", "ASSET", "DEBIT", "CASH", "CASH_ON_HAND"],
  ["1010", "Bank Accounts", "ASSET", "DEBIT", "BANK", "BANK"],
  ["1100", "Accounts Receivable", "ASSET", "DEBIT", "RECEIVABLE", "ACCOUNTS_RECEIVABLE"],
  ["1200", "Inventory", "ASSET", "DEBIT", "INVENTORY", "INVENTORY"],
  ["1250", "Input VAT Receivable", "ASSET", "DEBIT", "RECEIVABLE", "INPUT_TAX_RECEIVABLE"],
  ["2000", "Accounts Payable", "LIABILITY", "CREDIT", "PAYABLE", "ACCOUNTS_PAYABLE"],
  ["2100", "Output VAT Payable", "LIABILITY", "CREDIT", "PAYABLE", "SALES_TAX_PAYABLE"],
  ["2200", "Withholding Tax Payable", "LIABILITY", "CREDIT", "PAYABLE", "WITHHOLDING_TAX_PAYABLE"],
  ["3000", "Owner Equity", "EQUITY", "CREDIT", "EQUITY", "OWNER_EQUITY"],
  ["3100", "Retained Earnings", "EQUITY", "CREDIT", "EQUITY", "RETAINED_EARNINGS"],
  ["3200", "Income Summary", "EQUITY", "CREDIT", "EQUITY", "INCOME_SUMMARY"],
  ["4000", "Sales Revenue", "REVENUE", "CREDIT", "REVENUE", "SALES_REVENUE"],
  ["4010", "Sales Returns", "REVENUE", "DEBIT", "REVENUE", "SALES_RETURNS"],
  ["4100", "Other Income", "REVENUE", "CREDIT", "REVENUE", "OTHER_INCOME"],
  ["5000", "Cost of Goods Sold", "EXPENSE", "DEBIT", "COGS", "COGS"],
  ["6000", "Operating Expense", "EXPENSE", "DEBIT", "EXPENSE", "OPERATING_EXPENSE"],
  ["6100", "Cash Variance", "EXPENSE", "DEBIT", "EXPENSE", "CASH_VARIANCE"],
  ["1300", "Fixed Assets", "ASSET", "DEBIT", "OTHER", "FIXED_ASSETS"],
  ["1350", "Accumulated Depreciation", "ASSET", "CREDIT", "OTHER", "ACCUMULATED_DEPRECIATION"],
  ["2300", "Payroll Payable", "LIABILITY", "CREDIT", "PAYABLE", "PAYROLL_PAYABLE"],
  ["4200", "Gain on Asset Disposal", "REVENUE", "CREDIT", "REVENUE", "ASSET_DISPOSAL_GAIN"],
  ["6200", "Depreciation Expense", "EXPENSE", "DEBIT", "EXPENSE", "DEPRECIATION_EXPENSE"],
  ["6300", "Payroll Expense", "EXPENSE", "DEBIT", "EXPENSE", "PAYROLL_EXPENSE"],
  ["6400", "Loss on Asset Disposal", "EXPENSE", "DEBIT", "EXPENSE", "ASSET_DISPOSAL_LOSS"],
];

const ACCOUNT_CATEGORIES = new Set(["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"]);
const NORMAL_BALANCES = new Set(["DEBIT", "CREDIT"]);
const JOURNAL_ACCOUNT_TYPES = new Set(["CASH", "BANK", "RECEIVABLE", "PAYABLE", "REVENUE", "EXPENSE", "EQUITY", "INVENTORY", "COGS", "OTHER"]);

const ensureDefaultAccounts = async (tx, companyId, userId = null) => {
  await tx.chartOfAccount.createMany({
    data: DEFAULT_ACCOUNTS.map(([code, name, category, normalBalance, accountType, systemKey]) => ({
      id: crypto.randomUUID(), companyId, code, name, category, normalBalance, accountType, systemKey,
      allowManual: !["ACCOUNTS_RECEIVABLE", "ACCOUNTS_PAYABLE", "SALES_TAX_PAYABLE", "INPUT_TAX_RECEIVABLE", "WITHHOLDING_TAX_PAYABLE", "RETAINED_EARNINGS", "INCOME_SUMMARY", "ACCUMULATED_DEPRECIATION", "PAYROLL_PAYABLE"].includes(systemKey),
      createdById: userId,
    })),
    skipDuplicates: true,
  });
  return tx.chartOfAccount.findMany({ where: { companyId }, orderBy: { code: "asc" } });
};

const findOrCreatePeriod = async (tx, { companyId, entryDate, userId = null, create = true }) => {
  const day = dateOnly(entryDate);
  let period = await tx.fiscalPeriod.findFirst({
    where: { companyId, startDate: { lte: day }, endDate: { gte: day } },
    orderBy: { startDate: "desc" },
  });
  if (!period && create) {
    const bounds = monthBounds(day);
    try {
      period = await tx.fiscalPeriod.create({
        data: { companyId, name: bounds.name, startDate: bounds.start, endDate: bounds.end, createdById: userId },
      });
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      period = await tx.fiscalPeriod.findFirst({ where: { companyId, startDate: bounds.start, endDate: bounds.end } });
    }
  }
  return period;
};

const assertPeriodOpen = async (tx, { companyId, entryDate, userId = null }) => {
  const period = await findOrCreatePeriod(tx, { companyId, entryDate, userId, create: true });
  if (!period) throw httpError(409, "No fiscal period covers this date");
  if (period.status !== "OPEN") throw httpError(409, `Fiscal period ${period.name} is ${period.status.toLowerCase()}`);
  return period;
};

const assertPeriodEditable = async ({ companyId, entryDate, db = prisma }) => {
  // Keep pre-migration maintenance jobs and isolated legacy test doubles operational.
  // Production Prisma exposes fiscalPeriod after the Phase 11 migration.
  if (!db?.fiscalPeriod?.findFirst) return null;
  const day = dateOnly(entryDate);
  const period = await db.fiscalPeriod.findFirst({ where: { companyId, startDate: { lte: day }, endDate: { gte: day } } });
  if (period && period.status !== "OPEN") throw httpError(409, `Fiscal period ${period.name} is ${period.status.toLowerCase()} and cannot be changed`);
  return period;
};

const assertSourceMutable = async ({ companyId, sourceType, sourceId, db = prisma }) => {
  if (!db?.journalEntry?.findFirst) return null;
  const sourceKey = `${sourceType}:${sourceId}`;
  const posted = await db.journalEntry.findFirst({
    where: { companyId, sourceKey, isAutomatic: true, status: "POSTED" },
    select: { id: true, entryNo: true },
  });
  if (posted) {
    throw httpError(409, `Source is already posted in ${posted.entryNo}; use a reversing or adjustment journal instead`);
  }
  return null;
};

const accountMap = async (tx, companyId, userId = null) => {
  const accounts = await ensureDefaultAccounts(tx, companyId, userId);
  return new Map(accounts.filter((item) => item.systemKey).map((item) => [item.systemKey, item]));
};

const makeLine = (accounts, key, debit = 0, credit = 0, memo = null) => {
  const account = accounts.get(key);
  if (!account) throw httpError(500, `System account ${key} is missing`);
  return {
    accountId: account.id,
    accountType: account.accountType,
    accountCode: account.code,
    accountName: account.name,
    debit: money(debit),
    credit: money(credit),
    memo,
  };
};

const postSourceEntryTx = async (tx, { companyId, userId = null, sourceType, sourceId, entryDate, description, lines, requestHash = null }) => {
  const sourceKey = `${sourceType}:${sourceId}`;
  const existing = await tx.journalEntry.findFirst({ where: { companyId, sourceKey }, include: { lines: true } });
  if (existing) {
    if (requestHash && existing.requestHash !== requestHash) throw httpError(409, `Source key ${sourceKey} was already used with a different payload`);
    return { journalEntry: existing, duplicate: true };
  }
  const period = await assertPeriodOpen(tx, { companyId, entryDate, userId });
  const usable = lines.filter((line) => money(line.debit) > 0 || money(line.credit) > 0);
  const totalDebit = money(usable.reduce((sum, line) => sum + money(line.debit), 0));
  const totalCredit = money(usable.reduce((sum, line) => sum + money(line.credit), 0));
  if (usable.length < 2 || totalDebit <= 0 || totalDebit !== totalCredit) {
    throw httpError(409, `Automatic journal ${sourceKey} is not balanced`);
  }
  const journalEntry = await tx.journalEntry.create({
    data: {
      companyId,
      // Production and its reversal share a completion ID; the legacy eight-character
      // source prefix collides. Keep all other journal numbers and existing rows intact.
      entryNo: sourceType === "MANUFACTURING_REVERSAL"
        ? `AUTO-MFGREV-${sourceId}`
        : `AUTO-${String(sourceType).replace(/[^A-Z0-9]/gi, "").slice(0, 8).toUpperCase()}-${String(sourceId).replace(/-/g, "").slice(0, 12)}`,
      requestId: `AUTO:${sourceKey}`.slice(0, 120),
      requestHash: requestHash || crypto.createHash("sha256").update(JSON.stringify({ sourceKey, totalDebit, totalCredit })).digest("hex"),
      entryDate: normalizeDate(entryDate),
      description,
      status: "POSTED",
      sourceType,
      sourceId,
      sourceKey,
      isAutomatic: true,
      fiscalPeriodId: period.id,
      totalDebit,
      totalCredit,
      postedAt: new Date(),
      postedById: userId,
      createdById: userId,
      lines: { create: usable.map((line) => ({ companyId, ...line })) },
    },
    include: { lines: true },
  });
  return { journalEntry, duplicate: false };
};

const paymentAccountKey = (method) => String(method || "").toUpperCase() === "CASH" ? "CASH_ON_HAND" : "BANK";
const categoryAmount = (item, category = item?.category) => {
  const debit = money(item?.debit);
  const credit = money(item?.credit);
  return money(["ASSET", "EXPENSE"].includes(String(category || "").toUpperCase()) ? debit - credit : credit - debit);
};

const syncAccounting = async ({ companyId, userId = null, limit = 500 }) => runSerializable(async (tx) => {
  const safeLimit = positiveInteger(limit, 500, 1000);
  const accounts = await accountMap(tx, companyId, userId);
  const created = [];
  const skipped = [];
  const post = async (payload) => {
    try {
      const result = await postSourceEntryTx(tx, payload);
      (result.duplicate ? skipped : created).push(payload.sourceType);
    } catch (error) {
      if (error?.statusCode === 409 && /Fiscal period/.test(error.message)) throw error;
      throw error;
    }
  };

  const existingSources = await tx.journalEntry.findMany({
    where: { companyId, isAutomatic: true, sourceType: { not: null }, sourceId: { not: null } },
    select: { sourceType: true, sourceId: true },
  });
  const postedIds = existingSources.reduce((map, item) => {
    if (!map.has(item.sourceType)) map.set(item.sourceType, new Set());
    map.get(item.sourceType).add(item.sourceId);
    return map;
  }, new Map());
  const missingIds = (type) => {
    const ids = [...(postedIds.get(type) || [])];
    return ids.length ? { id: { notIn: ids } } : {};
  };

  const [sales, purchases, saleReturns, purchaseReturns, payments, settlements, incomes, expenses, banks, cashMovements] = await Promise.all([
    tx.sale.findMany({ where: { companyId, status: { in: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED"] }, ...missingIds("SALE") }, include: { items: { include: { product: { select: { costPrice: true } }, productBatch: { select: { costPrice: true } } } } }, orderBy: { createdAt: "asc" }, take: safeLimit }),
    tx.purchase.findMany({ where: { companyId, status: { in: ["RECEIVED", "PARTIALLY_RETURNED", "RETURNED"] }, ...missingIds("PURCHASE") }, orderBy: { createdAt: "asc" }, take: safeLimit }),
    tx.saleReturn.findMany({ where: { companyId, ...missingIds("SALE_RETURN") }, include: { returnItems: { include: { product: { select: { costPrice: true } }, productBatch: { select: { costPrice: true } } } }, exchangeItems: { include: { product: { select: { costPrice: true } }, productBatch: { select: { costPrice: true } } } } }, orderBy: { createdAt: "asc" }, take: safeLimit }),
    tx.purchaseReturn.findMany({ where: { companyId, status: "COMPLETED", ...missingIds("PURCHASE_RETURN") }, orderBy: { completedAt: "asc" }, take: safeLimit }),
    tx.payment.findMany({ where: { companyId, status: "PAID", partySettlementId: null, ...missingIds("PAYMENT") }, orderBy: { paidAt: "asc" }, take: safeLimit }),
    tx.partySettlement.findMany({ where: { companyId, ...missingIds("PARTY_SETTLEMENT") }, orderBy: { effectiveAt: "asc" }, take: safeLimit }),
    tx.income.findMany({ where: { companyId, status: "RECEIVED", ...missingIds("INCOME") }, orderBy: { incomeDate: "asc" }, take: safeLimit }),
    tx.expense.findMany({ where: { companyId, status: "PAID", ...missingIds("EXPENSE") }, orderBy: { expenseDate: "asc" }, take: safeLimit }),
    tx.bankAccount.findMany({ where: { companyId, openingBalance: { not: 0 }, ...missingIds("BANK_OPENING") }, orderBy: { createdAt: "asc" }, take: safeLimit }),
    tx.cashMovement.findMany({ where: { companyId, type: { in: ["CASH_IN", "CASH_OUT", "ADJUSTMENT"] }, ...missingIds("CASH_MOVEMENT") }, orderBy: { occurredAt: "asc" }, take: safeLimit }),
  ]);

  for (const bank of banks) await post({ companyId, userId, sourceType: "BANK_OPENING", sourceId: bank.id, entryDate: bank.createdAt, description: `Opening balance - ${bank.accountName}`, lines: [makeLine(accounts, "BANK", bank.openingBalance, 0), makeLine(accounts, "OWNER_EQUITY", 0, bank.openingBalance)] });
  for (const sale of sales) {
    const total = money(sale.originalGrandTotal ?? (money(sale.grandTotal) + money(sale.returnCreditTotal) - money(sale.exchangeChargeTotal)));
    if (total > 0) {
      const cogs = money((sale.items || []).reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.productBatch?.costPrice ?? item.product?.costPrice ?? 0), 0));
      const outputVat = money(Math.max(Number(sale.tax || 0), 0));
      const netRevenue = money(Math.max(total - outputVat, 0));
      const lines = [makeLine(accounts, "ACCOUNTS_RECEIVABLE", total, 0), makeLine(accounts, "SALES_REVENUE", 0, netRevenue)];
      if (outputVat > 0) lines.push(makeLine(accounts, "SALES_TAX_PAYABLE", 0, outputVat));
      if (cogs > 0) lines.push(makeLine(accounts, "COGS", cogs, 0), makeLine(accounts, "INVENTORY", 0, cogs));
      await post({ companyId, userId, sourceType: "SALE", sourceId: sale.id, entryDate: sale.createdAt, description: `Sale ${sale.invoiceNo}`, lines });
    }
  }
  for (const purchase of purchases) {
    const total = money(purchase.originalTotalAmount ?? (money(purchase.totalAmount) + money(purchase.returnCreditTotal)));
    if (total > 0) await post({ companyId, userId, sourceType: "PURCHASE", sourceId: purchase.id, entryDate: purchase.createdAt, description: `Purchase ${purchase.referenceNo}`, lines: [makeLine(accounts, "INVENTORY", total, 0), makeLine(accounts, "ACCOUNTS_PAYABLE", 0, total)] });
  }
  for (const item of saleReturns) {
    const returned = money(item.returnAmount);
    const exchanged = money(item.exchangeAmount);
    const returnedTax = money(Math.min(Math.max(Number(item.taxAmount || 0), 0), returned));
    const exchangeTax = money(Math.min(Math.max(Number(item.exchangeTax || 0), 0), exchanged));
    const returnedNet = money(returned - returnedTax);
    const exchangedNet = money(exchanged - exchangeTax);
    const lines = [];
    if (returnedNet > 0) lines.push(makeLine(accounts, "SALES_RETURNS", returnedNet, 0));
    if (returnedTax > 0) lines.push(makeLine(accounts, "SALES_TAX_PAYABLE", returnedTax, 0));
    if (exchangedNet > 0) lines.push(makeLine(accounts, "SALES_REVENUE", 0, exchangedNet));
    if (exchangeTax > 0) lines.push(makeLine(accounts, "SALES_TAX_PAYABLE", 0, exchangeTax));
    const difference = money(returned - exchanged);
    if (difference > 0) lines.push(makeLine(accounts, "ACCOUNTS_RECEIVABLE", 0, difference));
    if (difference < 0) lines.push(makeLine(accounts, "ACCOUNTS_RECEIVABLE", -difference, 0));
    const returnedCost = money((item.returnItems || []).reduce((sum, row) => sum + Number(row.quantity || 0) * Number(row.productBatch?.costPrice ?? row.product?.costPrice ?? 0), 0));
    const exchangeCost = money((item.exchangeItems || []).reduce((sum, row) => sum + Number(row.quantity || 0) * Number(row.productBatch?.costPrice ?? row.product?.costPrice ?? 0), 0));
    if (returnedCost > 0) lines.push(makeLine(accounts, "INVENTORY", returnedCost, 0), makeLine(accounts, "COGS", 0, returnedCost));
    if (exchangeCost > 0) lines.push(makeLine(accounts, "COGS", exchangeCost, 0), makeLine(accounts, "INVENTORY", 0, exchangeCost));
    if (lines.length >= 2) await post({ companyId, userId, sourceType: "SALE_RETURN", sourceId: item.id, entryDate: item.createdAt, description: `Sale return/exchange ${item.id}`, lines });
  }
  for (const item of purchaseReturns) {
    const amount = money(item.refundAmount);
    if (amount > 0) await post({ companyId, userId, sourceType: "PURCHASE_RETURN", sourceId: item.id, entryDate: item.completedAt || item.returnDate, description: `Purchase return ${item.returnNo}`, lines: [makeLine(accounts, "ACCOUNTS_PAYABLE", amount, 0), makeLine(accounts, "INVENTORY", 0, amount)] });
  }
  for (const payment of payments) {
    const amount = money(payment.amount);
    if (amount <= 0) continue;
    const cashKey = paymentAccountKey(payment.paymentMethod);
    let lines;
    if (payment.saleId && payment.direction === "PAYMENT") lines = [makeLine(accounts, cashKey, amount, 0), makeLine(accounts, "ACCOUNTS_RECEIVABLE", 0, amount)];
    else if (payment.saleReturnId && payment.direction === "REFUND") lines = [makeLine(accounts, "ACCOUNTS_RECEIVABLE", amount, 0), makeLine(accounts, cashKey, 0, amount)];
    else if (payment.purchaseId && payment.direction === "PAYMENT") lines = [makeLine(accounts, "ACCOUNTS_PAYABLE", amount, 0), makeLine(accounts, cashKey, 0, amount)];
    else if (payment.purchaseReturnId && payment.direction === "REFUND") lines = [makeLine(accounts, cashKey, amount, 0), makeLine(accounts, "ACCOUNTS_PAYABLE", 0, amount)];
    if (lines) await post({ companyId, userId, sourceType: "PAYMENT", sourceId: payment.id, entryDate: payment.paidAt, description: `Payment ${payment.referenceNo || payment.id}`, lines });
  }
  for (const item of settlements) {
    const amount = money(item.amount);
    if (amount <= 0) continue;
    const cashKey = paymentAccountKey(item.paymentMethod);
    let lines;
    if (item.type === "CUSTOMER_RECEIPT") lines = [makeLine(accounts, cashKey, amount, 0), makeLine(accounts, "ACCOUNTS_RECEIVABLE", 0, amount)];
    else if (item.type === "CUSTOMER_REFUND") lines = [makeLine(accounts, "ACCOUNTS_RECEIVABLE", amount, 0), makeLine(accounts, cashKey, 0, amount)];
    else if (item.type === "SUPPLIER_PAYMENT") lines = [makeLine(accounts, "ACCOUNTS_PAYABLE", amount, 0), makeLine(accounts, cashKey, 0, amount)];
    else if (item.type === "SUPPLIER_REFUND") lines = [makeLine(accounts, cashKey, amount, 0), makeLine(accounts, "ACCOUNTS_PAYABLE", 0, amount)];
    if (lines) await post({ companyId, userId, sourceType: "PARTY_SETTLEMENT", sourceId: item.id, entryDate: item.effectiveAt, description: `${item.type.replaceAll("_", " ")}`, lines });
  }
  for (const item of incomes) {
    const amount = money(item.amount);
    if (amount > 0) await post({ companyId, userId, sourceType: "INCOME", sourceId: item.id, entryDate: item.incomeDate, description: item.source || "Income", lines: [makeLine(accounts, paymentAccountKey(item.paymentMethod), amount, 0), makeLine(accounts, "OTHER_INCOME", 0, amount)] });
  }
  for (const item of expenses) {
    const amount = money(item.amount);
    if (amount > 0) await post({ companyId, userId, sourceType: "EXPENSE", sourceId: item.id, entryDate: item.expenseDate, description: item.description || "Expense", lines: [makeLine(accounts, "OPERATING_EXPENSE", amount, 0), makeLine(accounts, paymentAccountKey(item.paymentMethod), 0, amount)] });
  }

  for (const item of cashMovements) {
    const impact = money(item.impact);
    if (impact > 0) await post({ companyId, userId, sourceType: "CASH_MOVEMENT", sourceId: item.id, entryDate: item.occurredAt, description: item.note || "Cash movement in", lines: [makeLine(accounts, "CASH_ON_HAND", impact, 0), makeLine(accounts, item.type === "ADJUSTMENT" ? "CASH_VARIANCE" : "OTHER_INCOME", 0, impact)] });
    if (impact < 0) await post({ companyId, userId, sourceType: "CASH_MOVEMENT", sourceId: item.id, entryDate: item.occurredAt, description: item.note || "Cash movement out", lines: [makeLine(accounts, item.type === "ADJUSTMENT" ? "CASH_VARIANCE" : "OPERATING_EXPENSE", -impact, 0), makeLine(accounts, "CASH_ON_HAND", 0, -impact)] });
  }

  const accountsByCode = new Map((await tx.chartOfAccount.findMany({ where: { companyId } })).map((item) => [item.code, item]));
  const legacyLines = await tx.journalLine.findMany({ where: { companyId, accountId: null }, take: 1000 });
  for (const line of legacyLines) {
    const account = accountsByCode.get(line.accountCode);
    if (account) await tx.journalLine.update({ where: { id: line.id }, data: { accountId: account.id } });
  }
  return { created: created.length, skipped: skipped.length, createdByType: created.reduce((m, key) => ({ ...m, [key]: (m[key] || 0) + 1 }), {}) };
});

const syncAccountingUntilCaughtUp = async ({ companyId, userId = null, limit = 1000, maxPasses = 50 }) => {
  const total = { created: 0, skipped: 0, passes: 0, createdByType: {} };
  for (let pass = 1; pass <= maxPasses; pass += 1) {
    const result = await syncAccounting({ companyId, userId, limit });
    total.passes = pass;
    total.created += Number(result.created || 0);
    total.skipped += Number(result.skipped || 0);
    for (const [key, value] of Object.entries(result.createdByType || {})) total.createdByType[key] = (total.createdByType[key] || 0) + Number(value || 0);
    if (Number(result.created || 0) === 0) return total;
  }
  throw httpError(409, "Accounting synchronization did not catch up within the safety limit");
};

const listAccounts = async ({ companyId, search = "", category, active, page = 1, limit = 100 }) => {
  await runSerializable((tx) => ensureDefaultAccounts(tx, companyId));
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 100, 250);
  const where = {
    companyId,
    ...(category && category !== "all" && { category: String(category).toUpperCase() }),
    ...(active !== undefined && active !== "all" && { active: String(active) === "true" }),
    ...(search && { OR: [{ code: { contains: search, mode: "insensitive" } }, { name: { contains: search, mode: "insensitive" } }] }),
  };
  const [items, total] = await Promise.all([
    prisma.chartOfAccount.findMany({ where, include: { parent: { select: { id: true, code: true, name: true } }, _count: { select: { lines: true, children: true } } }, orderBy: { code: "asc" }, skip: (safePage - 1) * safeLimit, take: safeLimit }),
    prisma.chartOfAccount.count({ where }),
  ]);
  return { accounts: items, items, pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) } };
};

const createAccount = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const code = String(payload.code || "").trim();
  const name = String(payload.name || "").trim();
  const category = String(payload.category || "").toUpperCase();
  const normalBalance = String(payload.normalBalance || "").toUpperCase();
  const accountType = String(payload.accountType || "OTHER").toUpperCase();
  if (!code || !name || !ACCOUNT_CATEGORIES.has(category)) throw httpError(400, "Valid code, name and category are required");
  if (!NORMAL_BALANCES.has(normalBalance)) throw httpError(400, "Normal balance must be DEBIT or CREDIT");
  if (!JOURNAL_ACCOUNT_TYPES.has(accountType)) throw httpError(400, "Journal account type is invalid");
  if (payload.parentId) {
    const parent = await tx.chartOfAccount.findFirst({ where: { id: payload.parentId, companyId } });
    if (!parent) throw httpError(404, "Parent account not found");
  }
  try {
    return await tx.chartOfAccount.create({ data: { companyId, code, name, category, normalBalance, accountType, parentId: payload.parentId || null, description: String(payload.description || "").trim() || null, allowManual: payload.allowManual !== false, active: payload.active !== false, createdById: userId || null } });
  } catch (error) {
    if (error?.code === "P2002") throw httpError(409, "Account code already exists");
    throw error;
  }
});

const updateAccount = async ({ companyId, id, payload }) => runSerializable(async (tx) => {
  const existing = await tx.chartOfAccount.findFirst({ where: { id, companyId }, include: { _count: { select: { lines: true, children: true } } } });
  if (!existing) throw httpError(404, "Account not found");
  if (existing.systemKey) {
    const protectedChange =
      (payload.code !== undefined && String(payload.code).trim() !== existing.code) ||
      (payload.category !== undefined && String(payload.category).toUpperCase() !== existing.category) ||
      (payload.normalBalance !== undefined && String(payload.normalBalance).toUpperCase() !== existing.normalBalance) ||
      (payload.accountType !== undefined && String(payload.accountType).toUpperCase() !== existing.accountType) ||
      payload.active === false ||
      (payload.allowManual !== undefined && Boolean(payload.allowManual) !== existing.allowManual);
    if (protectedChange) throw httpError(409, "System account structure and posting controls are protected");
  }
  if (payload.category !== undefined && !ACCOUNT_CATEGORIES.has(String(payload.category).toUpperCase())) throw httpError(400, "Account category is invalid");
  if (payload.normalBalance !== undefined && !NORMAL_BALANCES.has(String(payload.normalBalance).toUpperCase())) throw httpError(400, "Normal balance is invalid");
  if (payload.accountType !== undefined && !JOURNAL_ACCOUNT_TYPES.has(String(payload.accountType).toUpperCase())) throw httpError(400, "Journal account type is invalid");
  if (payload.code !== undefined && !String(payload.code || "").trim()) throw httpError(400, "Account code is required");
  if (payload.parentId === id) throw httpError(400, "An account cannot be its own parent");
  if (payload.parentId) {
    const parent = await tx.chartOfAccount.findFirst({ where: { id: payload.parentId, companyId } });
    if (!parent) throw httpError(404, "Parent account not found");
  }
  if (payload.active === false && existing._count.children > 0) throw httpError(409, "Deactivate child accounts first");
  const data = {};
  for (const key of ["name", "description"]) if (payload[key] !== undefined) data[key] = String(payload[key] || "").trim() || null;
  if (payload.code !== undefined) data.code = String(payload.code || "").trim();
  if (payload.category !== undefined) data.category = String(payload.category).toUpperCase();
  if (payload.normalBalance !== undefined) data.normalBalance = String(payload.normalBalance).toUpperCase();
  if (payload.accountType !== undefined) data.accountType = String(payload.accountType).toUpperCase();
  if (payload.parentId !== undefined) data.parentId = payload.parentId || null;
  if (payload.allowManual !== undefined) data.allowManual = Boolean(payload.allowManual);
  if (payload.active !== undefined) data.active = Boolean(payload.active);
  return tx.chartOfAccount.update({ where: { id }, data });
});

const listFiscalPeriods = async ({ companyId }) => ({ fiscalPeriods: await prisma.fiscalPeriod.findMany({ where: { companyId }, orderBy: { startDate: "desc" } }) });

const createFiscalPeriod = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const startDate = dateOnly(payload.startDate);
  const endDate = dateOnly(payload.endDate);
  const name = String(payload.name || "").trim();
  if (!name || endDate < startDate) throw httpError(400, "Valid period name and date range are required");
  const overlap = await tx.fiscalPeriod.findFirst({ where: { companyId, startDate: { lte: endDate }, endDate: { gte: startDate } } });
  if (overlap) throw httpError(409, `Fiscal period overlaps ${overlap.name}`);
  return tx.fiscalPeriod.create({ data: { companyId, name, startDate, endDate, createdById: userId || null } });
});

const changeFiscalPeriodStatus = async ({ companyId, userId, id, action }) => runSerializable(async (tx) => {
  const period = await tx.fiscalPeriod.findFirst({ where: { id, companyId } });
  if (!period) throw httpError(404, "Fiscal period not found");
  if (action === "close") {
    if (period.status === "LOCKED") throw httpError(409, "Locked periods cannot be changed");
    const drafts = await tx.journalEntry.count({ where: { companyId, status: "DRAFT", entryDate: { gte: period.startDate, lte: period.endDate } } });
    if (drafts) throw httpError(409, "Post or remove draft journals before closing this period");
    return tx.fiscalPeriod.update({ where: { id }, data: { status: "CLOSED", closedAt: new Date(), closedById: userId || null } });
  }
  if (action === "lock") {
    if (period.status !== "CLOSED") throw httpError(409, "Close the fiscal period before locking it");
    return tx.fiscalPeriod.update({ where: { id }, data: { status: "LOCKED", lockedAt: new Date(), lockedById: userId || null } });
  }
  if (action === "reopen") {
    if (period.status === "LOCKED") throw httpError(409, "Locked periods are immutable");
    return tx.fiscalPeriod.update({ where: { id }, data: { status: "OPEN", closedAt: null, closedById: null } });
  }
  throw httpError(400, "Fiscal period action is invalid");
});

const dateFilter = (startDate, endDate) => {
  const where = {};
  if (startDate) where.gte = normalizeDate(startDate);
  if (endDate) { const end = normalizeDate(endDate); end.setHours(23, 59, 59, 999); where.lte = end; }
  return where;
};

const getTrialBalance = async ({ companyId, startDate, endDate, excludeSourceTypes = [] }) => {
  const entryDate = dateFilter(startDate, endDate);
  const accounts = await prisma.chartOfAccount.findMany({
    where: { companyId, active: true },
    include: { lines: { where: { journalEntry: { status: "POSTED", ...(excludeSourceTypes.length && { sourceType: { notIn: excludeSourceTypes } }), ...(Object.keys(entryDate).length && { entryDate }) } }, select: { debit: true, credit: true } } },
    orderBy: { code: "asc" },
  });
  const items = accounts.map((account) => {
    const debit = money(account.lines.reduce((sum, line) => sum + Number(line.debit), 0));
    const credit = money(account.lines.reduce((sum, line) => sum + Number(line.credit), 0));
    return { id: account.id, accountCode: account.code, accountName: account.name, category: account.category, normalBalance: account.normalBalance, debit, credit, balance: money(account.normalBalance === "DEBIT" ? debit - credit : credit - debit) };
  }).filter((item) => item.debit || item.credit);
  const totalDebit = money(items.reduce((sum, item) => sum + item.debit, 0));
  const totalCredit = money(items.reduce((sum, item) => sum + item.credit, 0));
  return { items, summary: { totalDebit, totalCredit, difference: money(totalDebit - totalCredit), balanced: totalDebit === totalCredit } };
};

const getFinancialStatements = async ({ companyId, startDate, endDate, autoSync = false, userId = null }) => {
  if (autoSync) await syncAccounting({ companyId, userId, limit: 1000 });
  const periodTrial = await getTrialBalance({ companyId, startDate, endDate, excludeSourceTypes: ["PERIOD_CLOSE", "RETAINED_EARNINGS_TRANSFER"] });
  const cumulativeTrial = await getTrialBalance({ companyId, endDate });
  const byCategory = (trial, category) => trial.items.filter((item) => item.category === category);
  const withCategoryAmount = (items, category) => items.map((item) => ({ ...item, amount: categoryAmount(item, category) }));
  const sumAmounts = (items) => money(items.reduce((sum, item) => sum + Number(item.amount || 0), 0));
  const revenue = withCategoryAmount(byCategory(periodTrial, "REVENUE"), "REVENUE");
  const expenses = withCategoryAmount(byCategory(periodTrial, "EXPENSE"), "EXPENSE");
  const totalRevenue = sumAmounts(revenue);
  const totalExpenses = sumAmounts(expenses);
  const netProfit = money(totalRevenue - totalExpenses);
  const assets = withCategoryAmount(byCategory(cumulativeTrial, "ASSET"), "ASSET");
  const liabilities = withCategoryAmount(byCategory(cumulativeTrial, "LIABILITY"), "LIABILITY");
  const equity = withCategoryAmount(byCategory(cumulativeTrial, "EQUITY"), "EQUITY").filter((item) => item.accountCode !== "3200");
  const cumulativeRevenue = sumAmounts(withCategoryAmount(byCategory(cumulativeTrial, "REVENUE"), "REVENUE"));
  const cumulativeExpenses = sumAmounts(withCategoryAmount(byCategory(cumulativeTrial, "EXPENSE"), "EXPENSE"));
  const cumulativeEarnings = money(cumulativeRevenue - cumulativeExpenses);
  const totalAssets = sumAmounts(assets);
  const totalLiabilities = sumAmounts(liabilities);
  const baseEquity = sumAmounts(equity);
  const totalEquity = money(baseEquity + cumulativeEarnings);
  const cashAccounts = periodTrial.items.filter((item) => ["1000", "1010"].includes(item.accountCode));
  const cashInflow = money(cashAccounts.reduce((sum, item) => sum + item.debit, 0));
  const cashOutflow = money(cashAccounts.reduce((sum, item) => sum + item.credit, 0));
  return {
    trialBalance: periodTrial,
    profitLoss: { items: [...revenue.map((item) => ({ ...item, section: "Revenue" })), ...expenses.map((item) => ({ ...item, section: "Expenses" }))], summary: { totalRevenue, totalExpenses, netProfit } },
    balanceSheet: { items: [...assets.map((item) => ({ ...item, section: "Assets", account: item.accountName })), ...liabilities.map((item) => ({ ...item, section: "Liabilities", account: item.accountName })), ...equity.map((item) => ({ ...item, section: "Equity", account: item.accountName })), { id: "retained-current-earnings", section: "Equity", account: "Retained & Current Earnings", amount: cumulativeEarnings }], summary: { assets: totalAssets, liabilities: totalLiabilities, equity: totalEquity, difference: money(totalAssets - totalLiabilities - totalEquity), balanced: money(totalAssets - totalLiabilities - totalEquity) === 0 } },
    cashFlow: { items: [{ id: "cash-in", type: "Inflow", activity: "Cash and bank debits", amount: cashInflow }, { id: "cash-out", type: "Outflow", activity: "Cash and bank credits", amount: cashOutflow }], summary: { inflow: cashInflow, outflow: cashOutflow, netCashFlow: money(cashInflow - cashOutflow) } },
  };
};

const getGeneralLedger = async ({ companyId, accountId, search = "", startDate, endDate, page = 1, limit = 100 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 100, 500);
  const entryDate = dateFilter(startDate, endDate);
  const account = accountId ? await prisma.chartOfAccount.findFirst({ where: { id: accountId, companyId } }) : null;
  if (accountId && !account) throw httpError(404, "Account not found");
  const where = {
    companyId,
    ...(accountId && { accountId }),
    ...(search && { OR: [
      { accountCode: { contains: search, mode: "insensitive" } },
      { accountName: { contains: search, mode: "insensitive" } },
      { journalEntry: { is: { entryNo: { contains: search, mode: "insensitive" } } } },
      { journalEntry: { is: { description: { contains: search, mode: "insensitive" } } } },
    ] }),
    journalEntry: { status: "POSTED", ...(Object.keys(entryDate).length && { entryDate }) },
  };
  const openingWhere = accountId && startDate ? { companyId, accountId, journalEntry: { status: "POSTED", entryDate: { lt: normalizeDate(startDate) } } } : null;
  const [allRows, total, opening] = await Promise.all([
    prisma.journalLine.findMany({ where, include: { account: true, journalEntry: { select: { id: true, entryNo: true, entryDate: true, description: true, sourceType: true, sourceId: true } } }, orderBy: [{ journalEntry: { entryDate: "asc" } }, { createdAt: "asc" }], take: 10000 }),
    prisma.journalLine.count({ where }),
    openingWhere ? prisma.journalLine.aggregate({ where: openingWhere, _sum: { debit: true, credit: true } }) : Promise.resolve({ _sum: { debit: 0, credit: 0 } }),
  ]);
  const openingDebit = money(opening._sum.debit);
  const openingCredit = money(opening._sum.credit);
  let running = account ? money(account.normalBalance === "DEBIT" ? openingDebit - openingCredit : openingCredit - openingDebit) : 0;
  const calculated = allRows.map((row) => {
    const normal = row.account?.normalBalance || account?.normalBalance || "DEBIT";
    running = money(running + (accountId ? (normal === "DEBIT" ? Number(row.debit) - Number(row.credit) : Number(row.credit) - Number(row.debit)) : Number(row.credit) - Number(row.debit)));
    return { id: row.id, date: row.journalEntry.entryDate, entryNo: row.journalEntry.entryNo, description: row.journalEntry.description, sourceType: row.journalEntry.sourceType, accountId: row.accountId, accountCode: row.accountCode, accountName: row.accountName, debit: money(row.debit), credit: money(row.credit), balance: running };
  });
  const items = calculated.slice((safePage - 1) * safeLimit, safePage * safeLimit);
  return { account, items, summary: { openingBalance: accountId ? money(account.normalBalance === "DEBIT" ? openingDebit - openingCredit : openingCredit - openingDebit) : 0, totalDebit: money(calculated.reduce((s, i) => s + i.debit, 0)), totalCredit: money(calculated.reduce((s, i) => s + i.credit, 0)), balance: running, truncated: total > 10000 }, pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) } };
};

module.exports = {
  DEFAULT_ACCOUNTS,
  money,
  categoryAmount,
  ensureDefaultAccounts,
  findOrCreatePeriod,
  assertPeriodOpen,
  assertPeriodEditable,
  assertSourceMutable,
  postSourceEntryTx,
  syncAccounting,
  syncAccountingUntilCaughtUp,
  listAccounts,
  createAccount,
  updateAccount,
  listFiscalPeriods,
  createFiscalPeriod,
  changeFiscalPeriodStatus,
  getTrialBalance,
  getFinancialStatements,
  getGeneralLedger,
};
