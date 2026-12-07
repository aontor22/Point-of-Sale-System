const prisma = require("../../config/prisma");
const { MAX_EXPORT_ROWS, createReportExport, getExportDefinition } = require("./report.export");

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

const toNumber = (value) => Number(value || 0);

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

  return fields.some((field) =>
    String(field || "")
      .toLowerCase()
      .includes(query)
  );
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

const getReportOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const allowed = req.reportOptionKeys;
    if (!(allowed instanceof Set)) return res.status(403).json({ success: false, message: "Forbidden report options" });
    const lookup = (key, query) => allowed.has(key) ? query() : Promise.resolve([]);

    const [stores, products, categories, brands, units, customers, suppliers] =
      await Promise.all([
        lookup("stores", () => prisma.store.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })),
        lookup("products", () => prisma.product.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, sku: true },
        })),
        lookup("categories", () => prisma.category.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })),
        lookup("brands", () => prisma.brand.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })),
        lookup("units", () => prisma.unit.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, shortName: true },
        })),
        lookup("customers", () => prisma.customer.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, code: true },
        })),
        lookup("suppliers", () => prisma.supplier.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, code: true },
        })),
      ]);

    return res.status(200).json({
      success: true,
      message: "Report options fetched successfully",
      data: {
        stores,
        products,
        categories,
        brands,
        units,
        customers,
        suppliers,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSalesReport = async (req, res, next) => {
  try {
    const { search, storeId, productId } = req.query;
    const companyId = req.user.companyId;

    const saleItems = await prisma.saleItem.findMany({
      where: {
        sale: {
          companyId,
          ...(storeId && storeId !== "all" && { storeId }),
          ...getDateRange(req),
        },
        ...(productId && productId !== "all" && { productId }),
      },
      orderBy: { sale: { createdAt: "desc" } },
      include: {
        product: {
          include: {
            category: true,
            brand: true,
          },
        },
        sale: true,
      },
    });

    const productMap = new Map();

    saleItems.forEach((item) => {
      const product = item.product;
      const key = item.productId;
      const existing = productMap.get(key) || {
        id: key,
        sku: product?.sku || "-",
        productName: product?.name || "Unknown Product",
        productImage: product?.image || null,
        brand: product?.brand?.name || "-",
        category: product?.category?.name || "-",
        soldQty: 0,
        soldAmount: 0,
        instockQty: Number(product?.quantity || 0),
      };

      existing.soldQty += Number(item.quantity || 0);
      existing.soldAmount += toNumber(item.subtotal);
      productMap.set(key, existing);
    });

    const rows = Array.from(productMap.values()).filter((row) =>
      containsSearch([row.sku, row.productName, row.brand, row.category], search)
    );

    return sendReport(
      res,
      "Sales Report",
      rows,
      {
        newSales: rows.reduce((sum, row) => sum + row.soldAmount, 0),
        totalOrders: saleItems.length,
        totalProducts: rows.length,
        unitsSold: rows.reduce((sum, row) => sum + row.soldQty, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getPurchaseReport = async (req, res, next) => {
  try {
    const { search, storeId, productId } = req.query;
    const companyId = req.user.companyId;

    const purchaseItems = await prisma.purchaseItem.findMany({
      where: {
        purchase: {
          companyId,
          ...(storeId && storeId !== "all" && { storeId }),
          ...getDateRange(req),
        },
        ...(productId && productId !== "all" && { productId }),
      },
      orderBy: { purchase: { createdAt: "desc" } },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        purchase: true,
      },
    });

    const rows = purchaseItems
      .map((item) => ({
        id: item.id,
        referenceNo: item.purchase?.referenceNo || "-",
        sku: item.product?.sku || "-",
        dueDate: formatDate(item.purchase?.dueDate || item.purchase?.createdAt),
        productName: item.product?.name || "Unknown Product",
        productImage: item.product?.image || null,
        category: item.product?.category?.name || "-",
        instockQty: Number(item.product?.quantity || 0),
        purchaseQty: Math.max(
          Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
          0
        ),
        purchaseAmount:
          Math.max(
            Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
            0
          ) * toNumber(item.costPrice),
      }))
      .filter((row) =>
        containsSearch(
          [row.referenceNo, row.sku, row.productName, row.category],
          search
        )
      );

    return sendReport(
      res,
      "Purchase Report",
      rows,
      {
        totalPurchases: rows.length,
        totalQty: rows.reduce((sum, row) => sum + row.purchaseQty, 0),
        purchaseAmount: rows.reduce((sum, row) => sum + row.purchaseAmount, 0),
        totalStock: rows.reduce((sum, row) => sum + row.instockQty, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getInventoryReport = async (req, res, next) => {
  try {
    const { search, categoryId, productId, unitId } = req.query;

    const products = await prisma.product.findMany({
      where: {
        companyId: req.user.companyId,
        ...(categoryId && categoryId !== "all" && { categoryId }),
        ...(productId && productId !== "all" && { id: productId }),
        ...(unitId && unitId !== "all" && { unitId }),
      },
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        brand: true,
        unit: true,
      },
    });

    const rows = products
      .map((product) => ({
        id: product.id,
        sku: product.sku,
        productName: product.name,
        productImage: product.image || null,
        category: product.category?.name || "-",
        unit: product.unit?.shortName || product.unit?.name || "-",
        instock: Number(product.quantity || 0),
      }))
      .filter((row) =>
        containsSearch([row.sku, row.productName, row.category, row.unit], search)
      );

    return sendReport(
      res,
      "Inventory Report",
      rows,
      {
        totalProducts: rows.length,
        totalStock: rows.reduce((sum, row) => sum + row.instock, 0),
        lowStock: products.filter(
          (product) => Number(product.quantity || 0) <= Number(product.quantityAlert || 0)
        ).length,
        stockValue: products.reduce(
          (sum, product) =>
            sum + Number(product.quantity || 0) * toNumber(product.costPrice),
          0
        ),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getInvoiceReport = async (req, res, next) => {
  try {
    const { search, customerId, status } = req.query;

    const sales = await prisma.sale.findMany({
      where: {
        companyId: req.user.companyId,
        ...(customerId && customerId !== "all" && { customerId }),
        ...(status && status !== "all" && { status }),
        ...getDateRange(req),
      },
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
        payments: true,
      },
    });

    const rows = sales
      .map((sale) => ({
        id: sale.id,
        invoiceNo: sale.invoiceNo,
        customer: sale.customer?.name || "Walk-in Customer",
        dueDate: formatDate(sale.dueDate || sale.createdAt),
        amount: toNumber(sale.grandTotal),
        paid: toNumber(sale.paidAmount),
        amountDue: toNumber(sale.dueAmount),
        status:
          toNumber(sale.dueAmount) > 0
            ? "Unpaid"
            : titleCase(sale.payments[0]?.status || "PAID"),
      }))
      .filter((row) =>
        containsSearch([row.invoiceNo, row.customer, row.status], search)
      );

    return sendReport(
      res,
      "Invoice Report",
      rows,
      {
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        totalPaid: rows.reduce((sum, row) => sum + row.paid, 0),
        totalUnpaid: rows.reduce((sum, row) => sum + row.amountDue, 0),
        overdue: rows.filter((row) => row.status === "Unpaid").length,
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getSupplierReport = async (req, res, next) => {
  try {
    const { search, supplierId, status, paymentMethod } = req.query;
    const companyId = req.user.companyId;

    const suppliers = await prisma.supplier.findMany({
      where: {
        companyId,
        ...(supplierId && supplierId !== "all" && { id: supplierId }),
      },
      orderBy: { createdAt: "desc" },
      include: {
        purchases: {
          where: {
            ...(status && status !== "all" && { status }),
            ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
            ...getDateRange(req),
          },
        },
      },
    });

    const rows = suppliers
      .map((supplier) => {
        const amount = supplier.purchases.reduce(
          (sum, purchase) =>
            sum + toNumber(purchase.netTotalAmount ?? purchase.totalAmount),
          0
        );
        const latest = supplier.purchases[0];

        return {
          id: supplier.id,
          reference: latest?.referenceNo || supplier.code || "-",
          code: supplier.code,
          supplier: supplier.name,
          supplierImage: supplier.image || null,
          totalItems: supplier.purchases.reduce(
            (sum, purchase) => sum + Number(purchase.totalItems || 0),
            0
          ),
          amount,
          paymentMethod: latest?.paymentMethod || "-",
          status: supplier.status ? "Received" : "Inactive",
        };
      })
      .filter((row) =>
        containsSearch([row.reference, row.code, row.supplier, row.status], search)
      );

    return sendReport(
      res,
      "Supplier Report",
      rows,
      {
        totalSuppliers: rows.length,
        totalItems: rows.reduce((sum, row) => sum + row.totalItems, 0),
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        activeSuppliers: rows.filter((row) => row.status !== "Inactive").length,
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getCustomerReport = async (req, res, next) => {
  try {
    const { search, customerId, paymentStatus, paymentMethod } = req.query;
    const companyId = req.user.companyId;

    const customers = await prisma.customer.findMany({
      where: {
        companyId,
        ...(customerId && customerId !== "all" && { id: customerId }),
      },
      orderBy: { createdAt: "desc" },
      include: {
        sales: {
          where: {
            ...getDateRange(req),
            ...(paymentStatus && paymentStatus !== "all"
              ? { payments: { some: { status: paymentStatus } } }
              : {}),
            ...(paymentMethod && paymentMethod !== "all"
              ? { payments: { some: { paymentMethod } } }
              : {}),
          },
          include: {
            payments: true,
          },
        },
      },
    });

    const rows = customers
      .map((customer) => {
        const latest = customer.sales[0];
        return {
          id: customer.id,
          reference: latest?.invoiceNo || customer.code || "-",
          code: customer.code,
          customer: customer.name,
          customerImage: customer.image || null,
          totalOrders: customer.sales.length,
          amount: customer.sales.reduce(
            (sum, sale) => sum + toNumber(sale.grandTotal),
            0
          ),
          paymentMethod: latest?.payments?.[0]?.paymentMethod || "-",
          status: customer.status ? "Completed" : "Inactive",
        };
      })
      .filter((row) =>
        containsSearch([row.reference, row.code, row.customer, row.status], search)
      );

    return sendReport(
      res,
      "Customer Report",
      rows,
      {
        totalCustomers: rows.length,
        totalOrders: rows.reduce((sum, row) => sum + row.totalOrders, 0),
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        activeCustomers: rows.filter((row) => row.status !== "Inactive").length,
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getProductReport = async (req, res, next) => {
  try {
    const { search, storeId, categoryId, brandId, productId } = req.query;
    const companyId = req.user.companyId;

    const [products, saleGroups] = await Promise.all([
      prisma.product.findMany({
        where: {
          companyId,
          ...(storeId && storeId !== "all" && { storeId }),
          ...(categoryId && categoryId !== "all" && { categoryId }),
          ...(brandId && brandId !== "all" && { brandId }),
          ...(productId && productId !== "all" && { id: productId }),
        },
        orderBy: { createdAt: "desc" },
        include: {
          category: true,
          brand: true,
        },
      }),
      prisma.saleItem.groupBy({
        by: ["productId"],
        where: {
          sale: { companyId, ...getDateRange(req) },
        },
        _sum: { quantity: true, subtotal: true },
      }),
    ]);

    const groupMap = new Map(saleGroups.map((item) => [item.productId, item]));

    const rows = products
      .map((product) => {
        const group = groupMap.get(product.id);
        return {
          id: product.id,
          sku: product.sku,
          productName: product.name,
          productImage: product.image || null,
          category: product.category?.name || "-",
          brand: product.brand?.name || "-",
          qty: Number(product.quantity || 0),
          price: toNumber(product.price),
          totalOrdered: Number(group?._sum?.quantity || 0),
          revenue: toNumber(group?._sum?.subtotal),
        };
      })
      .filter((row) =>
        containsSearch([row.sku, row.productName, row.category, row.brand], search)
      );

    return sendReport(
      res,
      "Product Report",
      rows,
      {
        totalProducts: rows.length,
        totalStock: rows.reduce((sum, row) => sum + row.qty, 0),
        totalOrdered: rows.reduce((sum, row) => sum + row.totalOrdered, 0),
        revenue: rows.reduce((sum, row) => sum + row.revenue, 0),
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

    const expenses = await prisma.expense.findMany({
      where: {
        companyId: req.user.companyId,
        ...(status && status !== "all" && { status }),
        ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
        ...getDateRange(req, "expenseDate"),
      },
      orderBy: { expenseDate: "desc" },
      include: { category: true },
    });

    const rows = expenses
      .map((expense) => ({
        id: expense.id,
        date: formatDate(expense.expenseDate),
        category: expense.category?.name || "-",
        vendor: expense.vendor || "-",
        description: expense.description || "-",
        paymentMethod: expense.paymentMethod || "-",
        amount: toNumber(expense.amount),
        status: titleCase(expense.status),
      }))
      .filter((row) =>
        containsSearch(
          [row.category, row.vendor, row.description, row.paymentMethod, row.status],
          search
        )
      );

    return sendReport(
      res,
      "Expense Report",
      rows,
      {
        totalExpenses: rows.length,
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        paidAmount: rows
          .filter((row) => row.status === "Paid")
          .reduce((sum, row) => sum + row.amount, 0),
        pendingAmount: rows
          .filter((row) => row.status !== "Paid")
          .reduce((sum, row) => sum + row.amount, 0),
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

    const incomes = await prisma.income.findMany({
      where: {
        companyId: req.user.companyId,
        ...(status && status !== "all" && { status }),
        ...(paymentMethod && paymentMethod !== "all" && { paymentMethod }),
        ...getDateRange(req, "incomeDate"),
      },
      orderBy: { incomeDate: "desc" },
      include: { category: true },
    });

    const rows = incomes
      .map((income) => ({
        id: income.id,
        date: formatDate(income.incomeDate),
        source: income.source,
        category: income.category?.name || "-",
        invoiceNo: income.invoiceNo || "-",
        paymentMethod: income.paymentMethod || "-",
        amount: toNumber(income.amount),
        status: titleCase(income.status),
      }))
      .filter((row) =>
        containsSearch(
          [row.source, row.category, row.invoiceNo, row.paymentMethod, row.status],
          search
        )
      );

    return sendReport(
      res,
      "Income Report",
      rows,
      {
        totalIncomes: rows.length,
        totalAmount: rows.reduce((sum, row) => sum + row.amount, 0),
        receivedAmount: rows
          .filter((row) => row.status === "Received")
          .reduce((sum, row) => sum + row.amount, 0),
        pendingAmount: rows
          .filter((row) => row.status !== "Received")
          .reduce((sum, row) => sum + row.amount, 0),
      },
      req
    );
  } catch (error) {
    next(error);
  }
};

const getTaxReport = async (req, res, next) => {
  try {
    const { search, customerId } = req.query;

    const sales = await prisma.sale.findMany({
      where: {
        companyId: req.user.companyId,
        ...(customerId && customerId !== "all" && { customerId }),
        ...getDateRange(req),
      },
      orderBy: { createdAt: "desc" },
      include: { customer: true },
    });

    const rows = sales
      .filter((sale) => toNumber(sale.netTax ?? sale.tax) > 0)
      .map((sale) => ({
        id: sale.id,
        date: formatDate(sale.createdAt),
        invoiceNo: sale.invoiceNo,
        customer: sale.customer?.name || "Walk-in Customer",
        taxableAmount: toNumber(sale.netSubtotal ?? sale.subtotal),
        taxAmount: toNumber(sale.netTax ?? sale.tax),
        grandTotal: toNumber(sale.grandTotal),
        status: titleCase(sale.status),
      }))
      .filter((row) =>
        containsSearch([row.invoiceNo, row.customer, row.status], search)
      );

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
        select: { createdAt: true, totalAmount: true, netTotalAmount: true },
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
      sales: 0,
      income: 0,
      purchases: 0,
      expenses: 0,
      grossProfit: 0,
      netProfit: 0,
    }));

    sales.forEach((sale) => {
      rows[new Date(sale.createdAt).getMonth()].sales += toNumber(sale.grandTotal);
    });

    purchases.forEach((purchase) => {
      rows[new Date(purchase.createdAt).getMonth()].purchases += toNumber(
        purchase.netTotalAmount ?? purchase.totalAmount
      );
    });

    expenses.forEach((expense) => {
      rows[new Date(expense.expenseDate).getMonth()].expenses += toNumber(
        expense.amount
      );
    });

    incomes.forEach((income) => {
      rows[new Date(income.incomeDate).getMonth()].income += toNumber(income.amount);
    });

    const mappedRows = rows
      .map((row) => {
        const grossProfit = row.sales + row.income - row.purchases;
        const netProfit = grossProfit - row.expenses;
        return { ...row, grossProfit, netProfit };
      })
      .filter((row) => containsSearch([row.month], req.query.search));

    return sendReport(
      res,
      "Profit & Loss",
      mappedRows,
      {
        totalRevenue: mappedRows.reduce((sum, row) => sum + row.sales + row.income, 0),
        totalCost: mappedRows.reduce((sum, row) => sum + row.purchases, 0),
        totalExpense: mappedRows.reduce((sum, row) => sum + row.expenses, 0),
        netProfit: mappedRows.reduce((sum, row) => sum + row.netProfit, 0),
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
        select: { createdAt: true, totalAmount: true, netTotalAmount: true },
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
      row.sales += toNumber(sale.grandTotal);
    });

    purchases.forEach((purchase) => {
      rows[new Date(purchase.createdAt).getMonth()].purchases += toNumber(
        purchase.netTotalAmount ?? purchase.totalAmount
      );
    });

    expenses.forEach((expense) => {
      rows[new Date(expense.expenseDate).getMonth()].expenses += toNumber(
        expense.amount
      );
    });

    incomes.forEach((income) => {
      rows[new Date(income.incomeDate).getMonth()].income += toNumber(income.amount);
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


const REPORT_HANDLERS = Object.freeze({
  sales: getSalesReport,
  purchases: getPurchaseReport,
  inventory: getInventoryReport,
  invoices: getInvoiceReport,
  suppliers: getSupplierReport,
  customers: getCustomerReport,
  products: getProductReport,
  expenses: getExpenseReport,
  incomes: getIncomeReport,
  taxes: getTaxReport,
  "profit-loss": getProfitLossReport,
  annual: getAnnualReport,
});

const captureReportPayload = ({ handler, req }) =>
  new Promise((resolve, reject) => {
    let settled = false;
    const exportReq = {
      ...req,
      query: {
        ...req.query,
        page: "1",
        limit: String(MAX_EXPORT_ROWS + 1),
      },
    };

    const captureResponse = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        if (settled) return payload;
        settled = true;
        if (this.statusCode >= 400 || payload?.success === false) {
          const error = new Error(payload?.message || "Report export failed");
          error.statusCode = this.statusCode;
          reject(error);
          return payload;
        }
        resolve(payload?.data || payload);
        return payload;
      },
    };

    Promise.resolve(
      handler(exportReq, captureResponse, (error) => {
        if (settled) return;
        settled = true;
        reject(error || new Error("Report export failed"));
      })
    ).catch((error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });

const exportReport = async (req, res, next) => {
  try {
    const reportKey = String(req.params.reportKey || "").trim().toLowerCase();
    const definition = getExportDefinition(reportKey);
    const handler = REPORT_HANDLERS[reportKey];

    if (!definition || !handler) {
      const error = new Error("Unsupported report type");
      error.statusCode = 404;
      throw error;
    }

    const payload = await captureReportPayload({ handler, req });
    const total = Number(payload?.pagination?.total || payload?.rows?.length || 0);

    if (total > MAX_EXPORT_ROWS) {
      const error = new Error(
        `Report export is limited to ${MAX_EXPORT_ROWS.toLocaleString()} rows. Narrow the filters and try again.`
      );
      error.statusCode = 413;
      error.code = "REPORT_EXPORT_ROW_LIMIT";
      throw error;
    }

    const file = await createReportExport({
      reportKey,
      format: req.query.format,
      rows: payload?.rows || [],
      summary: payload?.summary || {},
    });

    res.setHeader("Content-Type", file.contentType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.filename.replace(/"/g, "")}"`
    );
    res.setHeader("Content-Length", String(file.buffer.length));
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    return res.status(200).send(file.buffer);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getReportOptions,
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
  exportReport,
};
