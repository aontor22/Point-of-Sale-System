const crypto = require("node:crypto");
const prisma = require("../../config/prisma");
const accounting = require("./accounting.service");
const { publicPayroll, validateAppliedPayroll, assertAppliedOvertimeReadyForAccrual } = require("../hrm/payroll-overtime-application.service");

const money = accounting.money;
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const dateOnly = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) throw httpError(400, "Date is invalid");
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const monthEnd = (value) => {
  const date = dateOnly(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
};

const monthEndsBetween = (startValue, endValue) => {
  const start = monthEnd(startValue);
  const end = monthEnd(endValue);
  if (end < start) return [];
  const months = [];
  for (let cursor = start; cursor <= end; cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 2, 0))) {
    months.push(new Date(cursor));
    if (months.length > 1200) throw httpError(409, "Depreciation range exceeds the safety limit");
  }
  return months;
};

const runSerializable = async (work) => {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 30000,
      });
    } catch (error) {
      lastError = error;
      if (error?.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw lastError;
};

const calculateMonthlyDepreciation = ({
  cost,
  salvageValue = 0,
  usefulLifeMonths,
  accumulatedDepreciation = 0,
}) => {
  const depreciableBase = money(Number(cost) - Number(salvageValue));
  const remaining = money(depreciableBase - Number(accumulatedDepreciation));
  if (depreciableBase <= 0 || Number(usefulLifeMonths) < 1 || remaining <= 0) return 0;
  return Math.min(money(depreciableBase / Number(usefulLifeMonths)), remaining);
};

const calculateBudgetProjection = ({ current = 0, requested = 0, limit = 0 }) => {
  const projected = money(Number(current) + Number(requested));
  return {
    projected,
    overBudget: projected > money(limit),
    remaining: money(Number(limit) - projected),
  };
};

const accountMap = async (tx, companyId, userId) => new Map(
  (await accounting.ensureDefaultAccounts(tx, companyId, userId))
    .filter((account) => account.systemKey)
    .map((account) => [account.systemKey, account]),
);

const getAccount = (accounts, key) => {
  const account = accounts.get(key);
  if (!account) throw httpError(500, `System account ${key} is missing`);
  return account;
};

const line = (account, debit = 0, credit = 0, memo = null, target = {}) => ({
  accountId: account.id,
  accountType: account.accountType,
  accountCode: account.code,
  accountName: account.name,
  bankAccountId: target.bankAccountId || null,
  cashSessionId: target.cashSessionId || null,
  debit: money(debit),
  credit: money(credit),
  memo,
});

const requestHash = (payload) => crypto
  .createHash("sha256")
  .update(JSON.stringify(payload))
  .digest("hex");

const normalizePaymentMethod = (value, { allowCredit = false } = {}) => {
  const method = String(value || "BANK").trim().toUpperCase();
  const allowed = allowCredit ? ["BANK", "CASH", "CREDIT"] : ["BANK", "CASH"];
  if (!allowed.includes(method)) throw httpError(400, `Payment method must be ${allowed.join(" or ")}`);
  return method;
};

const applyOperationalMovementTx = async (tx, {
  companyId,
  userId,
  method,
  amount,
  direction,
  bankAccountId,
  cashSessionId,
  sourceType,
  sourceId,
  occurredAt,
  note,
}) => {
  const normalizedAmount = money(amount);
  if (normalizedAmount <= 0 || method === "CREDIT") return {};
  const impact = direction === "IN" ? normalizedAmount : -normalizedAmount;
  const movementRequestId = `PH13:${sourceType}:${sourceId}:${direction}`.slice(0, 120);

  if (method === "BANK") {
    if (!bankAccountId) throw httpError(400, "bankAccountId is required for bank transactions");
    const updated = direction === "IN"
      ? await tx.bankAccount.updateMany({
        where: { id: bankAccountId, companyId, status: true },
        data: { currentBalance: { increment: normalizedAmount } },
      })
      : await tx.bankAccount.updateMany({
        where: { id: bankAccountId, companyId, status: true, currentBalance: { gte: normalizedAmount } },
        data: { currentBalance: { decrement: normalizedAmount } },
      });
    if (updated.count !== 1) {
      throw httpError(409, direction === "IN"
        ? "Active bank account was not found"
        : "Bank account is inactive, changed concurrently, or has insufficient balance");
    }
    const account = await tx.bankAccount.findFirst({ where: { id: bankAccountId, companyId } });
    await tx.bankTransaction.create({
      data: {
        companyId,
        bankAccountId,
        requestId: movementRequestId,
        type: "JOURNAL",
        amount: normalizedAmount,
        impact,
        balanceAfter: account.currentBalance,
        sourceType,
        sourceId,
        note,
        transactionAt: occurredAt,
        createdById: userId || null,
      },
    });
    return { bankAccountId };
  }

  if (!cashSessionId) throw httpError(400, "cashSessionId is required for cash transactions");
  const session = await tx.cashRegisterSession.findFirst({
    where: { id: cashSessionId, companyId, status: "OPEN" },
    select: { id: true },
  });
  if (!session) throw httpError(409, "Open cash session was not found");
  await tx.cashMovement.create({
    data: {
      companyId,
      cashSessionId,
      requestId: movementRequestId,
      requestHash: requestHash({ sourceType, sourceId, direction, normalizedAmount, cashSessionId }),
      type: "JOURNAL",
      amount: normalizedAmount,
      impact,
      referenceType: sourceType,
      referenceId: sourceId,
      note,
      occurredAt,
      createdById: userId || null,
    },
  });
  return { cashSessionId };
};

const listFixedAssets = async ({ companyId, status, search = "", page = 1, limit = 50 }) => {
  const safePage = Math.max(Number(page), 1);
  const safeLimit = Math.min(Math.max(Number(limit), 1), 200);
  const where = {
    companyId,
    ...(status && status !== "all" && { status }),
    ...(search && {
      OR: [
        { assetNo: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ],
    }),
  };
  const [items, total, aggregate] = await Promise.all([
    prisma.fixedAsset.findMany({
      where,
      include: { depreciationEntries: { orderBy: { periodDate: "desc" }, take: 12 } },
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.fixedAsset.count({ where }),
    prisma.fixedAsset.aggregate({
      where,
      _sum: { cost: true, accumulatedDepreciation: true, carryingValue: true },
    }),
  ]);
  return {
    items,
    summary: {
      totalAssets: total,
      totalCost: money(aggregate._sum.cost),
      accumulatedDepreciation: money(aggregate._sum.accumulatedDepreciation),
      carryingValue: money(aggregate._sum.carryingValue),
    },
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

const createFixedAsset = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const assetNo = String(payload.assetNo || "").trim();
  const name = String(payload.name || "").trim();
  const cost = money(payload.cost);
  const salvageValue = money(payload.salvageValue);
  const usefulLifeMonths = Number(payload.usefulLifeMonths);
  const purchaseDate = dateOnly(payload.purchaseDate);
  const placedInServiceDate = dateOnly(payload.placedInServiceDate || payload.purchaseDate);
  const paymentMethod = normalizePaymentMethod(payload.paymentMethod, { allowCredit: true });

  if (!assetNo || !name || cost <= 0 || salvageValue < 0 || salvageValue >= cost
    || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths < 1) {
    throw httpError(400, "Asset fields are invalid");
  }
  if (placedInServiceDate < purchaseDate) {
    throw httpError(400, "Placed-in-service date cannot be before purchase date");
  }

  await accounting.assertPeriodOpen(tx, { companyId, entryDate: purchaseDate, userId });
  await assertBudgetAvailable({
    companyId,
    accountSystemKey: "FIXED_ASSETS",
    entryDate: purchaseDate,
    amount: cost,
    db: tx,
  });

  const accounts = await accountMap(tx, companyId, userId);
  const assetAccount = getAccount(accounts, "FIXED_ASSETS");
  const accumulatedAccount = getAccount(accounts, "ACCUMULATED_DEPRECIATION");
  const depreciationAccount = getAccount(accounts, "DEPRECIATION_EXPENSE");
  const offsetAccount = getAccount(
    accounts,
    paymentMethod === "CASH" ? "CASH_ON_HAND" : paymentMethod === "CREDIT" ? "ACCOUNTS_PAYABLE" : "BANK",
  );

  const asset = await tx.fixedAsset.create({
    data: {
      companyId,
      assetNo,
      name,
      category: payload.category || null,
      purchaseDate,
      placedInServiceDate,
      cost,
      salvageValue,
      usefulLifeMonths,
      carryingValue: cost,
      assetAccountId: assetAccount.id,
      accumulatedDepreciationAccountId: accumulatedAccount.id,
      depreciationExpenseAccountId: depreciationAccount.id,
      note: payload.note || null,
      createdById: userId || null,
    },
  });

  const target = await applyOperationalMovementTx(tx, {
    companyId,
    userId,
    method: paymentMethod,
    amount: cost,
    direction: "OUT",
    bankAccountId: payload.bankAccountId,
    cashSessionId: payload.cashSessionId,
    sourceType: "FIXED_ASSET_ACQUISITION",
    sourceId: asset.id,
    occurredAt: purchaseDate,
    note: `Acquire fixed asset ${assetNo} - ${name}`,
  });

  const posted = await accounting.postSourceEntryTx(tx, {
    companyId,
    userId,
    sourceType: "FIXED_ASSET_ACQUISITION",
    sourceId: asset.id,
    entryDate: purchaseDate,
    description: `Acquire fixed asset ${assetNo} - ${name}`,
    lines: [
      line(assetAccount, cost, 0, name),
      line(offsetAccount, 0, cost, paymentMethod, target),
    ],
  });

  return tx.fixedAsset.update({
    where: { id: asset.id },
    data: { acquisitionJournalId: posted.journalEntry.id },
    include: { depreciationEntries: true },
  });
});

const recalculateAssetDepreciationTx = async (tx, asset) => {
  const entries = await tx.depreciationEntry.findMany({
    where: { fixedAssetId: asset.id },
    orderBy: [{ periodDate: "asc" }, { createdAt: "asc" }],
  });
  const depreciableBase = money(Number(asset.cost) - Number(asset.salvageValue));
  let accumulated = 0;
  for (const entry of entries) {
    accumulated = Math.min(depreciableBase, money(accumulated + Number(entry.amount)));
    const carryingValueAfter = Math.max(Number(asset.salvageValue), money(Number(asset.cost) - accumulated));
    if (money(entry.accumulatedAfter) !== accumulated || money(entry.carryingValueAfter) !== carryingValueAfter) {
      await tx.depreciationEntry.update({
        where: { id: entry.id },
        data: { accumulatedAfter: accumulated, carryingValueAfter },
      });
    }
  }
  const status = accumulated >= depreciableBase ? "FULLY_DEPRECIATED" : "ACTIVE";
  return tx.fixedAsset.update({
    where: { id: asset.id },
    data: {
      accumulatedDepreciation: accumulated,
      carryingValue: Math.max(Number(asset.salvageValue), money(Number(asset.cost) - accumulated)),
      ...(asset.status !== "DISPOSED" && { status }),
    },
  });
};

const postDepreciationTx = async (tx, {
  companyId,
  userId,
  asset,
  periodDate,
  requestId,
  journalDate = periodDate,
}) => {
  const normalizedPeriod = monthEnd(periodDate);
  const normalizedRequestId = String(requestId || `DEP:${asset.id}:${normalizedPeriod.toISOString().slice(0, 10)}`).slice(0, 120);
  const existingByRequest = await tx.depreciationEntry.findFirst({
    where: { companyId, requestId: normalizedRequestId },
  });
  if (existingByRequest) {
    const sameAsset = existingByRequest.fixedAssetId === asset.id;
    const samePeriod = monthEnd(existingByRequest.periodDate).getTime() === normalizedPeriod.getTime();
    if (!sameAsset || !samePeriod) {
      throw httpError(409, "This depreciation requestId was already used for a different asset or period");
    }
    return { entry: existingByRequest, duplicate: true };
  }

  const existingPeriod = await tx.depreciationEntry.findFirst({
    where: { fixedAssetId: asset.id, periodDate: normalizedPeriod },
  });
  if (existingPeriod) return { entry: existingPeriod, duplicate: true };

  if (normalizedPeriod < monthEnd(asset.placedInServiceDate)) {
    throw httpError(400, "Depreciation predates the placed-in-service month");
  }
  if (asset.disposalDate && normalizedPeriod > monthEnd(asset.disposalDate)) {
    throw httpError(409, "Depreciation cannot be posted after disposal");
  }

  await accounting.assertPeriodOpen(tx, { companyId, entryDate: journalDate, userId });
  const total = await tx.depreciationEntry.aggregate({
    where: { fixedAssetId: asset.id },
    _sum: { amount: true },
  });
  const accumulated = money(total._sum.amount);
  const amount = calculateMonthlyDepreciation({ ...asset, accumulatedDepreciation: accumulated });
  if (amount <= 0) throw httpError(409, "Asset is fully depreciated");

  const accounts = await accountMap(tx, companyId, userId);
  const expenseAccount = await tx.chartOfAccount.findFirst({
    where: { id: asset.depreciationExpenseAccountId, companyId },
  }) || getAccount(accounts, "DEPRECIATION_EXPENSE");
  const accumulatedAccount = await tx.chartOfAccount.findFirst({
    where: { id: asset.accumulatedDepreciationAccountId, companyId },
  }) || getAccount(accounts, "ACCUMULATED_DEPRECIATION");

  const sourceId = `${normalizedPeriod.toISOString().slice(0, 10)}:${asset.id}`;
  const posted = await accounting.postSourceEntryTx(tx, {
    companyId,
    userId,
    sourceType: "ASSET_DEPRECIATION",
    sourceId,
    entryDate: journalDate,
    description: `Depreciation - ${asset.assetNo} ${asset.name}`,
    requestHash: requestHash({ assetId: asset.id, periodDate: normalizedPeriod.toISOString(), amount }),
    lines: [
      line(expenseAccount, amount, 0),
      line(accumulatedAccount, 0, amount),
    ],
  });

  const entry = await tx.depreciationEntry.create({
    data: {
      companyId,
      fixedAssetId: asset.id,
      periodDate: normalizedPeriod,
      amount,
      accumulatedAfter: 0,
      carryingValueAfter: 0,
      journalEntryId: posted.journalEntry.id,
      requestId: normalizedRequestId,
      createdById: userId || null,
    },
  });
  await recalculateAssetDepreciationTx(tx, asset);
  return { entry, duplicate: false };
};

const depreciateAsset = async ({ companyId, userId, id, payload }) => runSerializable(async (tx) => {
  const asset = await tx.fixedAsset.findFirst({ where: { id, companyId } });
  if (!asset) throw httpError(404, "Fixed asset not found");
  if (asset.status === "DISPOSED") throw httpError(409, "Disposed assets cannot be depreciated");
  return postDepreciationTx(tx, {
    companyId,
    userId,
    asset,
    periodDate: payload.periodDate || new Date(),
    requestId: payload.requestId,
  });
});

const ensureDepreciatedThroughTx = async (tx, { companyId, userId, asset, throughDate }) => {
  const targetPeriod = monthEnd(throughDate);
  const periods = monthEndsBetween(asset.placedInServiceDate, targetPeriod);
  const existing = await tx.depreciationEntry.findMany({
    where: { fixedAssetId: asset.id, periodDate: { lte: targetPeriod } },
    select: { periodDate: true },
  });
  const postedPeriods = new Set(existing.map((entry) => monthEnd(entry.periodDate).toISOString().slice(0, 10)));
  const created = [];
  let currentAsset = asset;
  for (const periodDate of periods) {
    const key = periodDate.toISOString().slice(0, 10);
    if (postedPeriods.has(key)) continue;
    const amount = calculateMonthlyDepreciation(currentAsset);
    if (amount <= 0) break;
    const result = await postDepreciationTx(tx, {
      companyId,
      userId,
      asset: currentAsset,
      periodDate,
      requestId: `DISPOSAL-DEP:${asset.id}:${key}`,
      journalDate: periodDate.getTime() === targetPeriod.getTime() ? dateOnly(throughDate) : periodDate,
    });
    if (!result.duplicate) created.push(result.entry);
    currentAsset = await tx.fixedAsset.findFirst({ where: { id: asset.id, companyId } });
  }
  return { asset: currentAsset, created };
};

const disposeAsset = async ({ companyId, userId, id, payload }) => runSerializable(async (tx) => {
  let asset = await tx.fixedAsset.findFirst({ where: { id, companyId } });
  if (!asset) throw httpError(404, "Fixed asset not found");
  if (asset.status === "DISPOSED") return { asset, duplicate: true };

  const disposalDate = dateOnly(payload.disposalDate || new Date());
  const proceeds = money(payload.proceeds);
  const paymentMethod = normalizePaymentMethod(payload.paymentMethod);
  if (proceeds < 0) throw httpError(400, "Proceeds cannot be negative");
  if (disposalDate < asset.purchaseDate || disposalDate < asset.placedInServiceDate) {
    throw httpError(400, "Disposal date cannot be before purchase or placed-in-service date");
  }

  await accounting.assertPeriodOpen(tx, { companyId, entryDate: disposalDate, userId });
  const depreciation = await ensureDepreciatedThroughTx(tx, {
    companyId,
    userId,
    asset,
    throughDate: disposalDate,
  });
  asset = depreciation.asset;

  const accounts = await accountMap(tx, companyId, userId);
  const assetAccount = await tx.chartOfAccount.findFirst({
    where: { id: asset.assetAccountId, companyId },
  }) || getAccount(accounts, "FIXED_ASSETS");
  const accumulatedAccount = await tx.chartOfAccount.findFirst({
    where: { id: asset.accumulatedDepreciationAccountId, companyId },
  }) || getAccount(accounts, "ACCUMULATED_DEPRECIATION");
  const proceedsAccount = getAccount(accounts, paymentMethod === "CASH" ? "CASH_ON_HAND" : "BANK");
  const gainAccount = getAccount(accounts, "ASSET_DISPOSAL_GAIN");
  const lossAccount = getAccount(accounts, "ASSET_DISPOSAL_LOSS");
  const difference = money(proceeds - Number(asset.carryingValue));

  const target = await applyOperationalMovementTx(tx, {
    companyId,
    userId,
    method: paymentMethod,
    amount: proceeds,
    direction: "IN",
    bankAccountId: payload.bankAccountId,
    cashSessionId: payload.cashSessionId,
    sourceType: "FIXED_ASSET_DISPOSAL",
    sourceId: id,
    occurredAt: disposalDate,
    note: `Dispose fixed asset ${asset.assetNo} - ${asset.name}`,
  });

  const lines = [
    ...(proceeds > 0 ? [line(proceedsAccount, proceeds, 0, paymentMethod, target)] : []),
    ...(Number(asset.accumulatedDepreciation) > 0
      ? [line(accumulatedAccount, Number(asset.accumulatedDepreciation), 0)]
      : []),
    ...(difference < 0 ? [line(lossAccount, Math.abs(difference), 0)] : []),
    line(assetAccount, 0, Number(asset.cost)),
    ...(difference > 0 ? [line(gainAccount, 0, difference)] : []),
  ];
  const posted = await accounting.postSourceEntryTx(tx, {
    companyId,
    userId,
    sourceType: "FIXED_ASSET_DISPOSAL",
    sourceId: id,
    entryDate: disposalDate,
    description: `Dispose fixed asset ${asset.assetNo} - ${asset.name}`,
    lines,
  });

  const updated = await tx.fixedAsset.update({
    where: { id },
    data: {
      status: "DISPOSED",
      disposalDate,
      disposalProceeds: proceeds,
      disposalJournalId: posted.journalEntry.id,
      carryingValue: 0,
    },
  });
  return {
    asset: updated,
    depreciationEntriesCreated: depreciation.created.length,
    duplicate: false,
  };
});

const listBudgets = async ({ companyId, fiscalYear }) => ({
  items: await prisma.budget.findMany({
    where: { companyId, ...(fiscalYear && { fiscalYear: Number(fiscalYear) }) },
    include: { lines: { include: { account: true }, orderBy: [{ month: "asc" }, { account: { code: "asc" } }] } },
    orderBy: { createdAt: "desc" },
  }),
});

const normalizeBudgetLines = (companyId, lines) => {
  const normalized = new Map();
  for (const item of lines) {
    const month = Number(item.month);
    const amount = money(item.amount);
    const accountId = String(item.accountId || "");
    if (!accountId || !Number.isInteger(month) || month < 1 || month > 12 || amount < 0) {
      throw httpError(400, "Budget line is invalid");
    }
    const key = `${accountId}:${month}`;
    const previous = normalized.get(key);
    normalized.set(key, {
      companyId,
      accountId,
      month,
      amount: money((previous?.amount || 0) + amount),
      note: item.note || previous?.note || null,
    });
  }
  return [...normalized.values()];
};

const createBudget = async ({ companyId, userId, payload }) => runSerializable(async (tx) => {
  const name = String(payload.name || "").trim();
  const fiscalYear = Number(payload.fiscalYear);
  const startDate = dateOnly(payload.startDate || `${fiscalYear}-01-01`);
  const endDate = dateOnly(payload.endDate || `${fiscalYear}-12-31`);
  const lines = normalizeBudgetLines(companyId, Array.isArray(payload.lines) ? payload.lines : []);
  if (!name || !Number.isInteger(fiscalYear) || endDate < startDate || !lines.length) {
    throw httpError(400, "Budget fields are invalid");
  }
  const accountIds = [...new Set(lines.map((item) => item.accountId))];
  const count = await tx.chartOfAccount.count({ where: { companyId, id: { in: accountIds }, active: true } });
  if (count !== accountIds.length) throw httpError(400, "Budget account is invalid");
  return tx.budget.create({
    data: {
      companyId,
      name,
      fiscalYear,
      startDate,
      endDate,
      controlMode: ["WARN", "BLOCK"].includes(payload.controlMode) ? payload.controlMode : "WARN",
      createdById: userId || null,
      lines: { create: lines },
    },
    include: { lines: { include: { account: true } } },
  });
});

const updateBudget = async ({ companyId, id, payload }) => runSerializable(async (tx) => {
  const budget = await tx.budget.findFirst({ where: { id, companyId }, include: { lines: true } });
  if (!budget) throw httpError(404, "Budget not found");
  if (budget.status !== "DRAFT") throw httpError(409, "Only draft budgets can be edited");
  const data = {
    ...(payload.name !== undefined && { name: String(payload.name).trim() }),
    ...(payload.controlMode !== undefined && {
      controlMode: ["WARN", "BLOCK"].includes(payload.controlMode) ? payload.controlMode : budget.controlMode,
    }),
  };
  if (Array.isArray(payload.lines)) {
    const lines = normalizeBudgetLines(companyId, payload.lines);
    const accountIds = [...new Set(lines.map((item) => item.accountId))];
    const count = await tx.chartOfAccount.count({ where: { companyId, id: { in: accountIds }, active: true } });
    if (count !== accountIds.length) throw httpError(400, "Budget account is invalid");
    await tx.budgetLine.deleteMany({ where: { budgetId: id } });
    data.lines = { create: lines };
  }
  return tx.budget.update({
    where: { id },
    data,
    include: { lines: { include: { account: true } } },
  });
});

const assertNoOverlappingApprovedBudgetTx = async (tx, { companyId, budget }) => {
  const candidateKeys = new Set(budget.lines.map((item) => `${item.accountId}:${item.month}`));
  const overlaps = await tx.budget.findMany({
    where: {
      companyId,
      id: { not: budget.id },
      status: { in: ["APPROVED", "LOCKED"] },
      startDate: { lte: budget.endDate },
      endDate: { gte: budget.startDate },
    },
    include: { lines: { select: { accountId: true, month: true } } },
  });
  const conflict = overlaps.find((other) => other.lines.some((item) => candidateKeys.has(`${item.accountId}:${item.month}`)));
  if (conflict) {
    throw httpError(409, `Budget overlaps approved/locked budget "${conflict.name}" for the same account and month`);
  }
};

const approveBudget = async ({ companyId, userId, id, lock = false }) => runSerializable(async (tx) => {
  const budget = await tx.budget.findFirst({ where: { id, companyId }, include: { lines: true } });
  if (!budget) throw httpError(404, "Budget not found");
  if (!budget.lines.length) throw httpError(409, "Budget has no lines");
  if (budget.status === "LOCKED") return budget;
  if (budget.status === "APPROVED" && !lock) return budget;
  await assertNoOverlappingApprovedBudgetTx(tx, { companyId, budget });
  return tx.budget.update({
    where: { id },
    data: lock
      ? {
        status: "LOCKED",
        lockedAt: new Date(),
        approvedAt: budget.approvedAt || new Date(),
        approvedById: budget.approvedById || userId,
      }
      : { status: "APPROVED", approvedAt: new Date(), approvedById: userId },
    include: { lines: { include: { account: true } } },
  });
});

const budgetVariance = async ({ companyId, budgetId }) => {
  if (typeof budgetId !== "string" || !budgetId.trim()) throw httpError(400, "budgetId is required");
  const budget = await prisma.budget.findFirst({
    where: { id: budgetId, companyId },
    include: { lines: { include: { account: true } } },
  });
  if (!budget) throw httpError(404, "Budget not found");
  const accountIds = [...new Set(budget.lines.map((item) => item.accountId))];
  const rows = await prisma.journalLine.findMany({
    where: {
      companyId,
      accountId: { in: accountIds },
      journalEntry: {
        status: "POSTED",
        entryDate: { gte: budget.startDate, lte: new Date(new Date(budget.endDate).setUTCHours(23, 59, 59, 999)) },
      },
    },
    select: {
      accountId: true,
      debit: true,
      credit: true,
      journalEntry: { select: { entryDate: true } },
    },
  });
  const normalBalance = new Map(budget.lines.map((item) => [item.accountId, item.account.normalBalance]));
  const actual = new Map();
  for (const row of rows) {
    const month = new Date(row.journalEntry.entryDate).getUTCMonth() + 1;
    const key = `${row.accountId}:${month}`;
    const movement = normalBalance.get(row.accountId) === "CREDIT"
      ? Number(row.credit) - Number(row.debit)
      : Number(row.debit) - Number(row.credit);
    actual.set(key, money((actual.get(key) || 0) + movement));
  }
  const items = budget.lines.map((item) => {
    const budgetAmount = money(item.amount);
    const actualAmount = money(actual.get(`${item.accountId}:${item.month}`) || 0);
    return {
      ...item,
      budgetAmount,
      actualAmount,
      variance: money(budgetAmount - actualAmount),
      utilizationPct: budgetAmount > 0 ? money((actualAmount / budgetAmount) * 100) : actualAmount > 0 ? 100 : 0,
      overBudget: actualAmount > budgetAmount,
    };
  });
  return {
    budget,
    items,
    summary: {
      budget: money(items.reduce((sum, item) => sum + item.budgetAmount, 0)),
      actual: money(items.reduce((sum, item) => sum + item.actualAmount, 0)),
      variance: money(items.reduce((sum, item) => sum + item.variance, 0)),
      overBudgetLines: items.filter((item) => item.overBudget).length,
    },
  };
};

const assertBudgetAvailable = async ({
  companyId,
  accountSystemKey,
  entryDate,
  amount,
  excludeSourceId = null,
  db = prisma,
}) => {
  if (!db?.budget?.findFirst || !db?.chartOfAccount?.findFirst) return { allowed: true };
  const date = dateOnly(entryDate);
  const month = date.getUTCMonth() + 1;
  const account = await db.chartOfAccount.findFirst({ where: { companyId, systemKey: accountSystemKey } });
  if (!account) return { allowed: true };
  const budget = await db.budget.findFirst({
    where: {
      companyId,
      status: { in: ["APPROVED", "LOCKED"] },
      startDate: { lte: date },
      endDate: { gte: date },
      lines: { some: { accountId: account.id, month } },
    },
    include: { lines: { where: { accountId: account.id, month } } },
    orderBy: { approvedAt: "desc" },
  });
  if (!budget || !budget.lines.length) return { allowed: true };

  const from = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const to = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
  let current = 0;
  if (accountSystemKey === "OPERATING_EXPENSE" && db.expense?.aggregate) {
    const aggregate = await db.expense.aggregate({
      where: { companyId, expenseDate: { gte: from, lte: to } },
      _sum: { amount: true },
    });
    current = money(aggregate._sum.amount);
  } else if (accountSystemKey === "FIXED_ASSETS" && db.fixedAsset?.aggregate) {
    const aggregate = await db.fixedAsset.aggregate({
      where: {
        companyId,
        purchaseDate: { gte: from, lte: to },
        ...(excludeSourceId && { id: { not: excludeSourceId } }),
      },
      _sum: { cost: true },
    });
    current = money(aggregate._sum.cost);
  } else if (accountSystemKey === "PAYROLL_EXPENSE" && db.payroll?.findMany) {
    const payrollMonth = `${date.getUTCFullYear()}-${String(month).padStart(2, "0")}`;
    const rows = await db.payroll.findMany({
      where: { companyId, payrollMonth, ...(excludeSourceId && { id: { not: excludeSourceId } }) },
      select: { basicSalary: true, allowances: true },
    });
    current = money(rows.reduce((sum, row) => sum + Number(row.basicSalary) + Number(row.allowances), 0));
  } else {
    const aggregate = await db.journalLine.aggregate({
      where: {
        companyId,
        accountId: account.id,
        journalEntry: { status: "POSTED", entryDate: { gte: from, lte: to } },
      },
      _sum: { debit: true, credit: true },
    });
    current = money(Number(aggregate._sum.debit || 0) - Number(aggregate._sum.credit || 0));
  }
  const limit = money(budget.lines[0].amount);
  const projection = calculateBudgetProjection({ current, requested: amount, limit });
  if (projection.overBudget && budget.controlMode === "BLOCK") {
    throw httpError(409, `Budget limit exceeded for ${account.name}: ${projection.projected} > ${limit}`);
  }
  return {
    allowed: !projection.overBudget || budget.controlMode !== "BLOCK",
    warning: projection.overBudget,
    budgetId: budget.id,
    limit,
    current,
    projected: projection.projected,
  };
};

const listPayrollAccounting = async ({ companyId, payrollMonth, status }) => {
  const items = await prisma.payroll.findMany({
    where: {
      companyId,
      ...(payrollMonth && { payrollMonth }),
      ...(status && status !== "all" && { accountingStatus: status }),
    },
    include: { employee: { select: { id: true, employeeNo: true, fullName: true } } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return {
    items: items.map(publicPayroll),
    summary: {
      total: items.length,
      unposted: items.filter((item) => item.accountingStatus === "UNPOSTED").length,
      accrued: items.filter((item) => item.accountingStatus === "ACCRUED").length,
      paid: items.filter((item) => item.accountingStatus === "PAID").length,
      netSalary: money(items.reduce((sum, item) => sum + Number(item.netSalary), 0)),
    },
  };
};

const accruePayroll = async ({ companyId, userId, id, payload }) => runSerializable(async (tx) => {
  const payroll = await tx.payroll.findFirst({ where: { id, companyId }, include: { employee: true } });
  if (!payroll) throw httpError(404, "Payroll not found");
  if (payroll.employee?.companyId !== companyId) throw httpError(409, "Payroll employee requires company-scope review");
  validateAppliedPayroll(payroll);
  if (["ACCRUED", "PAID"].includes(payroll.accountingStatus)) return { payroll: publicPayroll(payroll), duplicate: true };
  await assertAppliedOvertimeReadyForAccrual(tx, payroll, new Date());
  const entryDate = dateOnly(payload.entryDate || `${payroll.payrollMonth}-28`);
  await assertBudgetAvailable({
    companyId,
    accountSystemKey: "PAYROLL_EXPENSE",
    entryDate,
    amount: Number(payroll.basicSalary) + Number(payroll.allowances),
    excludeSourceId: id,
    db: tx,
  });
  const accounts = await accountMap(tx, companyId, userId);
  const expenseAccount = getAccount(accounts, "PAYROLL_EXPENSE");
  const payableAccount = getAccount(accounts, "PAYROLL_PAYABLE");
  const withholdingAccount = getAccount(accounts, "WITHHOLDING_TAX_PAYABLE");
  const gross = money(Number(payroll.basicSalary) + Number(payroll.allowances));
  const deductions = money(payroll.deductions);
  const net = money(payroll.netSalary);
  if (gross <= 0 || net < 0 || money(net + deductions) !== gross) {
    throw httpError(409, "Payroll totals are not balanced");
  }
  const posted = await accounting.postSourceEntryTx(tx, {
    companyId,
    userId,
    sourceType: "PAYROLL_ACCRUAL",
    sourceId: id,
    entryDate,
    description: `Payroll accrual ${payroll.payrollMonth} - ${payroll.employee.fullName}`,
    lines: [
      line(expenseAccount, gross, 0),
      line(payableAccount, 0, net),
      ...(deductions > 0 ? [line(withholdingAccount, 0, deductions)] : []),
    ],
  });
  const updated = await tx.payroll.update({
    where: { id },
    data: {
      accountingStatus: "ACCRUED",
      accrualJournalId: posted.journalEntry.id,
      accruedAt: new Date(),
    },
    include: { employee: true },
  });
  return { payroll: publicPayroll(updated), duplicate: false };
});

const payPayroll = async ({ companyId, userId, id, payload }) => runSerializable(async (tx) => {
  const payroll = await tx.payroll.findFirst({ where: { id, companyId }, include: { employee: true } });
  if (!payroll) throw httpError(404, "Payroll not found");
  if (payroll.employee?.companyId !== companyId) throw httpError(409, "Payroll employee requires company-scope review");
  const application = validateAppliedPayroll(payroll);
  if (payroll.accountingStatus === "PAID") return { payroll: publicPayroll(payroll), duplicate: true };
  if (application && (!payroll.accrualJournalId || !payroll.accruedAt || payroll.paymentJournalId != null || payroll.accountingPaidAt != null || payroll.paymentStatus !== "PENDING")) throw httpError(409, "Applied overtime payroll accounting references require review");
  if (payroll.accountingStatus !== "ACCRUED") throw httpError(409, "Payroll must be accrued before payment");

  const paymentDate = dateOnly(payload.paymentDate || new Date());
  const method = normalizePaymentMethod(payload.paymentMethod);
  const amount = money(payroll.netSalary);
  const accounts = await accountMap(tx, companyId, userId);
  const payableAccount = getAccount(accounts, "PAYROLL_PAYABLE");
  const paymentAccount = getAccount(accounts, method === "CASH" ? "CASH_ON_HAND" : "BANK");

  const target = await applyOperationalMovementTx(tx, {
    companyId,
    userId,
    method,
    amount,
    direction: "OUT",
    bankAccountId: payload.bankAccountId,
    cashSessionId: payload.cashSessionId,
    sourceType: "PAYROLL_PAYMENT",
    sourceId: id,
    occurredAt: paymentDate,
    note: `Payroll payment ${payroll.payrollMonth} - ${payroll.employee.fullName}`,
  });

  const posted = await accounting.postSourceEntryTx(tx, {
    companyId,
    userId,
    sourceType: "PAYROLL_PAYMENT",
    sourceId: id,
    entryDate: paymentDate,
    description: `Payroll payment ${payroll.payrollMonth} - ${payroll.employee.fullName}`,
    lines: [
      line(payableAccount, amount, 0),
      line(paymentAccount, 0, amount, method, target),
    ],
  });
  const updated = await tx.payroll.update({
    where: { id },
    data: {
      accountingStatus: "PAID",
      paymentStatus: "PAID",
      paymentDate,
      accountingPaidAt: new Date(),
      paymentMethod: method,
      bankAccountId: method === "BANK" ? payload.bankAccountId : null,
      paymentJournalId: posted.journalEntry.id,
    },
    include: { employee: true },
  });
  return { payroll: publicPayroll(updated), duplicate: false };
});

module.exports = {
  calculateMonthlyDepreciation,
  calculateBudgetProjection,
  monthEndsBetween,
  listFixedAssets,
  createFixedAsset,
  depreciateAsset,
  disposeAsset,
  listBudgets,
  createBudget,
  updateBudget,
  approveBudget,
  budgetVariance,
  assertBudgetAvailable,
  listPayrollAccounting,
  accruePayroll,
  payPayroll,
};
