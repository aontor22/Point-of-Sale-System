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
const signedPaymentAmount = (payment) =>
  toNumber(payment?.amount) * (payment?.direction === "REFUND" ? -1 : 1);

const toTitleCase = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const normalizeStatus = (value = "") => String(value || "").trim();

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
  total: toNumber(purchase.netTotalAmount ?? purchase.totalAmount),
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

// Keep dashboard read payloads intentionally narrow. The dashboard computes
// aggregates in-process, but it does not need complete ORM records for every
// sale/purchase in the selected period. Narrow selects reduce DB transfer,
// JSON decoding and Node.js heap pressure on long date ranges.
const DASHBOARD_SALE_SELECT = {
  id: true,
  customerId: true,
  invoiceNo: true,
  transactionNo: true,
  status: true,
  grandTotal: true,
  createdAt: true,
  customer: {
    select: {
      id: true,
      name: true,
      country: true,
      address: true,
      image: true,
    },
  },
  items: {
    select: {
      productId: true,
      quantity: true,
      returnedQuantity: true,
      price: true,
      subtotal: true,
      product: {
        select: {
          id: true,
          name: true,
          price: true,
          image: true,
          category: { select: { id: true, name: true } },
        },
      },
    },
  },
};

const DASHBOARD_PURCHASE_SELECT = {
  id: true,
  referenceNo: true,
  status: true,
  totalAmount: true,
  netTotalAmount: true,
  createdAt: true,
  supplier: { select: { id: true, name: true, image: true } },
};

const DASHBOARD_PURCHASE_RETURN_SELECT = {
  id: true,
  refundAmount: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
};

const DASHBOARD_PAYMENT_SELECT = {
  id: true,
  saleId: true,
  amount: true,
  direction: true,
  paidAt: true,
};

const DASHBOARD_EXPENSE_SELECT = {
  id: true,
  amount: true,
  description: true,
  vendor: true,
  status: true,
  expenseDate: true,
  createdAt: true,
};

const getLocalDateKey = (value, timeZone = DASHBOARD_TIMEZONE) => {
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});

  return `${parts.year}-${parts.month}-${parts.day}`;
};

const parseDashboardDate = (value, endOfDay = false) => {
  if (!value) return null;

  const raw = String(value).slice(0, 10);
  const offset = process.env.DASHBOARD_TIMEZONE_OFFSET || "+06:00";

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}${offset}`);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  } else {
    date.setHours(0, 0, 0, 0);
  }

  return date;
};

const formatDateParamLabel = (value) => {
  const raw = String(value || "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";

  const [year, month, day] = raw.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getDashboardDateRange = (query = {}, year = new Date().getFullYear()) => {
  const rawStart = query.dateFrom || query.startDate;
  const rawEnd = query.dateTo || query.endDate;
  const start = parseDashboardDate(rawStart);
  const end = parseDashboardDate(rawEnd, true);

  if (start && end) {
    return {
      start,
      end,
      hasDateFilter: true,
      label: `${formatDateParamLabel(rawStart)} - ${formatDateParamLabel(rawEnd)}`,
    };
  }

  return {
    start: new Date(Number(year), 0, 1),
    end: new Date(Number(year), 11, 31, 23, 59, 59, 999),
    hasDateFilter: false,
    label: "Today",
  };
};

const getMonthBounds = (offset = 0) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0, 23, 59, 59, 999);

  return { start, end };
};

const getPreviousRangeBounds = (start, end) => {
  const duration = end.getTime() - start.getTime();
  const previousEnd = new Date(start.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - duration);

  return { start: previousStart, end: previousEnd };
};

const betweenDates = (date, start, end) => {
  if (!date || !start || !end) return false;

  const current = new Date(date);
  if (Number.isNaN(current.getTime())) return false;

  return current >= start && current <= end;
};

const calculatePercentChange = (currentValue, previousValue) => {
  const current = toNumber(currentValue);
  const previous = toNumber(previousValue);

  if (!current && !previous) return 0;
  if (!previous) return 100;

  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
};

const formatChangeText = (change, label = "Last Month") => {
  const value = Number(change || 0);
  const sign = value < 0 ? "-" : "+";
  const amount = Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 1 });

  return `${sign}${amount}% vs ${label}`;
};

const makeCumulativeSeries = (values = []) => {
  let total = 0;
  const numericValues = values.map((value) => Math.max(0, Math.abs(toNumber(value))));

  if (!numericValues.length) return MONTHS.map(() => 0);

  return numericValues.map((value) => {
    total += value;
    return Number(total.toFixed(2));
  });
};

const makeStatMetric = ({ key, value, currentValue, previousValue, series, compareLabel }) => {
  const changePercent = calculatePercentChange(currentValue, previousValue);

  return {
    value,
    changePercent,
    trend: changePercent < 0 ? "down" : "up",
    trendText: formatChangeText(changePercent, compareLabel),
    series: makeCumulativeSeries(series),
  };
};

const getCustomerCounts = (sales = []) => {
  const counts = new Map();

  sales.forEach((sale) => {
    if (!sale.customerId) return;
    counts.set(sale.customerId, (counts.get(sale.customerId) || 0) + 1);
  });

  let firstTime = 0;
  let returning = 0;

  counts.forEach((orderCount) => {
    if (orderCount === 1) firstTime += 1;
    if (orderCount > 1) returning += 1;
  });

  return { firstTime, returning };
};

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
    const dashboardRange = getDashboardDateRange(req.query, currentYear);
    const todayKey = getLocalDateKey(new Date());
    const todayStart = parseDashboardDate(todayKey);
    const todayEnd = parseDashboardDate(todayKey, true);
    const currentMonthBounds = dashboardRange.hasDateFilter
      ? { start: dashboardRange.start, end: dashboardRange.end }
      : getMonthBounds(0);
    const previousBounds = dashboardRange.hasDateFilter
      ? getPreviousRangeBounds(dashboardRange.start, dashboardRange.end)
      : getMonthBounds(-1);
    const compareLabel = dashboardRange.hasDateFilter ? "Previous Period" : "Last Month";

    const [
      user,
      sales,
      purchases,
      purchaseReturns,
      saleReturns,
      saleExchangeItems,
      payments,
      expenses,
      customerCount,
      supplierCount,
      lowStockProductRows,
      categoryCount,
      productCount,
      todayOrders,
      totalOrders,
      previousSales,
      previousPurchaseReturns,
      previousSaleReturns,
      previousPayments,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, fullName: true, email: true },
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          createdAt: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: DASHBOARD_SALE_SELECT,
        orderBy: { createdAt: "desc" },
      }),

      prisma.purchase.findMany({
        where: {
          companyId,
          createdAt: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: DASHBOARD_PURCHASE_SELECT,
        orderBy: { createdAt: "desc" },
      }),

      prisma.purchaseReturn.findMany({
        where: {
          companyId,
          status: "COMPLETED",
          completedAt: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: DASHBOARD_PURCHASE_RETURN_SELECT,
        orderBy: { createdAt: "desc" },
      }),

      prisma.saleReturn.findMany({
        where: {
          companyId,
          createdAt: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: { id: true, returnAmount: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),

      prisma.saleExchangeItem.findMany({
        where: {
          saleReturn: {
            companyId,
            createdAt: { gte: dashboardRange.start, lte: dashboardRange.end },
          },
        },
        select: {
          productId: true,
          quantity: true,
          unitPrice: true,
          subtotal: true,
          createdAt: true,
          product: {
            select: {
              id: true,
              name: true,
              price: true,
              image: true,
              category: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      prisma.payment.findMany({
        where: {
          companyId,
          paidAt: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: DASHBOARD_PAYMENT_SELECT,
      }),

      prisma.expense.findMany({
        where: {
          companyId,
          expenseDate: { gte: dashboardRange.start, lte: dashboardRange.end },
        },
        select: DASHBOARD_EXPENSE_SELECT,
      }),

      prisma.customer.count({ where: { companyId } }),
      prisma.supplier.count({ where: { companyId } }),
      prisma.product.findMany({
        where: {
          companyId,
          quantity: { lte: prisma.product.fields.quantityAlert },
        },
        orderBy: { quantity: "asc" },
        take: 5,
        select: { id: true, itemCode: true, sku: true, name: true, image: true, quantity: true },
      }),
      prisma.category.count({ where: { companyId } }),
      prisma.product.count({ where: { companyId } }),
      prisma.sale.count({
        where: {
          companyId,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      prisma.sale.count({ where: { companyId } }),
      prisma.sale.findMany({
        where: {
          companyId,
          createdAt: { gte: previousBounds.start, lte: previousBounds.end },
        },
        select: { id: true, grandTotal: true, status: true, customerId: true, createdAt: true },
      }),
      prisma.purchaseReturn.findMany({
        where: {
          companyId,
          status: "COMPLETED",
          completedAt: { gte: previousBounds.start, lte: previousBounds.end },
        },
        select: DASHBOARD_PURCHASE_RETURN_SELECT,
      }),
      prisma.saleReturn.findMany({
        where: {
          companyId,
          createdAt: { gte: previousBounds.start, lte: previousBounds.end },
        },
        select: { id: true, returnAmount: true, createdAt: true },
      }),
      prisma.payment.findMany({
        where: {
          companyId,
          paidAt: { gte: previousBounds.start, lte: previousBounds.end },
        },
        select: DASHBOARD_PAYMENT_SELECT,
      }),
    ]);

    const useGlobalDateRange = dashboardRange.hasDateFilter;
    const filterByWidgetRange = (date, range) =>
      useGlobalDateRange ? true : isWithinRange(date, range, currentYear);

    const saleItems = sales.flatMap((sale) =>
      (sale.items || []).map((item) => ({
        ...item,
        sale,
      }))
    );

    const salesForSalesPurchase = sales.filter((sale) =>
      filterByWidgetRange(sale.createdAt, salesPurchaseRange)
    );
    const purchasesForSalesPurchase = purchases.filter((purchase) =>
      filterByWidgetRange(purchase.createdAt, salesPurchaseRange)
    );
    const salesForRecent = sales
      .filter((sale) => filterByWidgetRange(sale.createdAt, recentSalesRange))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const saleItemsForTopSelling = saleItems.filter((item) =>
      filterByWidgetRange(item.sale?.createdAt, topSellingRange)
    );
    const saleItemsForCategories = saleItems.filter((item) =>
      filterByWidgetRange(item.sale?.createdAt, categoryRange)
    );
    const exchangeItemsForTopSelling = saleExchangeItems.filter((item) =>
      filterByWidgetRange(item.createdAt, topSellingRange)
    );
    const exchangeItemsForCategories = saleExchangeItems.filter((item) =>
      filterByWidgetRange(item.createdAt, categoryRange)
    );
    const salesForHeatmap = sales.filter((sale) =>
      filterByWidgetRange(sale.createdAt, orderStatsRange)
    );
    const customerSalesForRange = sales.filter((sale) =>
      filterByWidgetRange(sale.createdAt, customerRange)
    );

    const totalSalesBalance = sales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const totalSalesReturn = saleReturns.reduce(
      (sum, operation) => sum + toNumber(operation.returnAmount),
      0
    );
    const totalSalesPayment = payments
      .filter((payment) => payment.saleId)
      .reduce((sum, payment) => sum + signedPaymentAmount(payment), 0);
    const totalPurchaseReturn = purchaseReturns.reduce(
      (sum, item) => sum + toNumber(item.refundAmount),
      0
    );

    const currentCompareSales = dashboardRange.hasDateFilter
      ? sales
      : sales.filter((sale) => betweenDates(sale.createdAt, currentMonthBounds.start, currentMonthBounds.end));
    const currentComparePurchaseReturns = dashboardRange.hasDateFilter
      ? purchaseReturns
      : purchaseReturns.filter((item) =>
          betweenDates(
            item.completedAt || item.updatedAt || item.createdAt,
            currentMonthBounds.start,
            currentMonthBounds.end
          )
        );
    const currentCompareSaleReturns = dashboardRange.hasDateFilter
      ? saleReturns
      : saleReturns.filter((item) => betweenDates(item.createdAt, currentMonthBounds.start, currentMonthBounds.end));
    const currentComparePayments = dashboardRange.hasDateFilter
      ? payments
      : payments.filter((payment) => betweenDates(payment.paidAt, currentMonthBounds.start, currentMonthBounds.end));

    const currentSalesBalance = currentCompareSales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const previousSalesBalance = previousSales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const currentSalesReturn = currentCompareSaleReturns.reduce(
      (sum, operation) => sum + toNumber(operation.returnAmount),
      0
    );
    const previousSalesReturn = previousSaleReturns.reduce(
      (sum, operation) => sum + toNumber(operation.returnAmount),
      0
    );
    const currentSalesPayment = currentComparePayments
      .filter((payment) => payment.saleId)
      .reduce((sum, payment) => sum + signedPaymentAmount(payment), 0);
    const previousSalesPayment = previousPayments
      .filter((payment) => payment.saleId)
      .reduce((sum, payment) => sum + signedPaymentAmount(payment), 0);
    const currentPurchaseReturn = currentComparePurchaseReturns.reduce(
      (sum, item) => sum + toNumber(item.refundAmount),
      0
    );
    const previousPurchaseReturn = previousPurchaseReturns.reduce(
      (sum, item) => sum + toNumber(item.refundAmount),
      0
    );

    const lowStockProducts = lowStockProductRows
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

      const netQuantity = Math.max(
        Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
        0
      );
      existing.quantity += netQuantity;
      existing.revenue += toNumber(item.price) * netQuantity;
      topProductMap.set(item.productId, existing);
    });

    exchangeItemsForTopSelling.forEach((item) => {
      if (!item.product) return;
      const existing = topProductMap.get(item.productId) || {
        id: item.productId,
        name: item.product.name,
        price: toNumber(item.product.price || item.unitPrice),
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
    const statSeries = {
      salesBalance: MONTHS.map(() => 0),
      salesReturn: MONTHS.map(() => 0),
      salesPayment: MONTHS.map(() => 0),
      purchaseReturn: MONTHS.map(() => 0),
    };

    purchasesForSalesPurchase.forEach((purchase) => {
      const index = getDateMonth(purchase.createdAt);
      monthly[index].purchase += Math.round(
        toNumber(purchase.netTotalAmount ?? purchase.totalAmount) / 1000
      );
    });

    salesForSalesPurchase.forEach((sale) => {
      const index = getDateMonth(sale.createdAt);
      monthly[index].sales += Math.round(toNumber(sale.grandTotal) / 1000);
    });

    sales.forEach((sale) => {
      const index = getDateMonth(sale.createdAt);
      const saleAmount = toNumber(sale.grandTotal);
      monthly[index].revenue += Math.round(saleAmount / 1000);
      statSeries.salesBalance[index] += saleAmount;
    });

    saleReturns.forEach((operation) => {
      const index = getDateMonth(operation.createdAt);
      statSeries.salesReturn[index] += toNumber(operation.returnAmount);
    });

    payments.forEach((payment) => {
      if (!payment.saleId) return;
      const index = getDateMonth(payment.paidAt);
      statSeries.salesPayment[index] += signedPaymentAmount(payment);
    });

    purchaseReturns.forEach((item) => {
      const index = getDateMonth(
        item.completedAt || item.updatedAt || item.createdAt
      );
      statSeries.purchaseReturn[index] += toNumber(item.refundAmount);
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

      existing.sales += Math.max(
        Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
        0
      );
      categorySalesMap.set(category.id, existing);
    });

    exchangeItemsForCategories.forEach((item) => {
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

    const currentCustomerCounts = getCustomerCounts(customerSalesForRange);
    const customerCurrentBounds = useGlobalDateRange
      ? { start: dashboardRange.start, end: dashboardRange.end }
      : getRangeBounds(customerRange, currentYear);
    const customerPreviousBounds = getPreviousRangeBounds(customerCurrentBounds.start, customerCurrentBounds.end);
    const previousCustomerSalesForRange = useGlobalDateRange
      ? previousSales
      : sales.filter((sale) => betweenDates(sale.createdAt, customerPreviousBounds.start, customerPreviousBounds.end));
    const previousCustomerCounts = getCustomerCounts(previousCustomerSalesForRange);
    const firstTimeBadge = calculatePercentChange(currentCustomerCounts.firstTime, previousCustomerCounts.firstTime);
    const returningBadge = calculatePercentChange(currentCustomerCounts.returning, previousCustomerCounts.returning);

    const productLowAlert = lowStockProducts[0];
    const displayOrders = dashboardRange.hasDateFilter ? sales.length : todayOrders;

    return res.status(200).json({
      success: true,
      message: "Admin dashboard fetched successfully",
      data: {
        header: {
          name: user?.fullName?.split(" ")?.[0] || "Admin",
          todayOrders,
          totalOrders,
          displayOrders,
          orderLabel: dashboardRange.label,
          alert: productLowAlert
            ? {
                product: productLowAlert.name,
                stockNote: `is running Low, already below ${productLowAlert.qty} Pcs.`,
              }
            : null,
        },
        stats: {
          salesBalance: makeStatMetric({
            key: "salesBalance",
            value: totalSalesBalance,
            currentValue: currentSalesBalance,
            previousValue: previousSalesBalance,
            series: statSeries.salesBalance,
            compareLabel,
          }),
          salesReturn: makeStatMetric({
            key: "salesReturn",
            value: totalSalesReturn,
            currentValue: currentSalesReturn,
            previousValue: previousSalesReturn,
            series: statSeries.salesReturn,
            compareLabel,
          }),
          salesPayment: makeStatMetric({
            key: "salesPayment",
            value: totalSalesPayment,
            currentValue: currentSalesPayment,
            previousValue: previousSalesPayment,
            series: statSeries.salesPayment,
            compareLabel,
          }),
          purchaseReturn: makeStatMetric({
            key: "purchaseReturn",
            value: totalPurchaseReturn,
            currentValue: currentPurchaseReturn,
            previousValue: previousPurchaseReturn,
            series: statSeries.purchaseReturn,
            compareLabel,
          }),
        },
        overall: {
          suppliers: supplierCount,
          customers: customerCount,
          orders: dashboardRange.hasDateFilter ? sales.length : totalOrders,
          firstTime: currentCustomerCounts.firstTime,
          returning: currentCustomerCounts.returning,
          firstTimeBadge,
          firstTimeTrend: firstTimeBadge < 0 ? "down" : "up",
          returningBadge,
          returningTrend: returningBadge < 0 ? "down" : "up",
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
            categories: categoryCount,
            products: productCount,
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

const getAdmin2PercentBadge = (current, previous) => {
  const currentValue = toNumber(current);
  const previousValue = toNumber(previous);

  if (!previousValue && !currentValue) {
    return { badgeText: "+0%", badgeTone: "success" };
  }

  if (!previousValue) {
    return { badgeText: "+100%", badgeTone: "success" };
  }

  const percent = ((currentValue - previousValue) / previousValue) * 100;
  const rounded = Math.round(percent * 10) / 10;
  const sign = rounded >= 0 ? "+" : "";

  return {
    badgeText: `${sign}${rounded}%`,
    badgeTone: rounded >= 0 ? "success" : "danger",
  };
};

const getAdmin2MonthIndex = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return -1;
  return date.getMonth();
};

const makeAdmin2MonthlyCountSpark = (items = [], dateKey = "createdAt", valueKey = null) => {
  const months = Array.from({ length: 7 }, () => 0);
  const now = new Date();
  const startMonth = Math.max(0, now.getMonth() - 6);

  items.forEach((item) => {
    const month = getAdmin2MonthIndex(item?.[dateKey]);
    if (month < startMonth || month > now.getMonth()) return;

    const index = month - startMonth;
    months[index] += valueKey ? toNumber(item?.[valueKey]) : 1;
  });

  return months.some((value) => value > 0) ? months : [2, 4, 3, 5, 4, 6, 5];
};

const makeAdmin2Stat = ({ title, value, previousValue = 0, spark, subtitle = "" }) => {
  const badge = getAdmin2PercentBadge(value, previousValue);

  return {
    title,
    value: toNumber(value),
    subtitle,
    badgeText: badge.badgeText,
    badgeTone: badge.badgeTone,
    spark: Array.isArray(spark) && spark.length ? spark : [2, 4, 3, 5, 4, 6, 5],
  };
};

const safeAdmin2Rows = async (query, fallback = []) => {
  try {
    return await prisma.$queryRawUnsafe(query);
  } catch (error) {
    return fallback;
  }
};

const getAdminDashboard2 = async (req, res, next) => {
  try {
    const tab = String(req.query?.tab || "companies").toLowerCase() === "packages" ? "packages" : "companies";
    const companyId = await getCompanyId(req);
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [companies, users, sales, packageRows, transactionRows] = await Promise.all([
      prisma.company.findMany({
        orderBy: { createdAt: "desc" },
        include: { users: true },
      }),
      prisma.user.findMany({ where: companyId ? { companyId } : {} }),
      prisma.sale.findMany({
        where: companyId ? { companyId } : {},
        orderBy: { createdAt: "desc" },
        include: { customer: true, company: true },
      }),
      safeAdmin2Rows(`SELECT * FROM "SuperAdminPackage" ORDER BY "createdAt" DESC`),
      safeAdmin2Rows(`SELECT * FROM "SuperAdminPurchaseTransaction" ORDER BY "purchaseDate" DESC, "createdAt" DESC`),
    ]);

    const activeCompanies = companies.filter((item) => item.status).length;
    const currentCompanies = companies.filter((company) => new Date(company.createdAt) >= currentMonthStart).length;
    const previousCompanies = companies.filter((company) => {
      const createdAt = new Date(company.createdAt);
      return createdAt >= previousMonthStart && createdAt < currentMonthStart;
    }).length;

    const activeCompaniesCurrent = companies.filter((company) => company.status && new Date(company.createdAt) >= currentMonthStart).length;
    const activeCompaniesPrevious = companies.filter((company) => {
      const createdAt = new Date(company.createdAt);
      return company.status && createdAt >= previousMonthStart && createdAt < currentMonthStart;
    }).length;

    const currentUsers = users.filter((user) => new Date(user.createdAt || user.joinedAt) >= currentMonthStart).length;
    const previousUsers = users.filter((user) => {
      const createdAt = new Date(user.createdAt || user.joinedAt);
      return createdAt >= previousMonthStart && createdAt < currentMonthStart;
    }).length;

    const totalEarnings = sales.reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const currentEarnings = sales
      .filter((sale) => new Date(sale.createdAt) >= currentMonthStart)
      .reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);
    const previousEarnings = sales
      .filter((sale) => {
        const createdAt = new Date(sale.createdAt);
        return createdAt >= previousMonthStart && createdAt < currentMonthStart;
      })
      .reduce((sum, sale) => sum + toNumber(sale.grandTotal), 0);

    const activePackages = packageRows.filter((item) => normalizeStatus(item.status || "Active").toLowerCase() === "active").length;
    const paidTransactions = transactionRows.filter((item) => normalizeStatus(item.status || "Paid").toLowerCase() === "paid").length;
    const packageRevenue = transactionRows.reduce((sum, item) => sum + toNumber(item.amount), 0);
    const currentPackages = packageRows.filter((item) => new Date(item.createdAt) >= currentMonthStart).length;
    const previousPackages = packageRows.filter((item) => {
      const createdAt = new Date(item.createdAt);
      return createdAt >= previousMonthStart && createdAt < currentMonthStart;
    }).length;
    const currentPackageRevenue = transactionRows
      .filter((item) => new Date(item.purchaseDate || item.createdAt) >= currentMonthStart)
      .reduce((sum, item) => sum + toNumber(item.amount), 0);
    const previousPackageRevenue = transactionRows
      .filter((item) => {
        const createdAt = new Date(item.purchaseDate || item.createdAt);
        return createdAt >= previousMonthStart && createdAt < currentMonthStart;
      })
      .reduce((sum, item) => sum + toNumber(item.amount), 0);

    const companyStats = {
      totalCompanies: makeAdmin2Stat({
        title: "Total Companies",
        value: companies.length,
        previousValue: previousCompanies,
        spark: makeAdmin2MonthlyCountSpark(companies, "createdAt"),
      }),
      activeCompanies: makeAdmin2Stat({
        title: "Active Companies",
        value: activeCompanies,
        previousValue: activeCompaniesPrevious,
        spark: makeAdmin2MonthlyCountSpark(companies.filter((item) => item.status), "createdAt"),
      }),
      totalSubscribers: makeAdmin2Stat({
        title: "Total Subscribers",
        value: users.length,
        previousValue: previousUsers,
        spark: makeAdmin2MonthlyCountSpark(users, "createdAt"),
      }),
      totalEarnings: makeAdmin2Stat({
        title: "Total Earnings",
        value: totalEarnings,
        previousValue: previousEarnings,
        spark: makeAdmin2MonthlyCountSpark(sales, "createdAt", "grandTotal"),
      }),
    };

    const packageStats = {
      totalCompanies: makeAdmin2Stat({
        title: "Total Packages",
        value: packageRows.length,
        previousValue: previousPackages,
        spark: makeAdmin2MonthlyCountSpark(packageRows, "createdAt"),
      }),
      activeCompanies: makeAdmin2Stat({
        title: "Active Packages",
        value: activePackages,
        previousValue: previousPackages,
        spark: makeAdmin2MonthlyCountSpark(packageRows.filter((item) => normalizeStatus(item.status || "Active").toLowerCase() === "active"), "createdAt"),
      }),
      totalSubscribers: makeAdmin2Stat({
        title: "Paid Transactions",
        value: paidTransactions,
        previousValue: transactionRows.filter((item) => {
          const createdAt = new Date(item.purchaseDate || item.createdAt);
          return normalizeStatus(item.status || "Paid").toLowerCase() === "paid" && createdAt >= previousMonthStart && createdAt < currentMonthStart;
        }).length,
        spark: makeAdmin2MonthlyCountSpark(transactionRows, "purchaseDate"),
      }),
      totalEarnings: makeAdmin2Stat({
        title: "Package Revenue",
        value: packageRevenue,
        previousValue: previousPackageRevenue,
        spark: makeAdmin2MonthlyCountSpark(transactionRows, "purchaseDate", "amount"),
      }),
    };

    const recentTransactions = sales.slice(0, 5).map((sale) => ({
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

    const recentPlanExpired = transactionRows.slice(0, 5).map((transaction) => ({
      id: transaction.id,
      name: transaction.companyName || transaction.packageName || "Company",
      expiredDate: transaction.expiryDate ? formatDate(transaction.expiryDate) : "-",
      initials: getInitials(transaction.companyName || transaction.packageName || "Company"),
    }));

    const newCompaniesToday = companies.filter((company) => {
      const d = new Date(company.createdAt);
      const today = new Date();
      return d.toDateString() === today.toDateString();
    }).length;

    const newPackagesToday = packageRows.filter((item) => {
      const d = new Date(item.createdAt);
      const today = new Date();
      return d.toDateString() === today.toDateString();
    }).length;

    return res.status(200).json({
      success: true,
      message: "Admin dashboard 2 fetched successfully",
      data: {
        welcome: {
          name: req.user?.fullName?.split(" ")?.[0] || "Admin",
          activeTab: tab,
          newCompanies: tab === "packages" ? newPackagesToday : newCompaniesToday,
          newCompaniesToday,
          newPackagesToday,
        },
        stats: tab === "packages" ? packageStats : companyStats,
        recentTransactions,
        recentlyRegistered,
        recentPlanExpired,
        summary: {
          totalOrders: sales.length,
        },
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
