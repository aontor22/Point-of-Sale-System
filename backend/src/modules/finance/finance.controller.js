const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const accounting = require("./accounting.service");
const planning = require("./planning.service");
const { createAtomicMoneyTransfer } = require("./financeOperations.service");
const {
  clampNumber,
  getSettingsValues,
  toBoolean,
} = require("../../utils/settingsPolicy");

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

const positiveInteger = (value, fallback, maximum = 100) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), 1), maximum);
};

const getPagination = (page, limit, total) => ({
  total,
  page: Number(page),
  limit: Number(limit),
  totalPages: Math.max(1, Math.ceil(total / Number(limit))),
});

const paginateReport = (report, query, searchableFields) => {
  const safePage = positiveInteger(query.page, 1, 1_000_000);
  const safeLimit = positiveInteger(query.limit, 10, 100);
  const needle = String(query.search || "").trim().toLowerCase();
  const sourceItems = Array.isArray(report?.items) ? report.items : [];
  const filteredItems = needle
    ? sourceItems.filter((item) => searchableFields.some((field) =>
      String(item?.[field] ?? "").toLowerCase().includes(needle)
    ))
    : sourceItems;
  const start = (safePage - 1) * safeLimit;

  return {
    ...report,
    items: filteredItems.slice(start, start + safeLimit),
    pagination: getPagination(safePage, safeLimit, filteredItems.length),
  };
};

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

// Finance operational tables are managed by Prisma migrations.
const ensureFinanceTables = async () => {};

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

// Minimal company-scoped choices for the two transaction pages. Do not expose bank balances.
const transactionOptions = (model, key) => async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const categories = await prisma[model].findMany({ where: { companyId: req.user.companyId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
    return res.status(200).json({ success: true, data: { [key]: categories, paymentMethods: Array.from(PAYMENT_METHODS) } });
  } catch (error) {
    next(error);
  }
};
const getExpenseOptions = transactionOptions("expenseCategory", "expenseCategories");
const getIncomeOptions = transactionOptions("incomeCategory", "incomeCategories");

const validTransactionCategory = async (model, companyId, categoryId) => {
  if (categoryId === undefined || categoryId === null || categoryId === "") return true;
  if (typeof categoryId !== "string") return false;
  return Boolean(await prisma[model].findFirst({ where: { id: categoryId, companyId }, select: { id: true } }));
};

// Existing invalid historical references are not rewritten; never expose a foreign category.
const normalizeTransactionRow = row => normalizeRow(row.category && row.category.companyId !== row.companyId
  ? { ...row, categoryId: null, category: null }
  : row);

const getExpenses = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const { search = "", categoryId, status, paymentMethod, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = positiveInteger(page, 1, 1_000_000);
    const safeLimit = positiveInteger(limit, 10, 100);
    const skip = (safePage - 1) * safeLimit;
    const companyId = req.user.companyId;

    const where = {
      companyId,
      ...(categoryId && categoryId !== "all" && { categoryId, category: { is: { companyId } } }),
      ...(status && status !== "all" && { status: normalizeExpenseStatus(status) }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod: normalizePaymentMethod(paymentMethod) }),
      ...getDateWhere(startDate, endDate, "expenseDate"),
      ...(search && {
        OR: [
          { description: { contains: search, mode: "insensitive" } },
          { vendor: { contains: search, mode: "insensitive" } },
          { category: { is: { companyId, name: { contains: search, mode: "insensitive" } } } },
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
        expenses: expenses.map(normalizeTransactionRow),
        items: expenses.map(normalizeTransactionRow),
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
    const expenseDate = req.body.expenseDate || req.body.date || new Date();
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Expense amount must be greater than zero",
      });
    }

    const expenseSettings = await getSettingsValues({
      companyId,
      section: "financial",
      page: "expense",
      defaults: {
        expenseApproval: true,
        defaultExpenseCategory: "Office",
        expenseLimit: 10000,
        allowRecurringExpense: true,
      },
    });
    const approvalRequired = toBoolean(expenseSettings.expenseApproval, true);
    const approvalLimit = clampNumber(expenseSettings.expenseLimit, 10000, 0, 1_000_000_000);
    const requestedStatus = req.body.status
      ? normalizeExpenseStatus(req.body.status)
      : "APPROVED";
    const status =
      approvalRequired && amount > approvalLimit
        ? "PENDING"
        : requestedStatus === "PENDING"
          ? "APPROVED"
          : requestedStatus;

    if (
      (req.body.recurring === true || req.body.recurrence) &&
      !toBoolean(expenseSettings.allowRecurringExpense, true)
    ) {
      return res.status(403).json({
        success: false,
        message: "Recurring expenses are disabled in settings",
      });
    }

    await accounting.assertPeriodEditable({ companyId, entryDate: expenseDate });
    const budgetControl = await planning.assertBudgetAvailable({ companyId, accountSystemKey: "OPERATING_EXPENSE", entryDate: expenseDate, amount });
    if (!(await validTransactionCategory("expenseCategory", req.user.companyId, req.body.categoryId))) {
      return res.status(400).json({ success: false, message: "Invalid expense category" });
    }
    const categoryId =
      req.body.categoryId ||
      (await getOrCreateExpenseCategory(
        companyId,
        req.body.category || expenseSettings.defaultExpenseCategory || "Office"
      ));

    const expense = await prisma.expense.create({
      data: {
        companyId,
        categoryId,
        amount,
        description: req.body.description || null,
        paymentMethod: normalizePaymentMethod(req.body.paymentMethod),
        vendor: req.body.vendor || null,
        status,
        expenseDate: toDate(req.body.expenseDate || req.body.date),
        createdById: req.user.id,
      },
      include: { category: true },
    });

    return res.status(201).json({ success: true, message: "Expense created successfully", data: { expense: normalizeTransactionRow(expense), budgetWarning: budgetControl.warning ? budgetControl : null } });
  } catch (error) {
    next(error);
  }
};

const updateExpense = async (req, res, next) => {
  try {
    const existing = await prisma.expense.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Expense not found" });
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.expenseDate });
    await accounting.assertSourceMutable({ companyId: req.user.companyId, sourceType: "EXPENSE", sourceId: existing.id });
    if (req.body.expenseDate || req.body.date) await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: req.body.expenseDate || req.body.date });
    if (req.body.amount !== undefined) {
      const amount = Number(req.body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ success: false, message: "Expense amount must be greater than zero" });
      }
    }

    if (!(await validTransactionCategory("expenseCategory", req.user.companyId, req.body.categoryId))) {
      return res.status(400).json({ success: false, message: "Invalid expense category" });
    }
    const categoryId = req.body.categoryId || (await getOrCreateExpenseCategory(req.user.companyId, req.body.category));
    const data = {
      ...(categoryId && { categoryId }),
      ...(req.body.amount !== undefined && { amount: Number(req.body.amount) }),
      ...(req.body.description !== undefined && { description: req.body.description || null }),
      ...(req.body.paymentMethod !== undefined && { paymentMethod: normalizePaymentMethod(req.body.paymentMethod) }),
      ...(req.body.vendor !== undefined && { vendor: req.body.vendor || null }),
      ...(req.body.status !== undefined && { status: normalizeExpenseStatus(req.body.status) }),
      ...((req.body.expenseDate || req.body.date) && { expenseDate: toDate(req.body.expenseDate || req.body.date) }),
    };

    const expense = await prisma.expense.update({ where: { id: req.params.id }, data, include: { category: true } });
    return res.status(200).json({ success: true, message: "Expense updated successfully", data: { expense: normalizeTransactionRow(expense) } });
  } catch (error) {
    next(error);
  }
};

const deleteExpense = async (req, res, next) => {
  try {
    const existing = await prisma.expense.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Expense not found" });
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.expenseDate });
    await accounting.assertSourceMutable({ companyId: req.user.companyId, sourceType: "EXPENSE", sourceId: existing.id });
    await prisma.expense.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Expense deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getIncomes = async (req, res, next) => {
  try {
    const { search = "", categoryId, status, paymentMethod, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = positiveInteger(page, 1, 1_000_000);
    const safeLimit = positiveInteger(limit, 10, 100);
    const skip = (safePage - 1) * safeLimit;
    const companyId = req.user.companyId;

    const where = {
      companyId,
      ...(categoryId && categoryId !== "all" && { categoryId, category: { is: { companyId } } }),
      ...(status && status !== "all" && { status: normalizeIncomeStatus(status) }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod: normalizePaymentMethod(paymentMethod) }),
      ...getDateWhere(startDate, endDate, "incomeDate"),
      ...(search && {
        OR: [
          { source: { contains: search, mode: "insensitive" } },
          { invoiceNo: { contains: search, mode: "insensitive" } },
          { category: { is: { companyId, name: { contains: search, mode: "insensitive" } } } },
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
        incomes: incomes.map(normalizeTransactionRow),
        items: incomes.map(normalizeTransactionRow),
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
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: "Income amount must be greater than zero" });
    }
    await accounting.assertPeriodEditable({ companyId, entryDate: req.body.incomeDate || req.body.date || new Date() });
    if (!(await validTransactionCategory("incomeCategory", req.user.companyId, req.body.categoryId))) {
      return res.status(400).json({ success: false, message: "Invalid income category" });
    }
    const categoryId = req.body.categoryId || (await getOrCreateIncomeCategory(companyId, req.body.category));

    const income = await prisma.income.create({
      data: {
        companyId,
        source: req.body.source || "Income",
        amount,
        categoryId,
        paymentMethod: normalizePaymentMethod(req.body.paymentMethod),
        invoiceNo: req.body.invoiceNo || null,
        status: normalizeIncomeStatus(req.body.status),
        incomeDate: toDate(req.body.incomeDate || req.body.date),
        createdById: req.user.id,
      },
      include: { category: true },
    });

    return res.status(201).json({ success: true, message: "Income created successfully", data: { income: normalizeTransactionRow(income) } });
  } catch (error) {
    next(error);
  }
};

const updateIncome = async (req, res, next) => {
  try {
    const existing = await prisma.income.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Income not found" });
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.incomeDate });
    await accounting.assertSourceMutable({ companyId: req.user.companyId, sourceType: "INCOME", sourceId: existing.id });
    if (req.body.incomeDate || req.body.date) await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: req.body.incomeDate || req.body.date });
    if (req.body.amount !== undefined) {
      const amount = Number(req.body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ success: false, message: "Income amount must be greater than zero" });
      }
    }

    if (!(await validTransactionCategory("incomeCategory", req.user.companyId, req.body.categoryId))) {
      return res.status(400).json({ success: false, message: "Invalid income category" });
    }
    const categoryId = req.body.categoryId || (await getOrCreateIncomeCategory(req.user.companyId, req.body.category));
    const data = {
      ...(req.body.source !== undefined && { source: req.body.source || "Income" }),
      ...(req.body.amount !== undefined && { amount: Number(req.body.amount) }),
      ...(categoryId && { categoryId }),
      ...(req.body.paymentMethod !== undefined && { paymentMethod: normalizePaymentMethod(req.body.paymentMethod) }),
      ...(req.body.invoiceNo !== undefined && { invoiceNo: req.body.invoiceNo || null }),
      ...(req.body.status !== undefined && { status: normalizeIncomeStatus(req.body.status) }),
      ...((req.body.incomeDate || req.body.date) && { incomeDate: toDate(req.body.incomeDate || req.body.date) }),
    };

    const income = await prisma.income.update({ where: { id: req.params.id }, data, include: { category: true } });
    return res.status(200).json({ success: true, message: "Income updated successfully", data: { income: normalizeTransactionRow(income) } });
  } catch (error) {
    next(error);
  }
};

const deleteIncome = async (req, res, next) => {
  try {
    const existing = await prisma.income.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Income not found" });
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.incomeDate });
    await accounting.assertSourceMutable({ companyId: req.user.companyId, sourceType: "INCOME", sourceId: existing.id });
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
    const safePage = positiveInteger(page, 1, 1_000_000);
    const safeLimit = positiveInteger(limit, 10, 100);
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
    const [summaryRows, rows] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS total,
                COALESCE(SUM("currentBalance"), 0)::numeric AS "totalBalance",
                COUNT(*) FILTER (WHERE "status" = TRUE)::int AS "activeAccounts"
         FROM "BankAccount" WHERE ${whereSql}`,
        ...values
      ),
      prisma.$queryRawUnsafe(
        `SELECT * FROM "BankAccount" WHERE ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        ...values,
        safeLimit,
        offset
      ),
    ]);

    const items = rows.map(normalizeRow);
    const totals = summaryRows?.[0] || {};
    const total = Number(totals.total || 0);

    return res.status(200).json({
      success: true,
      message: "Bank accounts fetched successfully",
      data: {
        bankAccounts: items,
        items,
        summary: {
          totalAccounts: total,
          totalBalance: toNumber(totals.totalBalance),
          activeAccounts: Number(totals.activeAccounts || 0),
        },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createBankAccount = async (req, res, next) => {
  try {
    const openingBalance = Number(req.body.openingBalance || 0);
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      return res.status(400).json({ success: false, message: "Opening balance must be a valid non-negative amount" });
    }
    const accountName = String(req.body.accountName || "").trim();
    const bankName = String(req.body.bankName || "").trim();
    const accountNo = String(req.body.accountNo || "").trim();
    if (!accountName || !bankName || !accountNo) {
      return res.status(400).json({ success: false, message: "Account name, bank name and account number are required" });
    }
    const bankAccount = await prisma.$transaction(async (tx) => {
      const account = await tx.bankAccount.create({
        data: {
          id: randomUUID(),
          companyId: req.user.companyId,
          accountName,
          bankName,
          accountNo,
          branch: req.body.branch || null,
          accountType: String(req.body.accountType || "CURRENT").toUpperCase(),
          openingBalance,
          currentBalance: openingBalance,
          status: req.body.status === undefined ? true : req.body.status === true || req.body.status === "true" || req.body.status === "ACTIVE",
          createdById: req.user.id,
        },
      });
      if (openingBalance > 0) {
        await tx.bankTransaction.create({
          data: {
            companyId: req.user.companyId,
            bankAccountId: account.id,
            requestId: `OPENING:${account.id}`,
            type: "OPENING",
            amount: openingBalance,
            impact: openingBalance,
            balanceAfter: openingBalance,
            sourceType: "BANK_ACCOUNT",
            sourceId: account.id,
            note: "Opening bank balance",
            createdById: req.user.id,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          companyId: req.user.companyId,
          userId: req.user.id,
          module: "finance",
          action: "BANK_ACCOUNT_CREATED",
          method: "POST",
          path: "/finance/bank-accounts",
          entityType: "BankAccount",
          entityId: account.id,
          description: `${account.accountName} created`,
          metadata: { openingBalance },
        },
      });
      return account;
    });
    return res.status(201).json({ success: true, message: "Bank account created successfully", data: { bankAccount: normalizeRow(bankAccount) } });
  } catch (error) {
    if (error?.code === "P2002") return res.status(409).json({ success: false, message: "Bank account number already exists" });
    next(error);
  }
};

const updateBankAccount = async (req, res, next) => {
  try {
    const existing = await prisma.bankAccount.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Bank account not found" });
    const transactionCount = await prisma.bankTransaction.count({ where: { companyId: req.user.companyId, bankAccountId: existing.id } });
    if (req.body.openingBalance !== undefined && !Number.isFinite(Number(req.body.openingBalance))) {
      return res.status(400).json({ success: false, message: "Opening balance must be a valid non-negative amount" });
    }
    if (req.body.currentBalance !== undefined && !Number.isFinite(Number(req.body.currentBalance))) {
      return res.status(400).json({ success: false, message: "Current balance must be a valid amount" });
    }
    const openingChanged = req.body.openingBalance !== undefined && toNumber(req.body.openingBalance) !== toNumber(existing.openingBalance);
    const currentChanged = req.body.currentBalance !== undefined && toNumber(req.body.currentBalance) !== toNumber(existing.currentBalance);
    if ((openingChanged || currentChanged) && transactionCount > 0) {
      return res.status(409).json({ success: false, message: "Balances cannot be edited after bank transactions exist; use a journal adjustment" });
    }
    if (currentChanged && !openingChanged) {
      return res.status(409).json({ success: false, message: "Current balance is server-calculated; use a journal adjustment" });
    }
    const data = {
      ...(req.body.accountName !== undefined && { accountName: String(req.body.accountName || "").trim() }),
      ...(req.body.bankName !== undefined && { bankName: String(req.body.bankName || "").trim() }),
      ...(req.body.accountNo !== undefined && { accountNo: String(req.body.accountNo || "").trim() }),
      ...(req.body.branch !== undefined && { branch: req.body.branch || null }),
      ...(req.body.accountType !== undefined && { accountType: String(req.body.accountType || "CURRENT").toUpperCase() }),
      ...(req.body.status !== undefined && { status: req.body.status === true || req.body.status === "true" || req.body.status === "ACTIVE" }),
    };
    if ([data.accountName ?? existing.accountName, data.bankName ?? existing.bankName, data.accountNo ?? existing.accountNo].some((value) => !String(value || "").trim())) {
      return res.status(400).json({ success: false, message: "Account name, bank name and account number are required" });
    }
    if (openingChanged) {
      const openingBalance = toNumber(req.body.openingBalance);
      if (openingBalance < 0) return res.status(400).json({ success: false, message: "Opening balance cannot be negative" });
      data.openingBalance = openingBalance;
      data.currentBalance = openingBalance;
    }
    const bankAccount = await prisma.bankAccount.update({ where: { id: existing.id }, data });
    return res.status(200).json({ success: true, message: "Bank account updated successfully", data: { bankAccount: normalizeRow(bankAccount) } });
  } catch (error) {
    if (error?.code === "P2002") return res.status(409).json({ success: false, message: "Bank account number already exists" });
    next(error);
  }
};

const deleteBankAccount = async (req, res, next) => {
  try {
    const existing = await prisma.bankAccount.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Bank account not found" });
    const [transactionCount, transferCount, journalLineCount] = await Promise.all([
      prisma.bankTransaction.count({ where: { companyId: req.user.companyId, bankAccountId: existing.id } }),
      prisma.moneyTransfer.count({ where: { companyId: req.user.companyId, OR: [{ fromAccountId: existing.id }, { toAccountId: existing.id }] } }),
      prisma.journalLine.count({ where: { companyId: req.user.companyId, bankAccountId: existing.id } }),
    ]);
    if (transactionCount || transferCount || journalLineCount || toNumber(existing.currentBalance) !== 0) {
      return res.status(409).json({ success: false, message: "Deactivate this bank account instead of deleting financial history" });
    }
    await prisma.bankAccount.delete({ where: { id: existing.id } });
    return res.status(200).json({ success: true, message: "Bank account deleted successfully" });
  } catch (error) {
    next(error);
  }
};

// Transfer form choices only: no account number, balance or unrelated finance options.
const getBankChoiceOptions = async (req, res, next) => {
  try {
    const bankAccounts = await prisma.bankAccount.findMany({
      where: { companyId: req.user.companyId },
      select: { id: true, accountName: true, bankName: true },
      orderBy: { accountName: "asc" },
    });
    return res.status(200).json({ success: true, data: { bankAccounts } });
  } catch (error) {
    next(error);
  }
};

const getMoneyTransfers = async (req, res, next) => {
  try {
    await ensureFinanceTables();
    const { search = "", status, startDate, endDate, page = 1, limit = 10 } = req.query;
    const safePage = positiveInteger(page, 1, 1_000_000);
    const safeLimit = positiveInteger(limit, 10, 100);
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
    const [summaryRows, rows] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS total, COALESCE(SUM(mt."amount"), 0)::numeric AS "totalAmount"
         FROM "MoneyTransfer" mt
         LEFT JOIN "BankAccount" fa ON fa."id"=mt."fromAccountId" AND fa."companyId"=mt."companyId"
         LEFT JOIN "BankAccount" ta ON ta."id"=mt."toAccountId" AND ta."companyId"=mt."companyId"
         WHERE ${whereSql}`,
        ...values
      ),
      prisma.$queryRawUnsafe(
        `SELECT mt.*, COALESCE(fa."accountName", mt."fromAccount") AS "fromAccountName", COALESCE(ta."accountName", mt."toAccount") AS "toAccountName"
         FROM "MoneyTransfer" mt
         LEFT JOIN "BankAccount" fa ON fa."id"=mt."fromAccountId" AND fa."companyId"=mt."companyId"
         LEFT JOIN "BankAccount" ta ON ta."id"=mt."toAccountId" AND ta."companyId"=mt."companyId"
         WHERE ${whereSql} ORDER BY mt."transferDate" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        ...values,
        safeLimit,
        offset
      ),
    ]);

    const items = rows.map(normalizeRow);
    const totals = summaryRows?.[0] || {};
    const total = Number(totals.total || 0);
    return res.status(200).json({
      success: true,
      message: "Money transfers fetched successfully",
      data: {
        moneyTransfers: items,
        items,
        summary: { totalTransfers: total, totalAmount: toNumber(totals.totalAmount) },
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createMoneyTransfer = async (req, res, next) => {
  try {
    const result = await createAtomicMoneyTransfer({
      companyId: req.user.companyId,
      userId: req.user.id,
      payload: req.body,
    });
    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.duplicate ? "Money transfer already processed" : "Money transfer created successfully",
      data: { moneyTransfer: normalizeRow(result.moneyTransfer), duplicate: result.duplicate },
    });
  } catch (error) {
    next(error);
  }
};

const updateMoneyTransfer = async (req, res, next) => {
  try {
    const existing = await prisma.moneyTransfer.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Money transfer not found" });
    if (existing.status === "COMPLETED") {
      return res.status(409).json({ success: false, message: "Completed transfers are immutable; post a reversing transfer instead" });
    }
    if (String(req.body.status || existing.status).toUpperCase() === "COMPLETED") {
      return res.status(409).json({ success: false, message: "Create a new completed transfer with an idempotency requestId" });
    }
    if (req.body.status !== undefined && String(req.body.status).toUpperCase() !== "PENDING") {
      return res.status(400).json({ success: false, message: "A draft transfer status must remain PENDING" });
    }

    const nextFromAccountId = req.body.fromAccountId !== undefined ? req.body.fromAccountId : existing.fromAccountId;
    const nextToAccountId = req.body.toAccountId !== undefined ? req.body.toAccountId : existing.toAccountId;
    const nextAmount = req.body.amount !== undefined ? toNumber(req.body.amount) : toNumber(existing.amount);
    const nextTransferNo = req.body.transferNo !== undefined
      ? String(req.body.transferNo || "").trim()
      : existing.transferNo;

    if (!nextTransferNo) {
      return res.status(400).json({ success: false, message: "Transfer number is required" });
    }
    if (!nextFromAccountId || !nextToAccountId || nextFromAccountId === nextToAccountId) {
      return res.status(400).json({ success: false, message: "Select two different company bank accounts" });
    }
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      return res.status(400).json({ success: false, message: "Transfer amount must be greater than zero" });
    }

    const [accountCount, duplicateTransferNo] = await Promise.all([
      prisma.bankAccount.count({
        where: {
          companyId: req.user.companyId,
          id: { in: [nextFromAccountId, nextToAccountId] },
        },
      }),
      prisma.moneyTransfer.findFirst({
        where: {
          companyId: req.user.companyId,
          transferNo: nextTransferNo,
          id: { not: existing.id },
        },
        select: { id: true },
      }),
    ]);

    if (accountCount !== 2) {
      return res.status(400).json({ success: false, message: "One or more bank accounts are invalid for this company" });
    }
    if (duplicateTransferNo) {
      return res.status(409).json({ success: false, message: "Transfer number already exists" });
    }

    const moneyTransfer = await prisma.moneyTransfer.update({
      where: { id: existing.id },
      data: {
        transferNo: nextTransferNo,
        fromAccountId: nextFromAccountId,
        toAccountId: nextToAccountId,
        amount: nextAmount,
        ...(req.body.transferDate !== undefined && { transferDate: toDate(req.body.transferDate) }),
        ...(req.body.status !== undefined && { status: "PENDING" }),
        ...(req.body.note !== undefined && { note: req.body.note || null }),
      },
    });
    return res.status(200).json({ success: true, message: "Pending transfer updated successfully", data: { moneyTransfer: normalizeRow(moneyTransfer) } });
  } catch (error) {
    next(error);
  }
};

const deleteMoneyTransfer = async (req, res, next) => {
  try {
    const existing = await prisma.moneyTransfer.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Money transfer not found" });
    if (existing.status === "COMPLETED") {
      return res.status(409).json({ success: false, message: "Completed transfers cannot be deleted; create a reversing transfer" });
    }
    await prisma.moneyTransfer.delete({ where: { id: existing.id } });
    return res.status(200).json({ success: true, message: "Pending money transfer deleted successfully" });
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
    const statements = await accounting.getFinancialStatements({
      companyId: req.user.companyId,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      autoSync: false,
    });
    const data = paginateReport(statements.balanceSheet, req.query, ["section", "account", "accountName", "accountCode"]);
    return res.status(200).json({ success: true, message: "Balance sheet fetched successfully", data });
  } catch (error) { next(error); }
};

const getTrialBalance = async (req, res, next) => {
  try {
    const statements = await accounting.getFinancialStatements({
      companyId: req.user.companyId,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      autoSync: false,
    });
    const data = paginateReport(statements.trialBalance, req.query, ["accountCode", "accountName", "category"]);
    return res.status(200).json({ success: true, message: "Trial balance fetched successfully", data });
  } catch (error) { next(error); }
};

const getCashFlow = async (req, res, next) => {
  try {
    const statements = await accounting.getFinancialStatements({
      companyId: req.user.companyId,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      autoSync: false,
    });
    const data = paginateReport(statements.cashFlow, req.query, ["type", "activity"]);
    return res.status(200).json({ success: true, message: "Cash flow fetched successfully", data });
  } catch (error) { next(error); }
};

const getAccountStatement = async (req, res, next) => {
  try {
    const ledger = await accounting.getGeneralLedger({ ...req.query, companyId: req.user.companyId });
    const items = ledger.items.map((item) => ({ ...item, type: item.sourceType || "Journal", description: `${item.entryNo} - ${item.description}` }));
    return res.status(200).json({ success: true, message: "Account statement fetched successfully", data: { ...ledger, items } });
  } catch (error) { next(error); }
};

module.exports = {
  getFinanceOptions,
  getBankChoiceOptions,
  getExpenseOptions,
  getIncomeOptions,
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
