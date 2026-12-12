const crypto = require("crypto");
const prisma = require("../../config/prisma");
const accounting = require("./accounting.service");

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const positiveInteger = (value, fallback, maximum) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), 1), maximum);
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const canonicalize = (value) => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== "object") return value;
  return Object.keys(value)
    .sort()
    .reduce((result, key) => {
      result[key] = canonicalize(value[key]);
      return result;
    }, {});
};

const makeRequestHash = (payload) =>
  crypto
    .createHash("sha256")
    .update(JSON.stringify(canonicalize(payload)))
    .digest("hex");

const normalizeRequestId = (value) => {
  const requestId = String(value || "").trim();
  if (!/^[A-Za-z0-9:_-]{8,120}$/.test(requestId)) {
    throw createHttpError(400, "requestId must contain 8-120 letters, numbers, colons, underscores or hyphens");
  }
  return requestId;
};

const normalizeBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (value === true || String(value).toLowerCase() === "true" || String(value).toUpperCase() === "ACTIVE") return true;
  if (value === false || String(value).toLowerCase() === "false" || String(value).toUpperCase() === "INACTIVE") return false;
  throw createHttpError(400, "Boolean status is invalid");
};

const normalizeDate = (value, fallback = new Date()) => {
  const date = value ? new Date(value) : fallback;
  if (Number.isNaN(date.getTime())) throw createHttpError(400, "Date is invalid");
  return date;
};

const normalizeBusinessDate = (value) => {
  const date = normalizeDate(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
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

const listCashRegisters = async ({ companyId, search = "", status, page = 1, limit = 20 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 20, 100);
  const where = {
    companyId,
    ...(status !== undefined && status !== "all" && { status: String(status) === "true" }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
        { store: { is: { name: { contains: search, mode: "insensitive" } } } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.cashRegister.findMany({
      where,
      include: {
        store: { select: { id: true, name: true } },
        sessions: {
          where: { status: "OPEN" },
          take: 1,
          orderBy: { openedAt: "desc" },
          select: { id: true, openedAt: true, openingCash: true, status: true },
        },
      },
      orderBy: [{ status: "desc" }, { name: "asc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.cashRegister.count({ where }),
  ]);
  return {
    cashRegisters: items,
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

const createCashRegister = async ({ companyId, userId, payload }) => {
  const name = String(payload.name || "").trim();
  const code = String(payload.code || "").trim().toUpperCase();
  const openingFloat = money(payload.openingFloat);
  if (!name || !code) throw createHttpError(400, "Cash register name and code are required");
  if (openingFloat < 0) throw createHttpError(400, "Opening float cannot be negative");
  if (payload.storeId) {
    const store = await prisma.store.findFirst({ where: { id: payload.storeId, companyId }, select: { id: true } });
    if (!store) throw createHttpError(404, "Store not found");
  }
  try {
    return await prisma.cashRegister.create({
      data: {
        companyId,
        storeId: payload.storeId || null,
        name,
        code,
        openingFloat,
        status: normalizeBoolean(payload.status, true),
        createdById: userId || null,
      },
      include: { store: { select: { id: true, name: true } } },
    });
  } catch (error) {
    if (error?.code === "P2002") throw createHttpError(409, "Cash register code already exists");
    throw error;
  }
};

const updateCashRegister = async ({ companyId, id, payload }) => {
  const existing = await prisma.cashRegister.findFirst({
    where: { id, companyId },
    include: { sessions: { where: { status: "OPEN" }, select: { id: true }, take: 1 } },
  });
  if (!existing) throw createHttpError(404, "Cash register not found");
  if (payload.storeId) {
    const store = await prisma.store.findFirst({ where: { id: payload.storeId, companyId }, select: { id: true } });
    if (!store) throw createHttpError(404, "Store not found");
  }
  if (payload.status !== undefined && !normalizeBoolean(payload.status, existing.status) && existing.sessions.length) {
    throw createHttpError(409, "Close the active cash session before deactivating this register");
  }
  const data = {};
  if (payload.name !== undefined) data.name = String(payload.name || "").trim();
  if (payload.code !== undefined) data.code = String(payload.code || "").trim().toUpperCase();
  if (payload.storeId !== undefined) data.storeId = payload.storeId || null;
  if (payload.openingFloat !== undefined) {
    const amount = money(payload.openingFloat);
    if (amount < 0) throw createHttpError(400, "Opening float cannot be negative");
    data.openingFloat = amount;
  }
  if (payload.status !== undefined) data.status = normalizeBoolean(payload.status, existing.status);
  try {
    return await prisma.cashRegister.update({
      where: { id },
      data,
      include: { store: { select: { id: true, name: true } } },
    });
  } catch (error) {
    if (error?.code === "P2002") throw createHttpError(409, "Cash register code already exists");
    throw error;
  }
};

const openCashSession = async ({ companyId, userId, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  const normalizedPayload = {
    cashRegisterId: String(payload.cashRegisterId || "").trim(),
    openingCash: money(payload.openingCash),
    businessDate: normalizeBusinessDate(payload.businessDate).toISOString(),
    note: String(payload.note || "").trim() || null,
  };
  const requestHash = makeRequestHash(normalizedPayload);
  if (!normalizedPayload.cashRegisterId) throw createHttpError(400, "cashRegisterId is required");
  if (normalizedPayload.openingCash < 0) throw createHttpError(400, "Opening cash cannot be negative");

  try {
    return await runSerializable(async (tx) => {
      const duplicate = await tx.cashRegisterSession.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) {
          throw createHttpError(409, "This requestId was already used for a different cash session");
        }
        return { session: duplicate, duplicate: true };
      }
      const register = await tx.cashRegister.findFirst({
        where: { id: normalizedPayload.cashRegisterId, companyId, status: true },
      });
      if (!register) throw createHttpError(404, "Active cash register not found");
      const active = await tx.cashRegisterSession.findFirst({
        where: { companyId, cashRegisterId: register.id, status: "OPEN" },
        select: { id: true },
      });
      if (active) throw createHttpError(409, "This cash register already has an open session");
      await accounting.assertPeriodEditable({ companyId, entryDate: normalizedPayload.businessDate, db: tx });
      const session = await tx.cashRegisterSession.create({
        data: {
          companyId,
          cashRegisterId: register.id,
          requestId,
          requestHash,
          businessDate: normalizeBusinessDate(payload.businessDate),
          openingCash: normalizedPayload.openingCash,
          openedById: userId || null,
          note: normalizedPayload.note,
        },
        include: { cashRegister: { include: { store: true } } },
      });
      await tx.auditLog.create({
        data: {
          companyId,
          userId: userId || null,
          module: "finance",
          action: "CASH_SESSION_OPENED",
          method: "POST",
          path: "/finance/cash-sessions/open",
          entityType: "CashRegisterSession",
          entityId: session.id,
          description: `Cash session opened for ${register.name}`,
          metadata: { requestId, openingCash: normalizedPayload.openingCash, cashRegisterId: register.id },
        },
      });
      return { session, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.cashRegisterSession.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) {
          throw createHttpError(409, "This requestId was already used for a different cash session");
        }
        return { session: duplicate, duplicate: true };
      }
      throw createHttpError(409, "This cash register already has an open session");
    }
    throw error;
  }
};

const normalizeMovementType = (value) => {
  const type = String(value || "").trim().toUpperCase();
  if (!['CASH_IN', 'CASH_OUT', 'ADJUSTMENT'].includes(type)) {
    throw createHttpError(400, "Movement type must be CASH_IN, CASH_OUT or ADJUSTMENT");
  }
  return type;
};

const addCashMovement = async ({ companyId, userId, sessionId, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  const type = normalizeMovementType(payload.type);
  const amount = money(payload.amount);
  if (amount <= 0) throw createHttpError(400, "Movement amount must be greater than zero");
  const impact = type === "CASH_OUT" ? -amount : type === "CASH_IN" ? amount : money(payload.impact);
  if (impact === 0 || Math.abs(impact) !== amount) {
    throw createHttpError(400, "Adjustment impact must equal either the positive or negative amount");
  }
  const normalizedPayload = {
    sessionId,
    type,
    amount,
    impact,
    note: String(payload.note || "").trim() || null,
    occurredAt: payload.occurredAt ? normalizeDate(payload.occurredAt).toISOString() : null,
  };
  const requestHash = makeRequestHash(normalizedPayload);
  try {
    return await runSerializable(async (tx) => {
      const duplicate = await tx.cashMovement.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different movement");
        return { movement: duplicate, duplicate: true };
      }
      const session = await tx.cashRegisterSession.findFirst({ where: { id: sessionId, companyId, status: "OPEN" } });
      if (!session) throw createHttpError(409, "Open cash session not found");
      await accounting.assertPeriodEditable({ companyId, entryDate: payload.occurredAt || new Date(), db: tx });
      const movement = await tx.cashMovement.create({
        data: {
          companyId,
          cashSessionId: session.id,
          requestId,
          requestHash,
          type,
          amount,
          impact,
          note: normalizedPayload.note,
          occurredAt: normalizeDate(payload.occurredAt),
          createdById: userId || null,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId,
          userId: userId || null,
          module: "finance",
          action: "CASH_MOVEMENT_CREATED",
          method: "POST",
          path: `/finance/cash-sessions/${session.id}/movements`,
          entityType: "CashMovement",
          entityId: movement.id,
          description: `${type.replaceAll("_", " ")} recorded`,
          metadata: { requestId, amount, impact, cashSessionId: session.id },
        },
      });
      return { movement, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.cashMovement.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different movement");
        return { movement: duplicate, duplicate: true };
      }
    }
    throw error;
  }
};

const paymentCashImpact = (payment) => {
  const amount = money(payment.amount);
  if (payment.paymentMethod !== "CASH") return 0;
  if (payment.partySettlement) {
    const type = payment.partySettlement.type;
    if (type === "CUSTOMER_RECEIPT" || type === "SUPPLIER_REFUND") return amount;
    if (type === "CUSTOMER_REFUND" || type === "SUPPLIER_PAYMENT") return -amount;
  }
  if (payment.purchaseReturnId && payment.direction === "REFUND") return amount;
  if (payment.purchaseId && payment.direction === "PAYMENT") return -amount;
  if (payment.saleReturnId && payment.direction === "REFUND") return -amount;
  if (payment.saleId && payment.direction === "PAYMENT") return amount;
  return payment.direction === "REFUND" ? -amount : amount;
};

const calculateSessionSummary = async (db, session, endAt = new Date()) => {
  const register = session.cashRegister || (await db.cashRegister.findUnique({ where: { id: session.cashRegisterId }, include: { store: true } }));
  const startAt = session.openedAt;
  const closedAt = endAt;
  const paymentRows = await db.payment.findMany({
    where: {
      companyId: session.companyId,
      paidAt: { gte: startAt, lte: closedAt },
      status: { in: ["PAID", "PARTIAL", "REFUNDED"] },
    },
    include: {
      sale: { select: { storeId: true, createdById: true } },
      purchase: { select: { storeId: true, createdById: true } },
      partySettlement: { select: { type: true, createdById: true } },
    },
  });

  const scopedPayments = paymentRows.filter((row) => {
    if (row.sale) {
      if (register?.storeId && row.sale.storeId !== register.storeId) return false;
      return !session.openedById || !row.sale.createdById || row.sale.createdById === session.openedById;
    }
    if (row.purchase) {
      if (register?.storeId && row.purchase.storeId !== register.storeId) return false;
      return !session.openedById || !row.purchase.createdById || row.purchase.createdById === session.openedById;
    }
    if (row.partySettlement) return !session.openedById || row.partySettlement.createdById === session.openedById;
    return false;
  });

  let cashSales = 0;
  let cashRefunds = 0;
  let paymentCashNet = 0;
  let nonCashSales = 0;
  for (const payment of scopedPayments) {
    const impact = paymentCashImpact(payment);
    paymentCashNet = money(paymentCashNet + impact);
    if (payment.paymentMethod === "CASH") {
      if (impact >= 0) cashSales = money(cashSales + impact);
      else cashRefunds = money(cashRefunds + Math.abs(impact));
    } else if (payment.saleId && payment.direction === "PAYMENT") {
      nonCashSales = money(nonCashSales + money(payment.amount));
    }
  }

  const creatorWhere = session.openedById ? { createdById: session.openedById } : {};
  const [incomeAgg, expenseAgg, movements, salesAgg] = await Promise.all([
    db.income.aggregate({
      where: {
        companyId: session.companyId,
        ...creatorWhere,
        status: "RECEIVED",
        paymentMethod: "CASH",
        incomeDate: { gte: startAt, lte: closedAt },
      },
      _sum: { amount: true },
    }),
    db.expense.aggregate({
      where: {
        companyId: session.companyId,
        ...creatorWhere,
        status: "PAID",
        paymentMethod: "CASH",
        expenseDate: { gte: startAt, lte: closedAt },
      },
      _sum: { amount: true },
    }),
    db.cashMovement.findMany({ where: { companyId: session.companyId, cashSessionId: session.id, occurredAt: { lte: closedAt } } }),
    db.sale.aggregate({
      where: {
        companyId: session.companyId,
        status: { in: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED"] },
        createdAt: { gte: startAt, lte: closedAt },
        ...(register?.storeId && { storeId: register.storeId }),
        ...(session.openedById && { createdById: session.openedById }),
      },
      _sum: { grandTotal: true },
      _count: { id: true },
    }),
  ]);
  const cashIncome = money(incomeAgg._sum.amount);
  const cashExpenses = money(expenseAgg._sum.amount);
  let manualCashIn = 0;
  let manualCashOut = 0;
  let manualNet = 0;
  movements.forEach((movement) => {
    const impact = money(movement.impact);
    manualNet = money(manualNet + impact);
    if (impact > 0) manualCashIn = money(manualCashIn + impact);
    else manualCashOut = money(manualCashOut + Math.abs(impact));
  });
  const expectedCash = money(session.openingCash + paymentCashNet + cashIncome - cashExpenses + manualNet);
  return {
    openingCash: money(session.openingCash),
    cashSales,
    cashRefunds,
    cashIncome,
    cashExpenses,
    manualCashIn,
    manualCashOut,
    paymentCashNet,
    expectedCash,
    nonCashSales,
    totalSales: money(salesAgg._sum.grandTotal),
    saleCount: salesAgg._count.id || 0,
    paymentCount: scopedPayments.length,
    movementCount: movements.length,
    openedAt: startAt,
    calculatedAt: closedAt,
  };
};

const listCashSessions = async ({ companyId, status, cashRegisterId, page = 1, limit = 20 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 20, 100);
  const where = {
    companyId,
    ...(status && status !== "all" && { status: String(status).toUpperCase() }),
    ...(cashRegisterId && { cashRegisterId }),
  };
  const [items, total] = await Promise.all([
    prisma.cashRegisterSession.findMany({
      where,
      include: {
        cashRegister: { include: { store: true } },
        openedBy: { select: { id: true, fullName: true } },
        closedBy: { select: { id: true, fullName: true } },
        dailyClosing: true,
      },
      orderBy: { openedAt: "desc" },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.cashRegisterSession.count({ where }),
  ]);
  return {
    cashSessions: items,
    items,
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) },
  };
};

const getSessionPreview = async ({ companyId, sessionId }) => {
  const session = await prisma.cashRegisterSession.findFirst({
    where: { id: sessionId, companyId },
    include: { cashRegister: { include: { store: true } }, dailyClosing: true },
  });
  if (!session) throw createHttpError(404, "Cash session not found");
  const summary = session.dailyClosing || (await calculateSessionSummary(prisma, session, session.closedAt || new Date()));
  return { session, summary };
};

const closeCashSession = async ({ companyId, userId, sessionId, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  const countedCash = money(payload.countedCash);
  if (countedCash < 0) throw createHttpError(400, "Counted cash cannot be negative");
  const normalizedPayload = { sessionId, countedCash, note: String(payload.note || "").trim() || null };
  const requestHash = makeRequestHash(normalizedPayload);

  try {
    return await runSerializable(async (tx) => {
      const existingClosing = await tx.dailyClosing.findFirst({ where: { companyId, requestId }, include: { cashSession: true, cashRegister: true } });
      if (existingClosing) {
        if (existingClosing.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different closing");
        return { closing: existingClosing, duplicate: true };
      }
      const session = await tx.cashRegisterSession.findFirst({
        where: { id: sessionId, companyId },
        include: { cashRegister: { include: { store: true } }, dailyClosing: true },
      });
      if (!session) throw createHttpError(404, "Cash session not found");
      if (session.dailyClosing) return { closing: session.dailyClosing, duplicate: true };
      if (session.status !== "OPEN") throw createHttpError(409, "Cash session is already closed");
      await accounting.assertPeriodEditable({ companyId, entryDate: session.businessDate, db: tx });
      const closedAt = new Date();
      const summary = await calculateSessionSummary(tx, session, closedAt);
      const variance = money(countedCash - summary.expectedCash);
      const claimed = await tx.cashRegisterSession.updateMany({
        where: { id: session.id, companyId, status: "OPEN" },
        data: {
          status: "CLOSED",
          closeRequestId: requestId,
          expectedCash: summary.expectedCash,
          countedCash,
          variance,
          closedAt,
          closedById: userId || null,
          note: normalizedPayload.note || session.note,
        },
      });
      if (claimed.count !== 1) throw createHttpError(409, "Cash session changed while closing");
      const closing = await tx.dailyClosing.create({
        data: {
          companyId,
          cashSessionId: session.id,
          cashRegisterId: session.cashRegisterId,
          requestId,
          requestHash,
          businessDate: session.businessDate,
          openingCash: summary.openingCash,
          cashSales: summary.cashSales,
          cashRefunds: summary.cashRefunds,
          cashIncome: summary.cashIncome,
          cashExpenses: summary.cashExpenses,
          manualCashIn: summary.manualCashIn,
          manualCashOut: summary.manualCashOut,
          expectedCash: summary.expectedCash,
          countedCash,
          variance,
          nonCashSales: summary.nonCashSales,
          totalSales: summary.totalSales,
          snapshot: summary,
          note: normalizedPayload.note,
          closedAt,
          createdById: userId || null,
        },
        include: { cashSession: true, cashRegister: true },
      });
      await tx.auditLog.create({
        data: {
          companyId,
          userId: userId || null,
          module: "finance",
          action: "DAILY_CLOSING_COMPLETED",
          method: "POST",
          path: `/finance/cash-sessions/${session.id}/close`,
          entityType: "DailyClosing",
          entityId: closing.id,
          description: `Daily closing completed for ${session.cashRegister.name}`,
          metadata: { requestId, expectedCash: summary.expectedCash, countedCash, variance },
        },
      });
      return { closing, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.dailyClosing.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different closing");
        return { closing: duplicate, duplicate: true };
      }
    }
    throw error;
  }
};

const listDailyClosings = async ({ companyId, cashRegisterId, startDate, endDate, page = 1, limit = 20 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 20, 100);
  const dateWhere = {};
  if (startDate) dateWhere.gte = normalizeBusinessDate(startDate);
  if (endDate) dateWhere.lte = normalizeBusinessDate(endDate);
  const where = {
    companyId,
    ...(cashRegisterId && { cashRegisterId }),
    ...(Object.keys(dateWhere).length && { businessDate: dateWhere }),
  };
  const [items, total, aggregate] = await Promise.all([
    prisma.dailyClosing.findMany({
      where,
      include: { cashRegister: { include: { store: true } }, cashSession: true, createdBy: { select: { id: true, fullName: true } } },
      orderBy: [{ businessDate: "desc" }, { closedAt: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.dailyClosing.count({ where }),
    prisma.dailyClosing.aggregate({ where, _sum: { totalSales: true, expectedCash: true, countedCash: true, variance: true } }),
  ]);
  return {
    dailyClosings: items,
    items,
    summary: {
      totalSales: money(aggregate._sum.totalSales),
      expectedCash: money(aggregate._sum.expectedCash),
      countedCash: money(aggregate._sum.countedCash),
      variance: money(aggregate._sum.variance),
      totalClosings: total,
    },
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) },
  };
};

const normalizeJournalLines = (lines) => {
  if (!Array.isArray(lines) || lines.length < 2) throw createHttpError(400, "At least two journal lines are required");
  let totalDebit = 0;
  let totalCredit = 0;
  const normalized = lines.map((line, index) => {
    const debit = money(line.debit);
    const credit = money(line.credit);
    if (!((debit > 0 && credit === 0) || (credit > 0 && debit === 0))) {
      throw createHttpError(400, `Journal line ${index + 1} must contain either debit or credit`);
    }
    const accountType = String(line.accountType || "OTHER").trim().toUpperCase();
    const validTypes = ["CASH", "BANK", "RECEIVABLE", "PAYABLE", "REVENUE", "EXPENSE", "EQUITY", "INVENTORY", "COGS", "OTHER"];
    if (!validTypes.includes(accountType)) throw createHttpError(400, `Journal line ${index + 1} has an invalid account type`);
    if (accountType === "BANK" && !line.bankAccountId) throw createHttpError(400, `Journal line ${index + 1} requires a bank account`);
    if (accountType === "CASH" && !line.cashSessionId) throw createHttpError(400, `Journal line ${index + 1} requires a cash session`);
    if (!String(line.accountCode || "").trim() || !String(line.accountName || "").trim()) {
      throw createHttpError(400, `Journal line ${index + 1} requires account code and name`);
    }
    totalDebit = money(totalDebit + debit);
    totalCredit = money(totalCredit + credit);
    return {
      accountId: line.accountId || null,
      accountType,
      accountCode: String(line.accountCode).trim(),
      accountName: String(line.accountName).trim(),
      bankAccountId: accountType === "BANK" ? line.bankAccountId : null,
      cashSessionId: accountType === "CASH" ? line.cashSessionId : null,
      debit,
      credit,
      memo: String(line.memo || "").trim() || null,
    };
  });
  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw createHttpError(400, "Journal entry must be balanced: total debit must equal total credit");
  }
  return { lines: normalized, totalDebit, totalCredit };
};

const validateJournalTargets = async (db, companyId, lines) => {
  const accountIds = [...new Set(lines.map((line) => line.accountId).filter(Boolean))];
  if (accountIds.length) {
    const count = await db.chartOfAccount.count({ where: { companyId, id: { in: accountIds }, active: true } });
    if (count !== accountIds.length) throw createHttpError(409, "One or more chart accounts are invalid or inactive");
  }
  const bankIds = [...new Set(lines.map((line) => line.bankAccountId).filter(Boolean))];
  const cashIds = [...new Set(lines.map((line) => line.cashSessionId).filter(Boolean))];
  if (bankIds.length) {
    const count = await db.bankAccount.count({ where: { companyId, id: { in: bankIds }, status: true } });
    if (count !== bankIds.length) throw createHttpError(409, "One or more bank accounts are invalid or inactive");
  }
  if (cashIds.length) {
    const count = await db.cashRegisterSession.count({ where: { companyId, id: { in: cashIds }, status: "OPEN" } });
    if (count !== cashIds.length) throw createHttpError(409, "One or more cash sessions are invalid or closed");
  }
};

const createJournalEntry = async ({ companyId, userId, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  const { lines, totalDebit, totalCredit } = normalizeJournalLines(payload.lines);
  const normalizedPayload = {
    entryNo: String(payload.entryNo || `JE-${requestId.replace(/[^A-Za-z0-9]/g, "").slice(-16)}`).trim(),
    entryDate: payload.entryDate ? normalizeDate(payload.entryDate).toISOString() : null,
    description: String(payload.description || "").trim(),
    sourceType: String(payload.sourceType || "MANUAL").trim().toUpperCase(),
    sourceId: String(payload.sourceId || "").trim() || null,
    lines,
  };
  if (!normalizedPayload.description) throw createHttpError(400, "Journal description is required");
  const requestHash = makeRequestHash(normalizedPayload);
  try {
    const existing = await prisma.journalEntry.findFirst({ where: { companyId, requestId }, include: { lines: true } });
    if (existing) {
      if (existing.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different journal entry");
      return { journalEntry: existing, duplicate: true };
    }
    await validateJournalTargets(prisma, companyId, lines);
    const journalEntry = await prisma.journalEntry.create({
      data: {
        companyId,
        entryNo: normalizedPayload.entryNo,
        requestId,
        requestHash,
        entryDate: normalizeDate(payload.entryDate),
        description: normalizedPayload.description,
        sourceType: normalizedPayload.sourceType,
        sourceId: normalizedPayload.sourceId,
        totalDebit,
        totalCredit,
        createdById: userId || null,
        lines: { create: lines.map((line) => ({ companyId, ...line })) },
      },
      include: { lines: true },
    });
    return { journalEntry, duplicate: false };
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.journalEntry.findFirst({ where: { companyId, requestId }, include: { lines: true } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different journal entry");
        return { journalEntry: duplicate, duplicate: true };
      }
      throw createHttpError(409, "Journal entry number already exists");
    }
    throw error;
  }
};

const applyPhysicalJournalLines = async (tx, { companyId, userId, entry, lines, reversal = false }) => {
  for (const line of lines) {
    const baseImpact = money(line.debit - line.credit);
    const impact = reversal ? -baseImpact : baseImpact;
    if (line.accountType === "BANK") {
      const amount = Math.abs(impact);
      const updated = impact >= 0
        ? await tx.bankAccount.updateMany({ where: { id: line.bankAccountId, companyId, status: true }, data: { currentBalance: { increment: amount } } })
        : await tx.bankAccount.updateMany({ where: { id: line.bankAccountId, companyId, status: true, currentBalance: { gte: amount } }, data: { currentBalance: { decrement: amount } } });
      if (updated.count !== 1) throw createHttpError(409, "Bank balance changed or is insufficient while posting the journal");
      const account = await tx.bankAccount.findUnique({ where: { id: line.bankAccountId } });
      await tx.bankTransaction.create({
        data: {
          companyId,
          bankAccountId: line.bankAccountId,
          requestId: `${reversal ? "JRV" : "JRN"}:${entry.id}:${line.id}`,
          type: "JOURNAL",
          amount,
          impact,
          balanceAfter: account.currentBalance,
          sourceType: reversal ? "JOURNAL_REVERSAL" : "JOURNAL_ENTRY",
          sourceId: entry.id,
          note: line.memo || entry.description,
          transactionAt: new Date(),
          createdById: userId || null,
        },
      });
    }
    if (line.accountType === "CASH") {
      const session = await tx.cashRegisterSession.findFirst({ where: { id: line.cashSessionId, companyId, status: "OPEN" } });
      if (!session) throw createHttpError(409, "Cash session changed or is already closed");
      await tx.cashMovement.create({
        data: {
          companyId,
          cashSessionId: line.cashSessionId,
          requestId: `${reversal ? "JRV" : "JRN"}:${entry.id}:${line.id}`,
          requestHash: makeRequestHash({ entryId: entry.id, lineId: line.id, reversal, impact }),
          type: "JOURNAL",
          amount: Math.abs(impact),
          impact,
          referenceType: reversal ? "JOURNAL_REVERSAL" : "JOURNAL_ENTRY",
          referenceId: entry.id,
          note: line.memo || entry.description,
          createdById: userId || null,
        },
      });
    }
  }
};

const linkJournalAccounts = async (tx, companyId, lines) => {
  await accounting.ensureDefaultAccounts(tx, companyId);
  const accounts = await tx.chartOfAccount.findMany({ where: { companyId, active: true } });
  const byId = new Map(accounts.map((item) => [item.id, item]));
  const byCode = new Map(accounts.map((item) => [item.code, item]));
  const linked = [];
  for (const line of lines) {
    const account = (line.accountId && byId.get(line.accountId)) || byCode.get(line.accountCode);
    if (!account) throw createHttpError(409, `Chart account ${line.accountCode} is missing or inactive`);
    if (!account.allowManual) throw createHttpError(409, `Account ${account.code} does not allow manual journal posting`);
    if (line.accountId !== account.id || line.accountCode !== account.code || line.accountName !== account.name || line.accountType !== account.accountType) {
      await tx.journalLine.update({ where: { id: line.id }, data: { accountId: account.id, accountCode: account.code, accountName: account.name, accountType: account.accountType } });
    }
    linked.push({ ...line, accountId: account.id, accountCode: account.code, accountName: account.name, accountType: account.accountType });
  }
  return linked;
};

const postJournalEntry = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const entry = await tx.journalEntry.findFirst({ where: { id, companyId }, include: { lines: true } });
    if (!entry) throw createHttpError(404, "Journal entry not found");
    if (entry.status === "POSTED") return { journalEntry: entry, duplicate: true };
    if (entry.status !== "DRAFT") throw createHttpError(409, "Only draft journal entries can be posted");
    const normalized = normalizeJournalLines(entry.lines);
    if (money(entry.totalDebit) !== normalized.totalDebit || money(entry.totalCredit) !== normalized.totalCredit) {
      throw createHttpError(409, "Journal totals changed and are no longer balanced");
    }
    const period = await accounting.assertPeriodOpen(tx, { companyId, entryDate: entry.entryDate, userId });
    const linkedLines = await linkJournalAccounts(tx, companyId, entry.lines);
    await validateJournalTargets(tx, companyId, linkedLines);
    const claimed = await tx.journalEntry.updateMany({
      where: { id, companyId, status: "DRAFT", updatedAt: entry.updatedAt },
      data: { status: "POSTED", postedAt: new Date(), postedById: userId || null, fiscalPeriodId: period.id },
    });
    if (claimed.count !== 1) throw createHttpError(409, "Journal entry changed while posting");
    await applyPhysicalJournalLines(tx, { companyId, userId, entry, lines: linkedLines });
    await tx.auditLog.create({
      data: {
        companyId,
        userId: userId || null,
        module: "finance",
        action: "JOURNAL_ENTRY_POSTED",
        method: "POST",
        path: `/finance/journal-entries/${id}/post`,
        entityType: "JournalEntry",
        entityId: id,
        description: `Journal ${entry.entryNo} posted`,
        metadata: { totalDebit: money(entry.totalDebit), totalCredit: money(entry.totalCredit) },
      },
    });
    return { journalEntry: await tx.journalEntry.findUnique({ where: { id }, include: { lines: true } }), duplicate: false };
  });

const voidJournalEntry = async ({ companyId, userId, id, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  return runSerializable(async (tx) => {
    const existingReversal = await tx.journalEntry.findFirst({ where: { companyId, requestId }, include: { lines: true } });
    if (existingReversal) return { journalEntry: existingReversal, duplicate: true };
    const entry = await tx.journalEntry.findFirst({ where: { id, companyId }, include: { lines: true } });
    if (!entry) throw createHttpError(404, "Journal entry not found");
    if (entry.status === "VOID") {
      const reversal = await tx.journalEntry.findFirst({ where: { reversalOfId: entry.id, companyId }, include: { lines: true } });
      return { journalEntry: reversal || entry, duplicate: true };
    }
    if (entry.status !== "POSTED") throw createHttpError(409, "Only posted journal entries can be voided");
    const reversalDate = new Date();
    const period = await accounting.assertPeriodOpen(tx, { companyId, entryDate: reversalDate, userId });
    const linkedOriginalLines = await linkJournalAccounts(tx, companyId, entry.lines);
    const reversedLines = linkedOriginalLines.map((line) => ({
      accountId: line.accountId,
      accountType: line.accountType,
      accountCode: line.accountCode,
      accountName: line.accountName,
      bankAccountId: line.bankAccountId,
      cashSessionId: line.cashSessionId,
      debit: money(line.credit),
      credit: money(line.debit),
      memo: `Reversal of ${entry.entryNo}`,
    }));
    await validateJournalTargets(tx, companyId, reversedLines);
    const reversal = await tx.journalEntry.create({
      data: {
        companyId,
        entryNo: `${entry.entryNo}-REV-${Date.now()}`,
        requestId,
        requestHash: makeRequestHash({ id, requestId }),
        entryDate: reversalDate,
        description: String(payload.reason || `Reversal of ${entry.entryNo}`).trim(),
        status: "POSTED",
        sourceType: "JOURNAL_REVERSAL",
        sourceId: entry.id,
        sourceKey: `JOURNAL_REVERSAL:${entry.id}:${requestId}`,
        fiscalPeriodId: period.id,
        totalDebit: entry.totalCredit,
        totalCredit: entry.totalDebit,
        postedAt: new Date(),
        postedById: userId || null,
        reversalOfId: entry.id,
        createdById: userId || null,
        lines: { create: reversedLines.map((line) => ({ companyId, ...line })) },
      },
      include: { lines: true },
    });
    await applyPhysicalJournalLines(tx, { companyId, userId, entry: reversal, lines: reversal.lines });
    const claimed = await tx.journalEntry.updateMany({
      where: { id: entry.id, companyId, status: "POSTED" },
      data: { status: "VOID", voidedAt: new Date(), voidedById: userId || null },
    });
    if (claimed.count !== 1) throw createHttpError(409, "Journal entry changed while voiding");
    await tx.auditLog.create({
      data: {
        companyId,
        userId: userId || null,
        module: "finance",
        action: "JOURNAL_ENTRY_VOIDED",
        method: "POST",
        path: `/finance/journal-entries/${id}/void`,
        entityType: "JournalEntry",
        entityId: entry.id,
        description: `Journal ${entry.entryNo} voided with reversal ${reversal.entryNo}`,
        metadata: { reversalId: reversal.id, requestId },
      },
    });
    return { journalEntry: reversal, duplicate: false };
  });
};

const listJournalEntries = async ({ companyId, search = "", status, startDate, endDate, page = 1, limit = 20 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 20, 100);
  const dateWhere = {};
  if (startDate) dateWhere.gte = normalizeDate(startDate);
  if (endDate) {
    const end = normalizeDate(endDate);
    end.setHours(23, 59, 59, 999);
    dateWhere.lte = end;
  }
  const where = {
    companyId,
    ...(status && status !== "all" && { status: String(status).toUpperCase() }),
    ...(Object.keys(dateWhere).length && { entryDate: dateWhere }),
    ...(search && { OR: [{ entryNo: { contains: search, mode: "insensitive" } }, { description: { contains: search, mode: "insensitive" } }] }),
  };
  const [items, total, aggregate] = await Promise.all([
    prisma.journalEntry.findMany({
      where,
      include: { lines: true, createdBy: { select: { id: true, fullName: true } } },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.journalEntry.count({ where }),
    prisma.journalEntry.aggregate({ where, _sum: { totalDebit: true, totalCredit: true } }),
  ]);
  return {
    journalEntries: items,
    items,
    summary: { totalEntries: total, totalDebit: money(aggregate._sum.totalDebit), totalCredit: money(aggregate._sum.totalCredit) },
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) },
  };
};

const createAtomicMoneyTransfer = async ({ companyId, userId, payload }) => {
  const requestId = normalizeRequestId(payload.requestId);
  const amount = money(payload.amount);
  const status = String(payload.status || "COMPLETED").trim().toUpperCase();
  if (!['PENDING', 'COMPLETED'].includes(status)) throw createHttpError(400, "Transfer status must be PENDING or COMPLETED");
  if (amount <= 0) throw createHttpError(400, "Transfer amount must be greater than zero");
  if (!payload.fromAccountId || !payload.toAccountId || payload.fromAccountId === payload.toAccountId) {
    throw createHttpError(400, "Different source and destination bank accounts are required");
  }
  const normalizedPayload = {
    transferNo: String(payload.transferNo || `MT-${requestId.replace(/[^A-Za-z0-9]/g, "").slice(-16)}`).trim(),
    fromAccountId: payload.fromAccountId,
    toAccountId: payload.toAccountId,
    amount,
    transferDate: payload.transferDate ? normalizeDate(payload.transferDate).toISOString() : null,
    status,
    note: String(payload.note || "").trim() || null,
  };
  const requestHash = makeRequestHash(normalizedPayload);
  try {
    return await runSerializable(async (tx) => {
      const duplicate = await tx.moneyTransfer.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different transfer");
        return { moneyTransfer: duplicate, duplicate: true };
      }
      const accounts = await tx.bankAccount.findMany({ where: { companyId, id: { in: [payload.fromAccountId, payload.toAccountId] }, status: true } });
      if (accounts.length !== 2) throw createHttpError(404, "One or more active bank accounts were not found");
      await accounting.assertPeriodEditable({ companyId, entryDate: payload.transferDate || new Date(), db: tx });
      const transfer = await tx.moneyTransfer.create({
        data: {
          id: crypto.randomUUID(),
          companyId,
          transferNo: normalizedPayload.transferNo,
          requestId,
          requestHash,
          fromAccountId: payload.fromAccountId,
          toAccountId: payload.toAccountId,
          amount,
          transferDate: normalizeDate(payload.transferDate),
          status,
          note: normalizedPayload.note,
          createdById: userId || null,
          completedAt: status === "COMPLETED" ? new Date() : null,
        },
      });
      if (status === "COMPLETED") {
        const debited = await tx.bankAccount.updateMany({
          where: { id: payload.fromAccountId, companyId, status: true, currentBalance: { gte: amount } },
          data: { currentBalance: { decrement: amount } },
        });
        if (debited.count !== 1) throw createHttpError(409, "Source bank balance is insufficient or changed concurrently");
        const credited = await tx.bankAccount.updateMany({
          where: { id: payload.toAccountId, companyId, status: true },
          data: { currentBalance: { increment: amount } },
        });
        if (credited.count !== 1) throw createHttpError(409, "Destination bank account changed concurrently");
        const [fromAccount, toAccount] = await Promise.all([
          tx.bankAccount.findUnique({ where: { id: payload.fromAccountId } }),
          tx.bankAccount.findUnique({ where: { id: payload.toAccountId } }),
        ]);
        await tx.bankTransaction.createMany({
          data: [
            {
              companyId,
              bankAccountId: payload.fromAccountId,
              requestId: `${requestId}:OUT`,
              type: "TRANSFER_OUT",
              amount,
              impact: -amount,
              balanceAfter: fromAccount.currentBalance,
              sourceType: "MONEY_TRANSFER",
              sourceId: transfer.id,
              note: normalizedPayload.note,
              transactionAt: normalizeDate(payload.transferDate),
              createdById: userId || null,
            },
            {
              companyId,
              bankAccountId: payload.toAccountId,
              requestId: `${requestId}:IN`,
              type: "TRANSFER_IN",
              amount,
              impact: amount,
              balanceAfter: toAccount.currentBalance,
              sourceType: "MONEY_TRANSFER",
              sourceId: transfer.id,
              note: normalizedPayload.note,
              transactionAt: normalizeDate(payload.transferDate),
              createdById: userId || null,
            },
          ],
        });
      }
      await tx.auditLog.create({
        data: {
          companyId,
          userId: userId || null,
          module: "finance",
          action: status === "COMPLETED" ? "BANK_TRANSFER_COMPLETED" : "BANK_TRANSFER_CREATED",
          method: "POST",
          path: "/finance/money-transfer",
          entityType: "MoneyTransfer",
          entityId: transfer.id,
          description: `${normalizedPayload.transferNo} ${status.toLowerCase()}`,
          metadata: { requestId, amount, fromAccountId: payload.fromAccountId, toAccountId: payload.toAccountId },
        },
      });
      return { moneyTransfer: transfer, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.moneyTransfer.findFirst({ where: { companyId, requestId } });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) throw createHttpError(409, "This requestId was already used for a different transfer");
        return { moneyTransfer: duplicate, duplicate: true };
      }
      throw createHttpError(409, "Transfer number already exists");
    }
    throw error;
  }
};


const listBankTransactions = async ({ companyId, bankAccountId, type, startDate, endDate, page = 1, limit = 50 }) => {
  const safePage = positiveInteger(page, 1, 1_000_000);
  const safeLimit = positiveInteger(limit, 50, 200);
  const dateWhere = {};
  if (startDate) dateWhere.gte = normalizeDate(startDate);
  if (endDate) {
    const end = normalizeDate(endDate);
    end.setHours(23, 59, 59, 999);
    dateWhere.lte = end;
  }
  const where = {
    companyId,
    ...(bankAccountId && { bankAccountId }),
    ...(type && type !== "all" && { type: String(type).toUpperCase() }),
    ...(Object.keys(dateWhere).length && { transactionAt: dateWhere }),
  };
  const [items, total, aggregate] = await Promise.all([
    prisma.bankTransaction.findMany({
      where,
      include: { bankAccount: { select: { id: true, accountName: true, bankName: true, accountNo: true } } },
      orderBy: [{ transactionAt: "desc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.bankTransaction.count({ where }),
    prisma.bankTransaction.aggregate({ where, _sum: { impact: true, amount: true } }),
  ]);
  return {
    bankTransactions: items,
    items,
    summary: { totalTransactions: total, totalMovement: money(aggregate._sum.amount), netImpact: money(aggregate._sum.impact) },
    pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) },
  };
};

// Choices are not list permissions. Return only fields needed by an authorized action.
const getFinanceOperationsOptions = async ({ companyId, can = () => false }) => {
  if (typeof companyId !== "string" || !companyId.trim()) throw createHttpError(403, "Company context is required");
  const allowed = (...keys) => keys.some(key => can(`finance.${key}`));
  const legacy = can("finance.view");
  const payments = allowed("journal-entries.create", "fixed-assets.create", "fixed-assets.dispose", "payroll-accounting.pay");
  const [cashRegisters, openSessions, bankAccounts, stores, chartAccounts, fiscalPeriods, taxCodes] = await Promise.all([
    allowed("cash-sessions.open") || legacy ? prisma.cashRegister.findMany({ where: { companyId, status: true }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true, openingFloat: true, status: true, sessions: { where: { companyId, status: "OPEN" }, select: { id: true } } } }) : [],
    allowed("cash-sessions.view", "cash-sessions.movement", "cash-sessions.close") || payments || legacy ? prisma.cashRegisterSession.findMany({ where: { companyId, status: "OPEN" }, orderBy: { openedAt: "desc" }, select: { id: true, openedAt: true, cashRegister: { select: { name: true } } } }) : [],
    payments || legacy ? prisma.bankAccount.findMany({ where: { companyId, status: true }, orderBy: { accountName: "asc" }, select: { id: true, accountName: true, bankName: true } }) : [],
    allowed("cash-registers.create", "cash-registers.update") || legacy ? prisma.store.findMany({ where: { companyId, status: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    allowed("journal-entries.create", "budgets.create", "budgets.update", "tax-codes.create", "tax-codes.update", "tax-adjustments.create", "account-statement.view") || legacy ? prisma.chartOfAccount.findMany({ where: { companyId, active: true }, orderBy: { code: "asc" }, take: 250, select: { id: true, code: true, name: true, accountType: true, category: true, active: true } }) : [],
    allowed("tax-accounting.sync") ? prisma.fiscalPeriod.findMany({ where: { companyId, status: "OPEN" }, orderBy: { startDate: "desc" }, select: { id: true, name: true, status: true } }) : [],
    allowed("tax-adjustments.create") ? prisma.taxCode.findMany({ where: { companyId, active: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true, active: true } }) : [],
  ]);
  return { cashRegisters, openSessions, bankAccounts, stores, chartAccounts, fiscalPeriods, taxCodes };
};

module.exports = {
  money,
  makeRequestHash,
  normalizeRequestId,
  normalizeJournalLines,
  paymentCashImpact,
  listCashRegisters,
  createCashRegister,
  updateCashRegister,
  openCashSession,
  addCashMovement,
  listCashSessions,
  getSessionPreview,
  closeCashSession,
  listDailyClosings,
  createJournalEntry,
  postJournalEntry,
  voidJournalEntry,
  listJournalEntries,
  createAtomicMoneyTransfer,
  listBankTransactions,
  getFinanceOperationsOptions,
};
