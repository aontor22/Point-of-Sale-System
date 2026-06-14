const prisma = require("../../config/prisma");

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const money = (value) => Number(value || 0);

const formatDate = (date) => {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const titleCase = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const getDateRange = (req, field = "createdAt") => {
  const { startDate, endDate } = req.query;
  const range = {};

  if (startDate) {
    range.gte = new Date(startDate);
  }

  if (endDate) {
    const inclusiveEnd = new Date(endDate);
    inclusiveEnd.setHours(23, 59, 59, 999);
    range.lte = inclusiveEnd;
  }

  return Object.keys(range).length ? { [field]: range } : {};
};

const paginateArray = (rows, req) => {
  const page = Math.max(Number(req.query.page || 1), 1);
  const limit = Math.max(Number(req.query.limit || 10), 1);
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;

  return {
    rows: rows.slice(start, start + limit),
    pagination: {
      total,
      page,
      limit,
      totalPages,
    },
  };
};

const containsSearch = (fields, search) => {
  if (!search) return true;
  const query = String(search).toLowerCase();

  return fields.some((field) => String(field || "").toLowerCase().includes(query));
};

const sendReport = (res, title, allRows, summary, req) => {
  const { rows, pagination } = paginateArray(allRows, req);

  return res.status(200).json({
    success: true,
    message: `${title} fetched successfully`,
    data: {
      title,
      summary,
      rows,
      pagination,
    },
  });
};

const getSalesReport = async (req, res, next) => {
  try {
    const { search, status, paymentMethod } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status }),
      ...getDateRange(req),
    };

    const sales = await prisma.sale.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
        store: true,
        warehouse: true,
        items: true,
        payments: true,
      },
    });

    const filtered = sales.filter((sale) => {
      const methodMatch =
        !paymentMethod ||
        paymentMethod === "all" ||
        sale.payments.some((payment) => payment.paymentMethod === paymentMethod);

      const searchMatch = containsSearch(
        [sale.invoiceNo, sale.transactionNo, sale.customer?.name, sale.store?.name],
        search
      );

      return methodMatch && searchMatch;
    });

    const rows = filtered.map((sale) => ({
      id: sale.id,
      date: formatDate(sale.createdAt),
      invoiceNo: sale.invoiceNo,
      transactionNo: sale.transactionNo,
      customer: sale.customer?.name || "Walk-in Customer",
      store: sale.store?.name || "-",
      warehouse: sale.warehouse?.name || "-",
      totalItems: sale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      status: titleCase(sale.status),
      paymentMethod: sale.payments[0]?.paymentMethod || "-",
      grandTotal: money(sale.grandTotal),
      paidAmount: money(sale.paidAmount),
      dueAmount: money(sale.dueAmount),
    }));

    return sendReport(
      res,
      "Sales Report",
      rows,
      {
        totalOrders: rows.length,
        totalSales: rows.reduce((sum, row) => sum + row.grandTotal, 0),
        paidAmount: rows.reduce((sum, row) => sum + row.paidAmount, 0),
        dueAmount: rows.reduce((sum, row) => sum + row.dueAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getPurchaseReport = async (req, res, next) => {
  try {
    const { search, status, paymentMethod } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
      ...getDateRange(req),
    };

    const purchases = await prisma.purchase.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        supplier: true,
        store: true,
        warehouse: true,
        items: true,
      },
    });

    const rows = purchases
      .filter((purchase) =>
        containsSearch(
          [purchase.referenceNo, purchase.supplier?.name, purchase.store?.name],
          search
        )
      )
      .map((purchase) => ({
        id: purchase.id,
        date: formatDate(purchase.createdAt),
        referenceNo: purchase.referenceNo,
        supplier: purchase.supplier?.name || "-",
        store: purchase.store?.name || "-",
        warehouse: purchase.warehouse?.name || "-",
        totalItems: purchase.totalItems || purchase.items.length,
        status: titleCase(purchase.status),
        paymentMethod: purchase.paymentMethod || "-",
        totalAmount: money(purchase.totalAmount),
        paidAmount: money(purchase.paidAmount),
        dueAmount: money(purchase.dueAmount),
      }));

    return sendReport(
      res,
      "Purchase Report",
      rows,
      {
        totalPurchases: rows.length,
        totalAmount: rows.reduce((sum, row) => sum + row.totalAmount, 0),
        paidAmount: rows.reduce((sum, row) => sum + row.paidAmount, 0),
        dueAmount: rows.reduce((sum, row) => sum + row.dueAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getInventoryReport = async (req, res, next) => {
  try {
    const { search, categoryId, warehouseId, storeId } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(warehouseId && warehouseId !== "all" && { warehouseId }),
      ...(storeId && storeId !== "all" && { storeId }),
    };

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        brand: true,
        unit: true,
        warehouse: true,
        store: true,
      },
    });

    const rows = products
      .filter((product) =>
        containsSearch([product.name, product.sku, product.itemCode, product.category?.name], search)
      )
      .map((product) => {
        const qty = Number(product.quantity || 0);
        const cost = money(product.costPrice);

        return {
          id: product.id,
          sku: product.sku,
          productName: product.name,
          category: product.category?.name || "-",
          brand: product.brand?.name || "-",
          store: product.store?.name || "-",
          warehouse: product.warehouse?.name || "-",
          unit: product.unit?.shortName || product.unit?.name || "-",
          quantity: qty,
          alertQty: Number(product.quantityAlert || 0),
          costPrice: cost,
          salePrice: money(product.price),
          stockValue: qty * cost,
          status: product.status ? "Active" : "Inactive",
        };
      });

    return sendReport(
      res,
      "Inventory Report",
      rows,
      {
        totalProducts: rows.length,
        totalStock: rows.reduce((sum, row) => sum + row.quantity, 0),
        lowStock: rows.filter((row) => row.quantity <= row.alertQty).length,
        stockValue: rows.reduce((sum, row) => sum + row.stockValue, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getInvoiceReport = async (req, res, next) => {
  try {
    const { search, status } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status }),
      ...getDateRange(req),
    };

    const sales = await prisma.sale.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
        payments: true,
      },
    });

    const rows = sales
      .filter((sale) =>
        containsSearch([sale.invoiceNo, sale.transactionNo, sale.customer?.name], search)
      )
      .map((sale) => ({
        id: sale.id,
        invoiceDate: formatDate(sale.createdAt),
        invoiceNo: sale.invoiceNo,
        transactionNo: sale.transactionNo,
        customer: sale.customer?.name || "Walk-in Customer",
        status: titleCase(sale.status),
        paymentStatus: titleCase(sale.payments[0]?.status || (money(sale.dueAmount) > 0 ? "PARTIAL" : "PAID")),
        subtotal: money(sale.subtotal),
        tax: money(sale.tax),
        discount: money(sale.discount),
        grandTotal: money(sale.grandTotal),
        dueAmount: money(sale.dueAmount),
      }));

    return sendReport(
      res,
      "Invoice Report",
      rows,
      {
        totalInvoices: rows.length,
        invoiceAmount: rows.reduce((sum, row) => sum + row.grandTotal, 0),
        collected: rows.reduce((sum, row) => sum + row.grandTotal - row.dueAmount, 0),
        dueAmount: rows.reduce((sum, row) => sum + row.dueAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getSupplierReport = async (req, res, next) => {
  try {
    const { search } = req.query;
    const companyId = req.user.companyId;

    const [suppliers, purchaseGroups] = await Promise.all([
      prisma.supplier.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.purchase.groupBy({
        by: ["supplierId"],
        where: { companyId },
        _count: { _all: true },
        _sum: { totalAmount: true, dueAmount: true },
      }),
    ]);

    const groupMap = new Map(purchaseGroups.map((item) => [item.supplierId, item]));

    const rows = suppliers
      .filter((supplier) => containsSearch([supplier.code, supplier.name, supplier.email, supplier.phone], search))
      .map((supplier) => {
        const group = groupMap.get(supplier.id);
        return {
          id: supplier.id,
          code: supplier.code,
          supplier: supplier.name,
          email: supplier.email || "-",
          phone: supplier.phone || "-",
          country: supplier.country || "-",
          totalPurchases: group?._count?._all || 0,
          totalAmount: money(group?._sum?.totalAmount),
          dueAmount: money(group?._sum?.dueAmount),
          status: supplier.status ? "Active" : "Inactive",
        };
      });

    return sendReport(
      res,
      "Supplier Report",
      rows,
      {
        totalSuppliers: rows.length,
        totalPurchases: rows.reduce((sum, row) => sum + row.totalPurchases, 0),
        totalAmount: rows.reduce((sum, row) => sum + row.totalAmount, 0),
        dueAmount: rows.reduce((sum, row) => sum + row.dueAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getCustomerReport = async (req, res, next) => {
  try {
    const { search } = req.query;
    const companyId = req.user.companyId;

    const [customers, saleGroups] = await Promise.all([
      prisma.customer.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sale.groupBy({
        by: ["customerId"],
        where: { companyId },
        _count: { _all: true },
        _sum: { grandTotal: true, dueAmount: true },
      }),
    ]);

    const groupMap = new Map(saleGroups.map((item) => [item.customerId, item]));

    const rows = customers
      .filter((customer) => containsSearch([customer.code, customer.name, customer.email, customer.phone], search))
      .map((customer) => {
        const group = groupMap.get(customer.id);
        return {
          id: customer.id,
          code: customer.code,
          customer: customer.name,
          email: customer.email || "-",
          phone: customer.phone || "-",
          country: customer.country || "-",
          totalOrders: group?._count?._all || 0,
          totalAmount: money(group?._sum?.grandTotal),
          dueAmount: money(group?._sum?.dueAmount),
          status: customer.status ? "Active" : "Inactive",
        };
      });

    return sendReport(
      res,
      "Customer Report",
      rows,
      {
        totalCustomers: rows.length,
        totalOrders: rows.reduce((sum, row) => sum + row.totalOrders, 0),
        totalAmount: rows.reduce((sum, row) => sum + row.totalAmount, 0),
        dueAmount: rows.reduce((sum, row) => sum + row.dueAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getProductReport = async (req, res, next) => {
  try {
    const { search, categoryId } = req.query;
    const companyId = req.user.companyId;

    const [products, saleGroups] = await Promise.all([
      prisma.product.findMany({
        where: {
          companyId,
          ...(categoryId && categoryId !== "all" && { categoryId }),
        },
        orderBy: { createdAt: "desc" },
        include: {
          category: true,
          brand: true,
          unit: true,
        },
      }),
      prisma.saleItem.groupBy({
        by: ["productId"],
        where: {
          sale: { companyId },
        },
        _sum: { quantity: true, subtotal: true },
      }),
    ]);

    const groupMap = new Map(saleGroups.map((item) => [item.productId, item]));

    const rows = products
      .filter((product) => containsSearch([product.sku, product.name, product.category?.name, product.brand?.name], search))
      .map((product) => {
        const group = groupMap.get(product.id);
        return {
          id: product.id,
          sku: product.sku,
          productName: product.name,
          category: product.category?.name || "-",
          brand: product.brand?.name || "-",
          unit: product.unit?.shortName || product.unit?.name || "-",
          availableQty: Number(product.quantity || 0),
          soldQty: Number(group?._sum?.quantity || 0),
          costPrice: money(product.costPrice),
          salePrice: money(product.price),
          salesAmount: money(group?._sum?.subtotal),
          status: product.status ? "Active" : "Inactive",
        };
      });

    return sendReport(
      res,
      "Product Report",
      rows,
      {
        totalProducts: rows.length,
        totalStock: rows.reduce((sum, row) => sum + row.availableQty, 0),
        soldQty: rows.reduce((sum, row) => sum + row.soldQty, 0),
        salesAmount: rows.reduce((sum, row) => sum + row.salesAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getExpenseReport = async (req, res, next) => {
  try {
    const { search, status, paymentMethod } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
      ...getDateRange(req, "expenseDate"),
    };

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { expenseDate: "desc" },
      include: { category: true },
    });

    const rows = expenses
      .filter((expense) => containsSearch([expense.description, expense.vendor, expense.category?.name], search))
      .map((expense) => ({
        id: expense.id,
        date: formatDate(expense.expenseDate),
        category: expense.category?.name || "-",
        vendor: expense.vendor || "-",
        description: expense.description || "-",
        paymentMethod: expense.paymentMethod || "-",
        amount: money(expense.amount),
        status: titleCase(expense.status),
      }));

    return sendReport(
      res,
      "Expense Report",
      rows,
      {
        totalExpenses: rows.length,
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        paidAmount: rows.filter((row) => row.status === "Paid").reduce((sum, row) => sum + row.amount, 0),
        pendingAmount: rows.filter((row) => row.status !== "Paid").reduce((sum, row) => sum + row.amount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getIncomeReport = async (req, res, next) => {
  try {
    const { search, status, paymentMethod } = req.query;
    const where = {
      companyId: req.user.companyId,
      ...(status && status !== "all" && { status }),
      ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
      ...getDateRange(req, "incomeDate"),
    };

    const incomes = await prisma.income.findMany({
      where,
      orderBy: { incomeDate: "desc" },
      include: { category: true },
    });

    const rows = incomes
      .filter((income) => containsSearch([income.source, income.invoiceNo, income.category?.name], search))
      .map((income) => ({
        id: income.id,
        date: formatDate(income.incomeDate),
        source: income.source,
        category: income.category?.name || "-",
        invoiceNo: income.invoiceNo || "-",
        paymentMethod: income.paymentMethod || "-",
        amount: money(income.amount),
        status: titleCase(income.status),
      }));

    return sendReport(
      res,
      "Income Report",
      rows,
      {
        totalIncomes: rows.length,
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        receivedAmount: rows.filter((row) => row.status === "Received").reduce((sum, row) => sum + row.amount, 0),
        pendingAmount: rows.filter((row) => row.status !== "Received").reduce((sum, row) => sum + row.amount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getTaxReport = async (req, res, next) => {
  try {
    const { search } = req.query;
    const sales = await prisma.sale.findMany({
      where: {
        companyId: req.user.companyId,
        ...getDateRange(req),
      },
      orderBy: { createdAt: "desc" },
      include: { customer: true },
    });

    const rows = sales
      .filter((sale) => money(sale.tax) > 0)
      .filter((sale) => containsSearch([sale.invoiceNo, sale.transactionNo, sale.customer?.name], search))
      .map((sale) => ({
        id: sale.id,
        date: formatDate(sale.createdAt),
        invoiceNo: sale.invoiceNo,
        customer: sale.customer?.name || "Walk-in Customer",
        taxableAmount: money(sale.subtotal),
        taxAmount: money(sale.tax),
        grandTotal: money(sale.grandTotal),
        status: titleCase(sale.status),
      }));

    return sendReport(
      res,
      "Tax Report",
      rows,
      {
        totalInvoices: rows.length,
        taxableAmount: rows.reduce((sum, row) => sum + row.taxableAmount, 0),
        totalTax: rows.reduce((sum, row) => sum + row.taxAmount, 0),
        grandTotal: rows.reduce((sum, row) => sum + row.grandTotal, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getProfitLossReport = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const currentYear = Number(req.query.year || new Date().getFullYear());
    const start = new Date(currentYear, 0, 1);
    const end = new Date(currentYear, 11, 31, 23, 59, 59, 999);

    const [sales, purchases, expenses, incomes] = await Promise.all([
      prisma.sale.findMany({
        where: { companyId, createdAt: { gte: start, lte: end } },
        select: { createdAt: true, grandTotal: true },
      }),
      prisma.purchase.findMany({
        where: { companyId, createdAt: { gte: start, lte: end } },
        select: { createdAt: true, totalAmount: true },
      }),
      prisma.expense.findMany({
        where: { companyId, expenseDate: { gte: start, lte: end } },
        select: { expenseDate: true, amount: true },
      }),
      prisma.income.findMany({
        where: { companyId, incomeDate: { gte: start, lte: end } },
        select: { incomeDate: true, amount: true },
      }),
    ]);

    const monthRows = MONTHS.map((month, index) => ({
      id: `${currentYear}-${index + 1}`,
      month,
      sales: 0,
      income: 0,
      purchases: 0,
      expenses: 0,
      grossProfit: 0,
      netProfit: 0,
    }));

    sales.forEach((sale) => {
      monthRows[new Date(sale.createdAt).getMonth()].sales += money(sale.grandTotal);
    });

    purchases.forEach((purchase) => {
      monthRows[new Date(purchase.createdAt).getMonth()].purchases += money(purchase.totalAmount);
    });

    expenses.forEach((expense) => {
      monthRows[new Date(expense.expenseDate).getMonth()].expenses += money(expense.amount);
    });

    incomes.forEach((income) => {
      monthRows[new Date(income.incomeDate).getMonth()].income += money(income.amount);
    });

    const rows = monthRows.map((row) => {
      const grossProfit = row.sales + row.income - row.purchases;
      const netProfit = grossProfit - row.expenses;

      return { ...row, grossProfit, netProfit };
    });

    const filteredRows = rows.filter((row) =>
      containsSearch([row.month], req.query.search)
    );

    return sendReport(
      res,
      "Profit & Loss",
      filteredRows,
      {
        totalRevenue: filteredRows.reduce((sum, row) => sum + row.sales + row.income, 0),
        totalCost: filteredRows.reduce((sum, row) => sum + row.purchases, 0),
        totalExpense: filteredRows.reduce((sum, row) => sum + row.expenses, 0),
        netProfit: filteredRows.reduce((sum, row) => sum + row.netProfit, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getAnnualReport = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const currentYear = Number(req.query.year || new Date().getFullYear());
    const start = new Date(currentYear, 0, 1);
    const end = new Date(currentYear, 11, 31, 23, 59, 59, 999);

    const [sales, purchases, expenses, incomes] = await Promise.all([
      prisma.sale.findMany({
        where: { companyId, createdAt: { gte: start, lte: end } },
        select: { createdAt: true, grandTotal: true },
      }),
      prisma.purchase.findMany({
        where: { companyId, createdAt: { gte: start, lte: end } },
        select: { createdAt: true, totalAmount: true },
      }),
      prisma.expense.findMany({
        where: { companyId, expenseDate: { gte: start, lte: end } },
        select: { expenseDate: true, amount: true },
      }),
      prisma.income.findMany({
        where: { companyId, incomeDate: { gte: start, lte: end } },
        select: { incomeDate: true, amount: true },
      }),
    ]);

    const rows = MONTHS.map((month, index) => ({
      id: `${currentYear}-${index + 1}`,
      month,
      orders: 0,
      sales: 0,
      purchases: 0,
      expenses: 0,
      income: 0,
      netAmount: 0,
    }));

    sales.forEach((sale) => {
      const row = rows[new Date(sale.createdAt).getMonth()];
      row.orders += 1;
      row.sales += money(sale.grandTotal);
    });

    purchases.forEach((purchase) => {
      rows[new Date(purchase.createdAt).getMonth()].purchases += money(purchase.totalAmount);
    });

    expenses.forEach((expense) => {
      rows[new Date(expense.expenseDate).getMonth()].expenses += money(expense.amount);
    });

    incomes.forEach((income) => {
      rows[new Date(income.incomeDate).getMonth()].income += money(income.amount);
    });

    rows.forEach((row) => {
      row.netAmount = row.sales + row.income - row.purchases - row.expenses;
    });

    const filteredRows = rows.filter((row) =>
      containsSearch([row.month], req.query.search)
    );

    return sendReport(
      res,
      "Annual Report",
      filteredRows,
      {
        totalOrders: filteredRows.reduce((sum, row) => sum + row.orders, 0),
        totalSales: filteredRows.reduce((sum, row) => sum + row.sales, 0),
        totalPurchases: filteredRows.reduce((sum, row) => sum + row.purchases, 0),
        netAmount: filteredRows.reduce((sum, row) => sum + row.netAmount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSalesReport,
  getPurchaseReport,
  getInventoryReport,
  getInvoiceReport,
  getSupplierReport,
  getCustomerReport,
  getProductReport,
  getExpenseReport,
  getIncomeReport,
  getTaxReport,
  getProfitLossReport,
  getAnnualReport,
};
