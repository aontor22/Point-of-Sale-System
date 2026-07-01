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

const toNumber = (value) => Number(value || 0);

const toTitleCase = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const DASHBOARD_TIMEZONE = process.env.DASHBOARD_TIMEZONE || "Asia/Dhaka";

const getDateParts = (value, timeZone = DASHBOARD_TIMEZONE) => {
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) {
    return { weekday: 0, hour: 0, month: 0 };
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "numeric",
    hour: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(date).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});

  const weekdayMap = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

  return {
    weekday: weekdayMap[parts.weekday] ?? 0,
    hour: Number(parts.hour || 0),
    month: Math.max(0, Number(parts.month || 1) - 1),
  };
};

const getDateMonth = (value) => getDateParts(value).month;

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTodayDate = (value) => {
  if (!value) return "Today";

  const date = new Date(value);
  const today = new Date();

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  }

  return formatDate(date);
};

const getInitials = (name = "") => {
  const words = String(name || "NA").trim().split(" ");
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
};

const getCompanyId = async (req) => {
  if (req.user?.companyId) return req.user.companyId;

  const company = await prisma.company.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  return company?.id || null;
};

const makeMonthlyRows = () =>
  MONTHS.map((month) => ({
    name: month,
    m: month,
    purchase: 0,
    sales: 0,
    revenue: 0,
    expense: 0,
  }));

const HEATMAP_HOURS = [
  "12 am",
  "2 am",
  "4 am",
  "6 am",
  "8 am",
  "10 am",
  "12 pm",
  "2 pm",
  "4 pm",
  "6 pm",
  "8 pm",
  "10 pm",
];

const makeEmptyHeatmap = () => ({
  period: "Weekly",
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours: HEATMAP_HOURS,
  dataMap: {},
  maxValue: 0,
  totalOrders: 0,
});

const getWeekdayIndex = (date) => getDateParts(date).weekday;

const getHourSlotIndex = (date) => {
  const hour = getDateParts(date).hour;
  return Math.min(HEATMAP_HOURS.length - 1, Math.max(0, Math.floor(hour / 2)));
};

const getRangeBounds = (range = "1Y", year = new Date().getFullYear()) => {
  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);
  const value = String(range || "1Y");

  if (["1Y", "this_year", "yearly"].includes(value)) {
    return {
      start: new Date(Number(year), 0, 1),
      end: new Date(Number(year), 11, 31, 23, 59, 59, 999),
    };
  }

  if (["6M", "last_6_months"].includes(value)) {
    start.setMonth(now.getMonth() - 6);
  } else if (["3M", "last_3_months"].includes(value)) {
    start.setMonth(now.getMonth() - 3);
  } else if (["1M", "this_month", "monthly"].includes(value)) {
    start.setDate(1);
  } else if (["1W", "this_week", "weekly"].includes(value)) {
    start.setDate(now.getDate() - 7);
  } else if (["1D", "today"].includes(value)) {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(now.getDate() - 7);
  }

  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  return { start, end };
};

const isWithinRange = (date, range, year) => {
  if (!date) return false;

  const currentDate = new Date(date);
  if (Number.isNaN(currentDate.getTime())) return false;

  const { start, end } = getRangeBounds(range, year);
  return currentDate >= start && currentDate <= end;
};


const getPercentChange = (current, previous) => {
  const now = toNumber(current);
  const before = toNumber(previous);

  if (!before && !now) return 0;
  if (!before && now) return 100;

  return Number((((now - before) / Math.abs(before)) * 100).toFixed(1));
};

const makeTrend = (changePercent) => {
  const value = Number(changePercent || 0);
  return value < 0 ? "down" : "up";
};

const makeTrendText = (changePercent, suffix = "vs Last Month") => {
  const value = Number(changePercent || 0);
  const sign = value < 0 ? "-" : "+";
  const absolute = Math.abs(value);
  const formatted = Number.isInteger(absolute) ? absolute : absolute.toFixed(1);
  return `${sign}${formatted}% ${suffix}`;
};

const getPreviousRangeBounds = (range = "today", year = new Date().getFullYear()) => {
  const current = getRangeBounds(range, year);
  const value = String(range || "today");
  const start = new Date(current.start);
  const end = new Date(current.end);

  if (["1Y", "this_year", "yearly"].includes(value)) {
    start.setFullYear(start.getFullYear() - 1);
    end.setFullYear(end.getFullYear() - 1);
  } else if (["6M", "last_6_months"].includes(value)) {
    start.setMonth(start.getMonth() - 6);
    end.setMonth(end.getMonth() - 6);
  } else if (["3M", "last_3_months"].includes(value)) {
    start.setMonth(start.getMonth() - 3);
    end.setMonth(end.getMonth() - 3);
  } else if (["1M", "this_month", "monthly"].includes(value)) {
    start.setMonth(start.getMonth() - 1);
    end.setMonth(end.getMonth() - 1);
  } else if (["1W", "this_week", "weekly"].includes(value)) {
    start.setDate(start.getDate() - 7);
    end.setDate(end.getDate() - 7);
  } else {
    start.setDate(start.getDate() - 1);
    end.setDate(end.getDate() - 1);
  }

  return { start, end };
};

const isWithinBounds = (date, bounds) => {
  if (!date || !bounds) return false;
  const currentDate = new Date(date);
  if (Number.isNaN(currentDate.getTime())) return false;
  return currentDate >= bounds.start && currentDate <= bounds.end;
};

const getCustomerTypeCounts = (customers = [], sales = []) => {
  let firstTime = 0;
  let returning = 0;

  customers.forEach((customer) => {
    const orderCount = sales.filter((sale) => sale.customerId === customer.id).length;
    if (orderCount === 1) firstTime += 1;
    if (orderCount > 1) returning += 1;
  });

  return { firstTime, returning };
};

const getStatusTone = (status = "") => {
  const value = String(status).toUpperCase();

  if (["COMPLETED", "PAID", "RECEIVED", "APPROVED"].includes(value)) return "Completed";
  if (["CANCELLED", "VOID", "FAILED"].includes(value)) return "Canceled";
  if (["HOLD", "DRAFT", "PENDING", "PENDING_APPROVAL"].includes(value)) return "Onhold";
  if (["RETURNED", "REFUNDED"].includes(value)) return "Returned";

  return "Processing";
};

const mapSaleTransaction = (sale) => ({
  id: sale.id,
  date: formatDate(sale.createdAt).toUpperCase(),
  name: sale.customer?.name || sale.company?.name || "Walk-in Customer",
  orderNo: sale.invoiceNo || sale.transactionNo || sale.id,
  avatar: sale.customer?.image || null,
  status: toTitleCase(sale.status),
  total: toNumber(sale.grandTotal),
});

const mapPurchaseTransaction = (purchase) => ({
  id: purchase.id,
  date: formatDate(purchase.createdAt).toUpperCase(),
  name: purchase.supplier?.name || "Supplier",
  orderNo: purchase.referenceNo || purchase.id,
  avatar: purchase.supplier?.image || null,
  status: toTitleCase(purchase.status),
  total: toNumber(purchase.totalAmount),
});

const mapExpenseTransaction = (expense) => ({
  id: expense.id,
  date: formatDate(expense.createdAt).toUpperCase(),
  name: expense.description || expense.vendor || "Expense",
  orderNo: expense.id,
  avatar: null,
  status: toTitleCase(expense.status),
  total: toNumber(expense.amount),
});

const getAdminDashboard = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);

    if (!companyId) {
      return res.status(200).json({
        success: true,
        message: "Admin dashboard fetched successfully",
        data: {},
      });
    }

    const currentYear = Number(req.query.year || new Date().getFullYear());
    const salesPurchaseRange = req.query.salesPurchaseRange || "1Y";
    const customerRange = req.query.customerRange || "today";
    const recentSalesRange = req.query.recentSalesRange || "today";
    const topSellingRange = req.query.topSellingRange || "today";
    const categoryRange = req.query.categoryRange || "weekly";
    const orderStatsRange = req.query.orderStatsRange || "weekly";

    const yearStart = new Date(currentYear, 0, 1);
    const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [
      user,
      sales,
      purchases,
      purchaseReturns,
      payments,
      expenses,
      incomes,
      customers,
      suppliers,
      products,
      categories,
      todayOrders,
      totalOrders,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, fullName: true, email: true },
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          createdAt: { gte: yearStart, lte: yearEnd },
        },
        include: {
          customer: true,
          items: { include: { product: { include: { category: true } } } },
          payments: true,
        },
        orderBy: { createdAt: "desc" },
      }),

      prisma.purchase.findMany({
        where: {
          companyId,
          createdAt: { gte: yearStart, lte: yearEnd },
        },
        include: { supplier: true, items: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
      }),

      prisma.purchaseReturn.findMany({
        where: {
          companyId,
          createdAt: { gte: yearStart, lte: yearEnd },
        },
        include: { product: true, supplier: true },
        orderBy: { createdAt: "desc" },
      }),

      prisma.payment.findMany({
        where: {
          companyId,
          paidAt: { gte: yearStart, lte: yearEnd },
        },
      }),

      prisma.expense.findMany({
        where: {
          companyId,
          expenseDate: { gte: yearStart, lte: yearEnd },
        },
      }),

      prisma.income.findMany({
        where: {
          companyId,
          incomeDate: { gte: yearStart, lte: yearEnd },
        },
      }),

      prisma.customer.findMany({ where: { companyId }, orderBy: { createdAt: "desc" } }),
      prisma.supplier.findMany({ where: { companyId }, orderBy: { createdAt: "desc" } }),
      prisma.product.findMany({
        where: { companyId },
        include: { category: true, brand: true, unit: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.category.findMany({ where: { companyId }, include: { products: true } }),
      prisma.sale.count({
        where: {
          companyId,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      prisma.sale.count({ where: { companyId } }),
    ]);

    const saleItems = sales.flatMap((sale) =>
      (sale.items || []).map((item) => ({
        ...item,
        sale,
      }))
    );

    const salesForSalesPurchase = sales.filter((sale) =>
      isWithinRange(sale.createdAt, salesPurchaseRange, currentYear)
    );
    const purchasesForSalesPurchase = purchases.filter((purchase) =>
      isWithinRange(purchase.createdAt, salesPurchaseRange, currentYear)
    );
    const salesForRecent = sales
      .filter((sale) => isWithinRange(sale.createdAt, recentSalesRange, currentYear))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const saleItemsForTopSelling = saleItems.filter((item) =>
      isWithinRange(item.sale?.createdAt, topSellingRange, currentYear)
    );
    const saleItemsForCategories = saleItems.filter((item) =>
      isWithinRange(item.sale?.createdAt, categoryRange, currentYear)
    );
    const salesForHeatmap = sales.filter((sale) =>
      isWithinRange(sale.createdAt, orderStatsRange, currentYear)
    );
    const customerSalesForRange = sales.filter((sale) =>
      isWithinRange(sale.createdAt, customerRange, currentYear)
    );

    const totalSalesBalance = sales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const totalSalesReturn = sales
      .filter((sale) => sale.status === "RETURNED")
      .reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const totalSalesPayment = payments
      .filter((payment) => payment.saleId)
      .reduce((sum, payment) => sum + toNumber(payment.amount), 0);
    const totalPurchaseReturn = purchaseReturns.reduce(
      (sum, item) => sum + toNumber(item.refundAmount),
      0
    );

    const statMonthly = MONTHS.map(() => ({
      salesBalance: 0,
      salesReturn: 0,
      salesPayment: 0,
      purchaseReturn: 0,
    }));

    sales.forEach((sale) => {
      const index = getDateMonth(sale.createdAt);
      statMonthly[index].salesBalance += toNumber(sale.grandTotal);
      if (sale.status === "RETURNED") {
        statMonthly[index].salesReturn += toNumber(sale.grandTotal);
      }
    });

    payments
      .filter((payment) => payment.saleId)
      .forEach((payment) => {
        const index = getDateMonth(payment.paidAt || payment.createdAt);
        statMonthly[index].salesPayment += toNumber(payment.amount);
      });

    purchaseReturns.forEach((item) => {
      const index = getDateMonth(item.createdAt);
      statMonthly[index].purchaseReturn += toNumber(item.refundAmount);
    });

    const thisMonthIndex = new Date().getMonth();
    const previousMonthIndex = thisMonthIndex === 0 ? 11 : thisMonthIndex - 1;

    const makeStatItem = (key, value) => {
      const current = statMonthly[thisMonthIndex]?.[key] || 0;
      const previous = statMonthly[previousMonthIndex]?.[key] || 0;
      const changePercent = getPercentChange(current, previous);

      return {
        value,
        changePercent,
        trend: makeTrend(changePercent),
        trendText: makeTrendText(changePercent),
        series: statMonthly.map((row) => Number(row[key] || 0)),
      };
    };

    const lowStockProducts = products
      .filter((product) => Number(product.quantity || 0) <= Number(product.quantityAlert || 0))
      .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0))
      .slice(0, 5)
      .map((product) => ({
        id: product.itemCode || product.sku || product.id,
        name: product.name,
        thumb: product.image || null,
        qty: Number(product.quantity || 0),
      }));

    const mappedRecentSales = salesForRecent.slice(0, 5).map((sale) => {
      const firstItem = sale.items?.[0];

      return {
        id: sale.id,
        name: firstItem?.product?.name || sale.invoiceNo || "Sale",
        cat: firstItem?.product?.category?.name || "Sale",
        price: toNumber(sale.grandTotal),
        date: formatTodayDate(sale.createdAt),
        status: getStatusTone(sale.status),
        thumb: firstItem?.product?.image || null,
      };
    });

    const topProductMap = new Map();

    saleItemsForTopSelling.forEach((item) => {
      if (!item.product) return;

      const existing = topProductMap.get(item.productId) || {
        id: item.productId,
        name: item.product.name,
        price: toNumber(item.product.price || item.price),
        change: "25%",
        thumb: item.product.image || null,
        quantity: 0,
        revenue: 0,
      };

      existing.quantity += Number(item.quantity || 0);
      existing.revenue += toNumber(item.subtotal);
      topProductMap.set(item.productId, existing);
    });

    const topSellingProducts = Array.from(topProductMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const monthly = makeMonthlyRows();

    purchasesForSalesPurchase.forEach((purchase) => {
      const index = getDateMonth(purchase.createdAt);
      monthly[index].purchase += Math.round(toNumber(purchase.totalAmount) / 1000);
    });

    salesForSalesPurchase.forEach((sale) => {
      const index = getDateMonth(sale.createdAt);
      monthly[index].sales += Math.round(toNumber(sale.grandTotal) / 1000);
    });

    sales.forEach((sale) => {
      const index = getDateMonth(sale.createdAt);
      monthly[index].revenue += Math.round(toNumber(sale.grandTotal) / 1000);
    });

    expenses.forEach((expense) => {
      const index = getDateMonth(expense.expenseDate);
      monthly[index].expense -= Math.round(toNumber(expense.amount) / 1000);
    });

    const categorySalesMap = new Map();

    saleItemsForCategories.forEach((item) => {
      const category = item.product?.category;
      if (!category) return;

      const existing = categorySalesMap.get(category.id) || {
        label: category.name,
        sales: 0,
        color: "#22c55e",
      };

      existing.sales += Number(item.quantity || 0);
      categorySalesMap.set(category.id, existing);
    });

    const colors = ["#22c55e", "#f59e0b", "#0f4784", "#2563eb", "#ef4444"];
    const topCategories = Array.from(categorySalesMap.values())
      .filter((item) => Number(item.sales || 0) > 0)
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 3)
      .map((item, index) => ({ ...item, color: colors[index % colors.length] }));

    const heatmap = makeEmptyHeatmap();
    const heatCounter = {};

    salesForHeatmap.forEach((sale) => {
      const day = getWeekdayIndex(sale.createdAt);
      const slot = getHourSlotIndex(sale.createdAt);
      const key = `${day}-${slot}`;
      heatCounter[key] = (heatCounter[key] || 0) + 1;
    });

    const maxHeat = Math.max(...Object.values(heatCounter), 0);
    Object.entries(heatCounter).forEach(([key, value]) => {
      heatmap.dataMap[key] = value;
    });
    heatmap.maxValue = maxHeat;
    heatmap.totalOrders = Object.values(heatCounter).reduce((sum, value) => sum + value, 0);

    const topCustomerMap = new Map();

    customers.forEach((customer) => {
      topCustomerMap.set(customer.id, {
        id: customer.id,
        name: customer.name,
        city: customer.country || customer.address || "-",
        orders: 0,
        amount: 0,
        avatar: customer.image || null,
      });
    });

    customerSalesForRange.forEach((sale) => {
      if (!sale.customer || !sale.customerId) return;

      const existing = topCustomerMap.get(sale.customerId) || {
        id: sale.customerId,
        name: sale.customer.name,
        city: sale.customer.country || sale.customer.address || "-",
        orders: 0,
        amount: 0,
        avatar: sale.customer.image || null,
      };

      existing.orders += 1;
      existing.amount += toNumber(sale.grandTotal);
      topCustomerMap.set(sale.customerId, existing);
    });

    const topCustomers = Array.from(topCustomerMap.values())
      .sort((a, b) => {
        if (b.amount !== a.amount) return b.amount - a.amount;
        if (b.orders !== a.orders) return b.orders - a.orders;
        return String(a.name || "").localeCompare(String(b.name || ""));
      })
      .slice(0, 5)
      .map((item) => ({ ...item, amount: Math.round(item.amount) }));

    const recentTransactionsByTab = {
      Sale: sales.slice(0, 4).map(mapSaleTransaction),
      Purchase: purchases.slice(0, 4).map(mapPurchaseTransaction),
      Quotation: sales.filter((sale) => sale.status === "DRAFT").slice(0, 4).map(mapSaleTransaction),
      Expenses: expenses.slice(0, 4).map(mapExpenseTransaction),
      Invoices: sales.slice(0, 4).map(mapSaleTransaction),
    };

    const currentCustomerCounts = getCustomerTypeCounts(customers, customerSalesForRange);
    const previousCustomerBounds = getPreviousRangeBounds(customerRange, currentYear);
    const previousCustomerSales = sales.filter((sale) =>
      isWithinBounds(sale.createdAt, previousCustomerBounds)
    );
    const previousCustomerCounts = getCustomerTypeCounts(customers, previousCustomerSales);

    const firstTimeCustomers = currentCustomerCounts.firstTime;
    const returningCustomers = currentCustomerCounts.returning;
    const firstTimeChangePercent = getPercentChange(
      firstTimeCustomers,
      previousCustomerCounts.firstTime
    );
    const returningChangePercent = getPercentChange(
      returningCustomers,
      previousCustomerCounts.returning
    );

    const productLowAlert = lowStockProducts[0];

    return res.status(200).json({
      success: true,
      message: "Admin dashboard fetched successfully",
      data: {
        header: {
          name: user?.fullName?.split(" ")?.[0] || "Admin",
          todayOrders,
          totalOrders,
          alert: productLowAlert
            ? {
                product: productLowAlert.name,
                stockNote: `is running Low, already below ${productLowAlert.qty} Pcs.`,
              }
            : null,
        },
        stats: {
          salesBalance: makeStatItem("salesBalance", totalSalesBalance),
          salesReturn: makeStatItem("salesReturn", totalSalesReturn),
          salesPayment: makeStatItem("salesPayment", totalSalesPayment),
          purchaseReturn: makeStatItem("purchaseReturn", totalPurchaseReturn),
        },
        overall: {
          suppliers: suppliers.length,
          customers: customers.length,
          orders: totalOrders,
          firstTime: firstTimeCustomers,
          returning: returningCustomers,
          firstTimeChangePercent,
          returningChangePercent,
          firstTimeTrend: makeTrend(firstTimeChangePercent),
          returningTrend: makeTrend(returningChangePercent),
        },
        salesPurchase: {
          data: monthly.map((item) => ({
            name: item.name,
            purchase: item.purchase,
            sales: item.sales,
          })),
          totalPurchase: monthly.reduce((sum, item) => sum + item.purchase, 0),
          totalSales: monthly.reduce((sum, item) => sum + item.sales, 0),
        },
        products: {
          lowStock: lowStockProducts,
          recentSales: mappedRecentSales,
          topSelling: topSellingProducts,
        },
        insights: {
          topCategories,
          categoryTotals: {
            categories: categories.length,
            products: products.length,
          },
          heatmap,
          topCustomers,
        },
        salesStatics: {
          data: monthly.map((item) => ({
            name: item.name,
            revenue: item.revenue,
            expense: item.expense,
          })),
          revenue: monthly.reduce((sum, item) => sum + item.revenue, 0) * 1000,
          expense: Math.abs(monthly.reduce((sum, item) => sum + item.expense, 0) * 1000),
        },
        recentTransactions: recentTransactionsByTab,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAdminDashboard2 = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    const [companies, users, sales] = await Promise.all([
      prisma.company.findMany({
        orderBy: { createdAt: "desc" },
        include: { users: true },
      }),
      prisma.user.findMany({ where: companyId ? { companyId } : {} }),
      prisma.sale.findMany({
        where: companyId ? { companyId } : {},
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { customer: true, company: true },
      }),
    ]);

    const activeCompanies = companies.filter((item) => item.status).length;
    const totalEarnings = sales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);

    const recentTransactions = sales.map((sale) => ({
      id: sale.id,
      name: sale.company?.name || sale.customer?.name || "Zensoft Lab",
      orderNo: sale.invoiceNo || sale.transactionNo || sale.id,
      date: formatDate(sale.createdAt),
      amount: toNumber(sale.grandTotal),
      status: toTitleCase(sale.status),
    }));

    const recentlyRegistered = companies.slice(0, 5).map((company) => ({
      id: company.id,
      name: company.name,
      plan: company.status ? "Active Company" : "Inactive Company",
      users: company.users?.length || 0,
      initials: getInitials(company.name),
    }));

    const recentPlanExpired = companies.slice(0, 5).map((company) => ({
      id: company.id,
      name: company.name,
      expiredDate: company.updatedAt ? formatDate(company.updatedAt) : "-",
      initials: getInitials(company.name),
    }));

    return res.status(200).json({
      success: true,
      message: "Admin dashboard 2 fetched successfully",
      data: {
        welcome: {
          name: req.user?.fullName?.split(" ")?.[0] || "Admin",
          newCompaniesToday: companies.filter((company) => {
            const d = new Date(company.createdAt);
            const today = new Date();
            return d.toDateString() === today.toDateString();
          }).length,
        },
        stats: {
          totalCompanies: companies.length,
          activeCompanies,
          totalSubscribers: users.length,
          totalEarnings,
        },
        recentTransactions,
        recentlyRegistered,
        recentPlanExpired,
      },
    });
  } catch (error) {
    next(error);
  }
};

const sendPlanReminder = async (req, res, next) => {
  try {
    const company = await prisma.company.findUnique({
      where: { id: req.params.companyId },
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Reminder marked for ${company.name}`,
      data: { company },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminDashboard,
  getAdminDashboard2,
  sendPlanReminder,
};
