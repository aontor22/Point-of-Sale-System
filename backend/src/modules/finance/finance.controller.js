const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

const toNumber = (value) => Number(value || 0);
const toDate = (value) => (value ? new Date(value) : new Date());
const toDateOrNull = (value) => (value ? new Date(value) : null);
const now = () => new Date();

const PAYMENT_METHODS = new Set([
  "CASH",
  "CARD",
  "SCAN",
  "POINTS",
  "DEPOSIT",
  "CHEQUE",
  "BANK",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "PAYPAL",
  "STRIPE",
  "MULTIPLE",
]);

const normalizePaymentMethod = (value) => {
  const normalized = String(value || "CASH")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  return PAYMENT_METHODS.has(normalized) ? normalized : "CASH";
};

const normalizeExpenseStatus = (value) => {
  const normalized = String(value || "PENDING").trim().toUpperCase();
  if (normalized === "PAID") return "PAID";
  if (normalized === "APPROVED") return "APPROVED";
  return "PENDING";
};

const normalizeIncomeStatus = (value) => {
  const normalized = String(value || "PENDING").trim().toUpperCase();
  if (normalized === "RECEIVED") return "RECEIVED";
  if (normalized === "PROCESSING") return "PROCESSING";
  return "PENDING";
};

const normalizeRow = (row) => {
  if (!row) return row;

  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value && typeof value === "object" && typeof value.toNumber === "function") {
        return [key, value.toNumber()];
      }

      if (
        [
          "amount",
          "balance",
          "openingBalance",
          "currentBalance",
          "transferAmount",
          "debit",
          "credit",
          "totalDebit",
          "totalCredit",
          "assets",
          "liabilities",
          "equity",
          "netCashFlow",
        ].includes(key)
      ) {
        return [key, toNumber(value)];
      }

      return [key, value];
    })
  );
};

const getPagination = (page, limit, total) => ({
  total,
  page: Number(page),
  limit: Number(limit),
  totalPages: Math.max(1, Math.ceil(total / Number(limit))),
});

const getDateWhere = (startDate, endDate, fieldName = "createdAt") => {
  const where = {};
  if (startDate) where.gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    where.lte = end;
  }
  return Object.keys(where).length ? { [fieldName]: where } : {};
};

const formatDate = (value) => {
  if (!value) return null;
  return new Date(value).toISOString().slice(0, 10);
};

const getOrCreateExpenseCategory = async (companyId, categoryName) => {
  if (!categoryName) return null;

  const existing = await prisma.expenseCategory.findFirst({
    where: {
      companyId,
      name: { equals: categoryName, mode: "insensitive" },
    },
  });

  if (existing) return existing.id;

  const created = await prisma.expenseCategory.create({
    data: { companyId, name: categoryName, status: true },
  });

  return created.id;
};

const getOrCreateIncomeCategory = async (companyId, categoryName) => {
  if (!categoryName) return null;

  const existing = await prisma.incomeCategory.findFirst({
    where: {
      companyId,
      name: { equals: categoryName, mode: "insensitive" },
    },
  });

  if (existing) return existing.id;

  const created = await prisma.incomeCategory.create({
    data: { companyId, name: categoryName, status: true },
  });

  return created.id;
};

let financeTablesReady = false;

const ensureFinanceTables = async () => {
  if (financeTablesReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "BankAccount" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "accountName" TEXT NOT NULL,
      "bankName" TEXT NOT NULL,
      "accountNo" TEXT NOT NULL,
      "branch" TEXT NULL,
      "accountType" TEXT NOT NULL DEFAULT 'CURRENT',
      "openingBalance" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "currentBalance" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "accountNo")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MoneyTransfer" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "transferNo" TEXT NOT NULL,
      "fromAccountId" TEXT NULL,
      "toAccountId" TEXT NULL,
      "fromAccount" TEXT NULL,
      "toAccount" TEXT NULL,
      "amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "transferDate" TIMESTAMP NOT NULL DEFAULT NOW(),
      "status" TEXT NOT NULL DEFAULT 'COMPLETED',
      "note" TEXT NULL,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "transferNo")
    );
  `);

  financeTablesReady = true;
};

const getFinanceOptions = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const companyId = req.user.companyId;

    const [expenseCategories, incomeCategories, bankAccounts] = await Promise.all([
      prisma.expenseCategory.findMany({ where: { companyId }, orderBy: { name: "asc" } }),
      prisma.incomeCategory.findMany({ where: { companyId }, orderBy: { name: "asc" } }),
      prisma.$queryRawUnsafe(
        `SELECT * FROM "BankAccount" WHERE "companyId" = $1 ORDER BY "accountName" ASC`,
        companyId
      ),
    ]);

    return res.status(200).json({
      success: true,
      message: "Finance options fetched successfully",
      data: {
        expenseCategories,
        incomeCategories,
        bankAccounts: bankAccounts.map(normalizeRow),
        paymentMethods: Array.from(PAYMENT_METHODS),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getExpenses = async (req, res, next) => {
  try {
    const { search = "", categoryId, status, paymentMethod, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const skip = (safePage - 1) * safeLimit;
    const companyId = req.user.companyId;

    const where = {
      companyId,
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(status && status !== "all" && { status: normalizeExpenseStatus(status) }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod: normalizePaymentMethod(paymentMethod) }),
      ...getDateWhere(startDate, endDate, "expenseDate"),
      ...(search && {
        OR: [
          { description: { contains: search, mode: "insensitive" } },
          { vendor: { contains: search, mode: "insensitive" } },
          { category: { is: { name: { contains: search, mode: "insensitive" } } } },
        ],
      }),
    };

    const [expenses, total, aggregate, paidAggregate, pendingAggregate] = await Promise.all([
      prisma.expense.findMany({ where, skip, take: safeLimit, orderBy: { expenseDate: "desc" }, include: { category: true } }),
      prisma.expense.count({ where }),
      prisma.expense.aggregate({ where, _sum: { amount: true }, _count: { id: true } }),
      prisma.expense.aggregate({ where: { ...where, status: "PAID" }, _sum: { amount: true }, _count: { id: true } }),
      prisma.expense.aggregate({ where: { ...where, status: "PENDING" }, _sum: { amount: true }, _count: { id: true } }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Expenses fetched successfully",
      data: {
        expenses: expenses.map(normalizeRow),
        items: expenses.map(normalizeRow),
        summary: {
          totalAmount: toNumber(aggregate._sum.amount),
          totalTransactions: aggregate._count.id || 0,
          paidAmount: toNumber(paidAggregate._sum.amount),
          paidTransactions: paidAggregate._count.id || 0,
          pendingAmount: toNumber(pendingAggregate._sum.amount),
          pendingTransactions: pendingAggregate._count.id || 0,
        },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createExpense = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const categoryId = req.body.categoryId || (await getOrCreateExpenseCategory(companyId, req.body.category));

    const expense = await prisma.expense.create({
      data: {
        companyId,
        categoryId,
        amount: toNumber(req.body.amount),
        description: req.body.description || null,
        paymentMethod: normalizePaymentMethod(req.body.paymentMethod),
        vendor: req.body.vendor || null,
        status: normalizeExpenseStatus(req.body.status),
        expenseDate: toDate(req.body.expenseDate || req.body.date),
        createdById: req.user.id,
      },
      include: { category: true },
    });

    return res.status(201).json({ success: true, message: "Expense created successfully", data: { expense: normalizeRow(expense) } });
  } catch (error) {
    next(error);
  }
};

const updateExpense = async (req, res, next) => {
  try {
    const existing = await prisma.expense.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Expense not found" });

    const categoryId = req.body.categoryId || (await getOrCreateExpenseCategory(req.user.companyId, req.body.category));
    const data = {
      ...(categoryId && { categoryId }),
      ...(req.body.amount !== undefined && { amount: toNumber(req.body.amount) }),
      ...(req.body.description !== undefined && { description: req.body.description || null }),
      ...(req.body.paymentMethod !== undefined && { paymentMethod: normalizePaymentMethod(req.body.paymentMethod) }),
      ...(req.body.vendor !== undefined && { vendor: req.body.vendor || null }),
      ...(req.body.status !== undefined && { status: normalizeExpenseStatus(req.body.status) }),
      ...((req.body.expenseDate || req.body.date) && { expenseDate: toDate(req.body.expenseDate || req.body.date) }),
    };

    const expense = await prisma.expense.update({ where: { id: req.params.id }, data, include: { category: true } });
    return res.status(200).json({ success: true, message: "Expense updated successfully", data: { expense: normalizeRow(expense) } });
  } catch (error) {
    next(error);
  }
};

const deleteExpense = async (req, res, next) => {
  try {
    const existing = await prisma.expense.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Expense not found" });
    await prisma.expense.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Expense deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getIncomes = async (req, res, next) => {
  try {
    const { search = "", categoryId, status, paymentMethod, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const skip = (safePage - 1) * safeLimit;
    const companyId = req.user.companyId;

    const where = {
      companyId,
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(status && status !== "all" && { status: normalizeIncomeStatus(status) }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod: normalizePaymentMethod(paymentMethod) }),
      ...getDateWhere(startDate, endDate, "incomeDate"),
      ...(search && {
        OR: [
          { source: { contains: search, mode: "insensitive" } },
          { invoiceNo: { contains: search, mode: "insensitive" } },
          { category: { is: { name: { contains: search, mode: "insensitive" } } } },
        ],
      }),
    };

    const [incomes, total, aggregate, receivedAggregate, pendingAggregate] = await Promise.all([
      prisma.income.findMany({ where, skip, take: safeLimit, orderBy: { incomeDate: "desc" }, include: { category: true } }),
      prisma.income.count({ where }),
      prisma.income.aggregate({ where, _sum: { amount: true }, _count: { id: true } }),
      prisma.income.aggregate({ where: { ...where, status: "RECEIVED" }, _sum: { amount: true }, _count: { id: true } }),
      prisma.income.aggregate({ where: { ...where, status: "PENDING" }, _sum: { amount: true }, _count: { id: true } }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Incomes fetched successfully",
      data: {
        incomes: incomes.map(normalizeRow),
        items: incomes.map(normalizeRow),
        summary: {
          totalAmount: toNumber(aggregate._sum.amount),
          totalTransactions: aggregate._count.id || 0,
          receivedAmount: toNumber(receivedAggregate._sum.amount),
          receivedTransactions: receivedAggregate._count.id || 0,
          pendingAmount: toNumber(pendingAggregate._sum.amount),
          pendingTransactions: pendingAggregate._count.id || 0,
        },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createIncome = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const categoryId = req.body.categoryId || (await getOrCreateIncomeCategory(companyId, req.body.category));

    const income = await prisma.income.create({
      data: {
        companyId,
        source: req.body.source || "Income",
        amount: toNumber(req.body.amount),
        categoryId,
        paymentMethod: normalizePaymentMethod(req.body.paymentMethod),
        invoiceNo: req.body.invoiceNo || null,
        status: normalizeIncomeStatus(req.body.status),
        incomeDate: toDate(req.body.incomeDate || req.body.date),
        createdById: req.user.id,
      },
      include: { category: true },
    });

    return res.status(201).json({ success: true, message: "Income created successfully", data: { income: normalizeRow(income) } });
  } catch (error) {
    next(error);
  }
};

const updateIncome = async (req, res, next) => {
  try {
    const existing = await prisma.income.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Income not found" });

    const categoryId = req.body.categoryId || (await getOrCreateIncomeCategory(req.user.companyId, req.body.category));
    const data = {
      ...(req.body.source !== undefined && { source: req.body.source || "Income" }),
      ...(req.body.amount !== undefined && { amount: toNumber(req.body.amount) }),
      ...(categoryId && { categoryId }),
      ...(req.body.paymentMethod !== undefined && { paymentMethod: normalizePaymentMethod(req.body.paymentMethod) }),
      ...(req.body.invoiceNo !== undefined && { invoiceNo: req.body.invoiceNo || null }),
      ...(req.body.status !== undefined && { status: normalizeIncomeStatus(req.body.status) }),
      ...((req.body.incomeDate || req.body.date) && { incomeDate: toDate(req.body.incomeDate || req.body.date) }),
    };

    const income = await prisma.income.update({ where: { id: req.params.id }, data, include: { category: true } });
    return res.status(200).json({ success: true, message: "Income updated successfully", data: { income: normalizeRow(income) } });
  } catch (error) {
    next(error);
  }
};

const deleteIncome = async (req, res, next) => {
  try {
    const existing = await prisma.income.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Income not found" });
    await prisma.income.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Income deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getBankAccounts = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const { search = "", status, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const offset = (safePage - 1) * safeLimit;
    const values = [req.user.companyId];
    const conditions = [`"companyId" = $1`];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`("accountName" ILIKE $${values.length} OR "bankName" ILIKE $${values.length} OR "accountNo" ILIKE $${values.length})`);
    }

    if (status !== undefined && status !== "all" && status !== "") {
      values.push(status === true || status === "true" || status === "ACTIVE" || status === "Active");
      conditions.push(`"status" = $${values.length}`);
    }

    const whereSql = conditions.join(" AND ");
    const countRows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "BankAccount" WHERE ${whereSql}`, ...values);
    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "BankAccount" WHERE ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      ...values,
      safeLimit,
      offset
    );

    const items = rows.map(normalizeRow);
    const totalBalance = items.reduce((sum, item) => sum + toNumber(item.currentBalance), 0);

    return res.status(200).json({
      success: true,
      message: "Bank accounts fetched successfully",
      data: {
        bankAccounts: items,
        items,
        summary: { totalAccounts: Number(countRows?.[0]?.total || 0), totalBalance, activeAccounts: items.filter((i) => i.status).length },
        pagination: getPagination(safePage, safeLimit, Number(countRows?.[0]?.total || 0)),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createBankAccount = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const payload = {
      id: randomUUID(),
      companyId: req.user.companyId,
      accountName: req.body.accountName || "Bank Account",
      bankName: req.body.bankName || "Bank",
      accountNo: req.body.accountNo || `ACC-${Date.now()}`,
      branch: req.body.branch || null,
      accountType: req.body.accountType || "CURRENT",
      openingBalance: toNumber(req.body.openingBalance),
      currentBalance: req.body.currentBalance !== undefined ? toNumber(req.body.currentBalance) : toNumber(req.body.openingBalance),
      status: req.body.status === undefined ? true : req.body.status === true || req.body.status === "true" || req.body.status === "ACTIVE" || req.body.status === "Active",
      createdById: req.user.id,
    };

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "BankAccount" ("id","companyId","accountName","bankName","accountNo","branch","accountType","openingBalance","currentBalance","status","createdById","createdAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW()) RETURNING *`,
      payload.id,
      payload.companyId,
      payload.accountName,
      payload.bankName,
      payload.accountNo,
      payload.branch,
      payload.accountType,
      payload.openingBalance,
      payload.currentBalance,
      payload.status,
      payload.createdById
    );

    return res.status(201).json({ success: true, message: "Bank account created successfully", data: { bankAccount: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateBankAccount = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const status = req.body.status === undefined ? true : req.body.status === true || req.body.status === "true" || req.body.status === "ACTIVE" || req.body.status === "Active";
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "BankAccount" SET "accountName"=$1,"bankName"=$2,"accountNo"=$3,"branch"=$4,"accountType"=$5,"openingBalance"=$6,"currentBalance"=$7,"status"=$8,"updatedAt"=NOW()
       WHERE "id"=$9 AND "companyId"=$10 RETURNING *`,
      req.body.accountName || "Bank Account",
      req.body.bankName || "Bank",
      req.body.accountNo || `ACC-${Date.now()}`,
      req.body.branch || null,
      req.body.accountType || "CURRENT",
      toNumber(req.body.openingBalance),
      toNumber(req.body.currentBalance),
      status,
      req.params.id,
      req.user.companyId
    );

    if (!rows[0]) return res.status(404).json({ success: false, message: "Bank account not found" });
    return res.status(200).json({ success: true, message: "Bank account updated successfully", data: { bankAccount: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const deleteBankAccount = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const rows = await prisma.$queryRawUnsafe(`DELETE FROM "BankAccount" WHERE "id"=$1 AND "companyId"=$2 RETURNING "id"`, req.params.id, req.user.companyId);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Bank account not found" });
    return res.status(200).json({ success: true, message: "Bank account deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getMoneyTransfers = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const { search = "", status, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const offset = (safePage - 1) * safeLimit;
    const values = [req.user.companyId];
    const conditions = [`mt."companyId" = $1`];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`(mt."transferNo" ILIKE $${values.length} OR COALESCE(fa."accountName", mt."fromAccount", '') ILIKE $${values.length} OR COALESCE(ta."accountName", mt."toAccount", '') ILIKE $${values.length})`);
    }
    if (status && status !== "all") {
      values.push(String(status).toUpperCase());
      conditions.push(`mt."status" = $${values.length}`);
    }
    if (startDate) {
      values.push(new Date(startDate));
      conditions.push(`mt."transferDate" >= $${values.length}`);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      values.push(end);
      conditions.push(`mt."transferDate" <= $${values.length}`);
    }

    const whereSql = conditions.join(" AND ");
    const countRows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "MoneyTransfer" mt LEFT JOIN "BankAccount" fa ON fa."id"=mt."fromAccountId" LEFT JOIN "BankAccount" ta ON ta."id"=mt."toAccountId" WHERE ${whereSql}`, ...values);
    const rows = await prisma.$queryRawUnsafe(
      `SELECT mt.*, COALESCE(fa."accountName", mt."fromAccount") AS "fromAccountName", COALESCE(ta."accountName", mt."toAccount") AS "toAccountName"
       FROM "MoneyTransfer" mt
       LEFT JOIN "BankAccount" fa ON fa."id"=mt."fromAccountId"
       LEFT JOIN "BankAccount" ta ON ta."id"=mt."toAccountId"
       WHERE ${whereSql} ORDER BY mt."transferDate" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      ...values,
      safeLimit,
      offset
    );

    const items = rows.map(normalizeRow);
    return res.status(200).json({
      success: true,
      message: "Money transfers fetched successfully",
      data: {
        moneyTransfers: items,
        items,
        summary: { totalTransfers: Number(countRows?.[0]?.total || 0), totalAmount: items.reduce((sum, item) => sum + toNumber(item.amount), 0) },
        pagination: getPagination(safePage, safeLimit, Number(countRows?.[0]?.total || 0)),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createMoneyTransfer = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const payload = {
      id: randomUUID(),
      companyId: req.user.companyId,
      transferNo: req.body.transferNo || `MT-${Date.now()}`,
      fromAccountId: req.body.fromAccountId || null,
      toAccountId: req.body.toAccountId || null,
      fromAccount: req.body.fromAccount || null,
      toAccount: req.body.toAccount || null,
      amount: toNumber(req.body.amount),
      transferDate: toDate(req.body.transferDate || req.body.date),
      status: String(req.body.status || "COMPLETED").toUpperCase(),
      note: req.body.note || null,
      createdById: req.user.id,
    };

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "MoneyTransfer" ("id","companyId","transferNo","fromAccountId","toAccountId","fromAccount","toAccount","amount","transferDate","status","note","createdById","createdAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),NOW()) RETURNING *`,
      payload.id,
      payload.companyId,
      payload.transferNo,
      payload.fromAccountId,
      payload.toAccountId,
      payload.fromAccount,
      payload.toAccount,
      payload.amount,
      payload.transferDate,
      payload.status,
      payload.note,
      payload.createdById
    );

    return res.status(201).json({ success: true, message: "Money transfer created successfully", data: { moneyTransfer: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateMoneyTransfer = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "MoneyTransfer" SET "transferNo"=$1,"fromAccountId"=$2,"toAccountId"=$3,"fromAccount"=$4,"toAccount"=$5,"amount"=$6,"transferDate"=$7,"status"=$8,"note"=$9,"updatedAt"=NOW()
       WHERE "id"=$10 AND "companyId"=$11 RETURNING *`,
      req.body.transferNo || `MT-${Date.now()}`,
      req.body.fromAccountId || null,
      req.body.toAccountId || null,
      req.body.fromAccount || null,
      req.body.toAccount || null,
      toNumber(req.body.amount),
      toDate(req.body.transferDate || req.body.date),
      String(req.body.status || "COMPLETED").toUpperCase(),
      req.body.note || null,
      req.params.id,
      req.user.companyId
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: "Money transfer not found" });
    return res.status(200).json({ success: true, message: "Money transfer updated successfully", data: { moneyTransfer: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const deleteMoneyTransfer = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const rows = await prisma.$queryRawUnsafe(`DELETE FROM "MoneyTransfer" WHERE "id"=$1 AND "companyId"=$2 RETURNING "id"`, req.params.id, req.user.companyId);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Money transfer not found" });
    return res.status(200).json({ success: true, message: "Money transfer deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getFinanceBase = async (companyId, startDate, endDate) => {
  await ensureFinanceTables();

  const [incomeAgg, expenseAgg, salesAgg, purchaseAgg, bankRows] = await Promise.all([
    prisma.income.aggregate({ where: { companyId, ...getDateWhere(startDate, endDate, "incomeDate") }, _sum: { amount: true }, _count: { id: true } }),
    prisma.expense.aggregate({ where: { companyId, ...getDateWhere(startDate, endDate, "expenseDate") }, _sum: { amount: true }, _count: { id: true } }),
    prisma.sale.aggregate({ where: { companyId, ...getDateWhere(startDate, endDate, "createdAt") }, _sum: { grandTotal: true, paidAmount: true, dueAmount: true }, _count: { id: true } }),
    prisma.purchase.aggregate({ where: { companyId, ...getDateWhere(startDate, endDate, "createdAt") }, _sum: { totalAmount: true, paidAmount: true, dueAmount: true }, _count: { id: true } }),
    prisma.$queryRawUnsafe(`SELECT COALESCE(SUM("currentBalance"),0)::numeric AS balance FROM "BankAccount" WHERE "companyId"=$1`, companyId),
  ]);

  const income = toNumber(incomeAgg._sum.amount) + toNumber(salesAgg._sum.grandTotal);
  const expense = toNumber(expenseAgg._sum.amount) + toNumber(purchaseAgg._sum.totalAmount);
  const bankBalance = toNumber(bankRows?.[0]?.balance);

  return { incomeAgg, expenseAgg, salesAgg, purchaseAgg, income, expense, bankBalance };
};

const getBalanceSheet = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const base = await getFinanceBase(req.user.companyId, startDate, endDate);
    const receivables = toNumber(base.salesAgg._sum.dueAmount);
    const payables = toNumber(base.purchaseAgg._sum.dueAmount);
    const assets = base.bankBalance + receivables;
    const liabilities = payables;
    const equity = assets - liabilities;

    const items = [
      { id: "assets-cash", section: "Assets", account: "Cash & Bank", amount: base.bankBalance },
      { id: "assets-receivable", section: "Assets", account: "Accounts Receivable", amount: receivables },
      { id: "liabilities-payable", section: "Liabilities", account: "Accounts Payable", amount: payables },
      { id: "equity-retained", section: "Equity", account: "Retained Earnings", amount: equity },
    ];

    return res.status(200).json({
      success: true,
      message: "Balance sheet fetched successfully",
      data: { items, summary: { assets, liabilities, equity, balanced: Math.round(assets) === Math.round(liabilities + equity) } },
    });
  } catch (error) {
    next(error);
  }
};

const getTrialBalance = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const base = await getFinanceBase(req.user.companyId, startDate, endDate);
    const revenue = base.income;
    const expenses = base.expense;
    const cash = base.bankBalance;
    const payables = toNumber(base.purchaseAgg._sum.dueAmount);
    const receivables = toNumber(base.salesAgg._sum.dueAmount);

    const items = [
      { id: "cash", accountCode: "1001", accountName: "Cash & Bank", debit: cash, credit: 0 },
      { id: "receivable", accountCode: "1100", accountName: "Accounts Receivable", debit: receivables, credit: 0 },
      { id: "payable", accountCode: "2001", accountName: "Accounts Payable", debit: 0, credit: payables },
      { id: "revenue", accountCode: "4001", accountName: "Revenue", debit: 0, credit: revenue },
      { id: "expense", accountCode: "5001", accountName: "Expenses & Purchases", debit: expenses, credit: 0 },
    ];

    const totalDebit = items.reduce((sum, item) => sum + toNumber(item.debit), 0);
    const totalCredit = items.reduce((sum, item) => sum + toNumber(item.credit), 0);

    return res.status(200).json({ success: true, message: "Trial balance fetched successfully", data: { items, summary: { totalDebit, totalCredit, difference: totalDebit - totalCredit } } });
  } catch (error) {
    next(error);
  }
};

const getCashFlow = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const base = await getFinanceBase(req.user.companyId, startDate, endDate);
    const operatingInflow = toNumber(base.salesAgg._sum.paidAmount) + toNumber(base.incomeAgg._sum.amount);
    const operatingOutflow = toNumber(base.purchaseAgg._sum.paidAmount) + toNumber(base.expenseAgg._sum.amount);
    const netOperating = operatingInflow - operatingOutflow;

    const items = [
      { id: "cash-sales", type: "Inflow", activity: "Sales receipts", amount: toNumber(base.salesAgg._sum.paidAmount) },
      { id: "cash-income", type: "Inflow", activity: "Other income", amount: toNumber(base.incomeAgg._sum.amount) },
      { id: "cash-purchases", type: "Outflow", activity: "Purchase payments", amount: toNumber(base.purchaseAgg._sum.paidAmount) },
      { id: "cash-expenses", type: "Outflow", activity: "Operating expenses", amount: toNumber(base.expenseAgg._sum.amount) },
    ];

    return res.status(200).json({ success: true, message: "Cash flow fetched successfully", data: { items, summary: { inflow: operatingInflow, outflow: operatingOutflow, netCashFlow: netOperating } } });
  } catch (error) {
    next(error);
  }
};

const getAccountStatement = async (req, res, next) => {
  try {
    const { search = "", startDate, endDate, page = 1, limit = 10 } = req.query;
    const companyId = req.user.companyId;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const offset = (safePage - 1) * safeLimit;

    const start = startDate ? new Date(startDate) : new Date("1970-01-01");
    const end = endDate ? new Date(endDate) : new Date("2999-12-31");
    end.setHours(23, 59, 59, 999);
    const pattern = `%${search}%`;

    const rows = await prisma.$queryRawUnsafe(
      `
      WITH ledger AS (
        SELECT "id", "incomeDate" AS "date", "source" AS "description", 'Income' AS "type", "amount" AS "credit", 0::numeric AS "debit" FROM "Income" WHERE "companyId"=$1 AND "incomeDate" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "expenseDate" AS "date", COALESCE("description", "vendor", 'Expense') AS "description", 'Expense' AS "type", 0::numeric AS "credit", "amount" AS "debit" FROM "Expense" WHERE "companyId"=$1 AND "expenseDate" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "createdAt" AS "date", COALESCE("invoiceNo", "transactionNo", 'Sale') AS "description", 'Sale' AS "type", "grandTotal" AS "credit", 0::numeric AS "debit" FROM "Sale" WHERE "companyId"=$1 AND "createdAt" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "createdAt" AS "date", COALESCE("referenceNo", 'Purchase') AS "description", 'Purchase' AS "type", 0::numeric AS "credit", "totalAmount" AS "debit" FROM "Purchase" WHERE "companyId"=$1 AND "createdAt" BETWEEN $2 AND $3
      )
      SELECT * FROM ledger WHERE "description" ILIKE $4 OR "type" ILIKE $4 ORDER BY "date" DESC LIMIT $5 OFFSET $6
      `,
      companyId,
      start,
      end,
      pattern,
      safeLimit,
      offset
    );

    const countRows = await prisma.$queryRawUnsafe(
      `
      WITH ledger AS (
        SELECT "id", "incomeDate" AS "date", "source" AS "description", 'Income' AS "type", "amount" AS "credit", 0::numeric AS "debit" FROM "Income" WHERE "companyId"=$1 AND "incomeDate" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "expenseDate" AS "date", COALESCE("description", "vendor", 'Expense') AS "description", 'Expense' AS "type", 0::numeric AS "credit", "amount" AS "debit" FROM "Expense" WHERE "companyId"=$1 AND "expenseDate" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "createdAt" AS "date", COALESCE("invoiceNo", "transactionNo", 'Sale') AS "description", 'Sale' AS "type", "grandTotal" AS "credit", 0::numeric AS "debit" FROM "Sale" WHERE "companyId"=$1 AND "createdAt" BETWEEN $2 AND $3
        UNION ALL
        SELECT "id", "createdAt" AS "date", COALESCE("referenceNo", 'Purchase') AS "description", 'Purchase' AS "type", 0::numeric AS "credit", "totalAmount" AS "debit" FROM "Purchase" WHERE "companyId"=$1 AND "createdAt" BETWEEN $2 AND $3
      )
      SELECT COUNT(*)::int AS total, COALESCE(SUM("debit"),0)::numeric AS debit, COALESCE(SUM("credit"),0)::numeric AS credit FROM ledger WHERE "description" ILIKE $4 OR "type" ILIKE $4
      `,
      companyId,
      start,
      end,
      pattern
    );

    const items = rows.map(normalizeRow);
    const totalDebit = toNumber(countRows?.[0]?.debit);
    const totalCredit = toNumber(countRows?.[0]?.credit);

    return res.status(200).json({ success: true, message: "Account statement fetched successfully", data: { items, summary: { totalDebit, totalCredit, balance: totalCredit - totalDebit }, pagination: getPagination(safePage, safeLimit, Number(countRows?.[0]?.total || 0)) } });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFinanceOptions,
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getIncomes,
  createIncome,
  updateIncome,
  deleteIncome,
  getBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  getMoneyTransfers,
  createMoneyTransfer,
  updateMoneyTransfer,
  deleteMoneyTransfer,
  getBalanceSheet,
  getTrialBalance,
  getCashFlow,
  getAccountStatement,
};
