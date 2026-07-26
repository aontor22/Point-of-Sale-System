const prisma = require("../../config/prisma");
const { executeReturnExchange } = require("./returnExchange.service");
const accounting = require("../finance/accounting.service");
const {
  clampNumber,
  getSettingsValues,
  toBoolean,
} = require("../../utils/settingsPolicy");

const SALE_INCLUDE = {
  store: true,
  warehouse: true,
  customer: true,
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
      avatar: true,
    },
  },
  returnedBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
  items: {
    include: {
      product: true,
      productBatch: true,
    },
  },
  payments: true,
};

const SALE_PAGE_CONFIGS = {
  onlineOrders: {
    title: "Online orders",
    fixedStatuses: null,
    filterMultiplePayments: false,
  },
  posOrders: {
    title: "POS orders",
    fixedStatuses: null,
    filterMultiplePayments: false,
  },
  invoices: {
    title: "Invoices",
    fixedStatuses: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED", "HOLD", "DRAFT", "CANCELLED", "VOID"],
    filterMultiplePayments: false,
  },
  returns: {
    title: "Sales returns",
    fixedStatuses: ["PARTIALLY_RETURNED", "RETURNED"],
    filterMultiplePayments: false,
  },
  quotations: {
    title: "Quotations",
    fixedStatuses: ["DRAFT"],
    filterMultiplePayments: false,
  },
  splitHoldBills: {
    title: "Split/Hold bills",
    fixedStatuses: ["HOLD", "DRAFT"],
    filterMultiplePayments: false,
  },
  returnExchange: {
    title: "Return/Exchange",
    fixedStatuses: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED"],
    filterMultiplePayments: false,
  },
  multiPaymentSupport: {
    title: "Multi payment support",
    fixedStatuses: null,
    filterMultiplePayments: true,
  },
};

const SALE_STATUSES = new Set([
  "DRAFT",
  "HOLD",
  "COMPLETED",
  "PARTIALLY_RETURNED",
  "VOID",
  "CANCELLED",
  "RETURNED",
]);

const SAFE_STATUS_TRANSITIONS = {
  DRAFT: new Set(["DRAFT", "HOLD", "CANCELLED", "VOID"]),
  HOLD: new Set(["HOLD", "DRAFT", "CANCELLED", "VOID"]),
  COMPLETED: new Set(["COMPLETED"]),
  PARTIALLY_RETURNED: new Set(["PARTIALLY_RETURNED"]),
  RETURNED: new Set(["RETURNED"]),
  CANCELLED: new Set(["CANCELLED"]),
  VOID: new Set(["VOID"]),
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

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

const getInvoicePaymentPolicy = async (companyId) => {
  const values = await getSettingsValues({
    companyId,
    section: "financial",
    page: "invoice-payment",
    defaults: {
      paymentDueDays: 7,
      lateFeeEnabled: false,
      lateFeePercent: 0,
      autoPaymentReminder: true,
    },
  });

  return {
    lateFeeEnabled: toBoolean(values.lateFeeEnabled, false),
    lateFeePercent: clampNumber(values.lateFeePercent, 0, 0, 100),
  };
};

const withInvoicePaymentState = (sale, policy, now = new Date()) => {
  const dueAmount = toNumber(sale?.dueAmount);
  const dueDate = sale?.dueDate ? new Date(sale.dueDate) : null;
  const isOverdue =
    dueAmount > 0 &&
    dueDate &&
    !Number.isNaN(dueDate.getTime()) &&
    dueDate.getTime() < now.getTime();
  const lateFeeAmount =
    isOverdue && policy.lateFeeEnabled
      ? Number((dueAmount * (policy.lateFeePercent / 100)).toFixed(2))
      : 0;

  return {
    ...sale,
    isOverdue: Boolean(isOverdue),
    lateFeeAmount,
    amountDueWithLateFee: Number((dueAmount + lateFeeAmount).toFixed(2)),
  };
};

const toTitleCase = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const formatDashboardDate = (date) => {
  if (!date) return "-";

  return new Date(date)
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
};

const parseDateRange = (startDate, endDate) => {
  const createdAt = {};

  if (startDate) {
    createdAt.gte = new Date(startDate);
  }

  if (endDate) {
    const inclusiveEnd = new Date(endDate);
    inclusiveEnd.setHours(23, 59, 59, 999);
    createdAt.lte = inclusiveEnd;
  }

  return Object.keys(createdAt).length ? { createdAt } : {};
};

const getCountryRangeWhere = (range) => {
  const now = new Date();
  const start = new Date();
  const end = new Date();

  if (range === "last_week") {
    start.setDate(now.getDate() - 14);
    end.setDate(now.getDate() - 7);
  } else if (range === "this_month") {
    start.setDate(1);
  } else if (range === "last_3_months") {
    start.setMonth(now.getMonth() - 3);
  } else {
    start.setDate(now.getDate() - 7);
  }

  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  return {
    createdAt: {
      gte: start,
      lte: end,
    },
  };
};

const buildSalesWhere = (req, pageConfig = {}) => {
  const {
    search,
    status,
    paymentStatus,
    paymentMethod,
    storeId,
    warehouseId,
    customerId,
    startDate,
    endDate,
  } = req.query;

  const where = {
    companyId: req.user.companyId,
    ...(storeId && storeId !== "all" && { storeId }),
    ...(warehouseId && warehouseId !== "all" && { warehouseId }),
    ...(customerId && customerId !== "all" && { customerId }),
    ...parseDateRange(startDate, endDate),
  };

  const fixedStatuses = pageConfig.fixedStatuses;

  if (fixedStatuses?.length) {
    where.status = { in: fixedStatuses };
  } else if (status && status !== "all") {
    where.status = status;
  }

  if (paymentStatus && paymentStatus !== "all") {
    where.payments = {
      ...(where.payments || {}),
      some: {
        ...(where.payments?.some || {}),
        status: paymentStatus,
      },
    };
  }

  if (paymentMethod && paymentMethod !== "all") {
    where.payments = {
      ...(where.payments || {}),
      some: {
        ...(where.payments?.some || {}),
        paymentMethod,
      },
    };
  }

  if (pageConfig.filterMultiplePayments) {
    where.payments = {
      some: {
        paymentMethod: "MULTIPLE",
      },
    };
  }

  if (search) {
    where.OR = [
      { invoiceNo: { contains: search, mode: "insensitive" } },
      { transactionNo: { contains: search, mode: "insensitive" } },
      {
        customer: {
          is: {
            name: { contains: search, mode: "insensitive" },
          },
        },
      },
    ];
  }

  return where;
};

const mapSaleTransaction = (sale) => ({
  id: sale.id,
  date: formatDashboardDate(sale.createdAt),
  name: sale.customer?.name || "Walk-in Customer",
  orderNo: sale.invoiceNo || sale.transactionNo || sale.id,
  avatar: sale.customer?.image || null,
  status: toTitleCase(sale.status),
  total: toNumber(sale.grandTotal),
});

const mapPurchaseTransaction = (purchase) => ({
  id: purchase.id,
  date: formatDashboardDate(purchase.createdAt),
  name: purchase.supplier?.name || "Supplier",
  orderNo: purchase.referenceNo || purchase.id,
  avatar: purchase.supplier?.image || null,
  status: toTitleCase(purchase.status),
  total: toNumber(purchase.totalAmount),
});

const mapExpenseTransaction = (expense) => ({
  id: expense.id,
  date: formatDashboardDate(expense.createdAt),
  name: expense.description || expense.vendor || "Expense",
  orderNo: expense.id,
  avatar: null,
  status: toTitleCase(expense.status),
  total: toNumber(expense.amount),
});

const getSalesDashboard = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const currentYear = Number(req.query.year || new Date().getFullYear());
    const countryRange = req.query.countryRange || "this_week";

    const yearStart = new Date(currentYear, 0, 1);
    const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999);

    const [
      recentSales,
      recentPurchases,
      recentExpenses,
      quotationSales,
      invoiceSales,
      saleItems,
      saleExchangeItems,
      yearlySales,
      countrySales,
      salesAggregate,
    ] = await Promise.all([
      prisma.sale.findMany({
        where: { companyId },
        take: 4,
        orderBy: { createdAt: "desc" },
        include: SALE_INCLUDE,
      }),

      prisma.purchase.findMany({
        where: { companyId },
        take: 4,
        orderBy: { createdAt: "desc" },
        include: {
          supplier: true,
        },
      }),

      prisma.expense.findMany({
        where: { companyId },
        take: 4,
        orderBy: { createdAt: "desc" },
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          status: "DRAFT",
        },
        take: 4,
        orderBy: { createdAt: "desc" },
        include: SALE_INCLUDE,
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          status: {
            in: ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED", "HOLD", "DRAFT", "CANCELLED", "VOID"],
          },
        },
        take: 4,
        orderBy: { createdAt: "desc" },
        include: SALE_INCLUDE,
      }),

      prisma.saleItem.findMany({
        where: {
          sale: {
            companyId,
          },
        },
        include: {
          product: true,
        },
      }),

      prisma.saleExchangeItem.findMany({
        where: {
          saleReturn: { companyId },
        },
        include: {
          product: true,
        },
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          createdAt: {
            gte: yearStart,
            lte: yearEnd,
          },
        },
        select: {
          createdAt: true,
          grandTotal: true,
        },
      }),

      prisma.sale.findMany({
        where: {
          companyId,
          ...getCountryRangeWhere(countryRange),
        },
        select: {
          grandTotal: true,
          customer: {
            select: {
              country: true,
            },
          },
        },
      }),

      prisma.sale.aggregate({
        where: { companyId },
        _sum: {
          grandTotal: true,
          paidAmount: true,
          dueAmount: true,
        },
        _count: {
          id: true,
        },
      }),
    ]);

    const bestSellerMap = new Map();

    saleItems.forEach((item) => {
      const productId = item.productId;

      const existing = bestSellerMap.get(productId) || {
        productId,
        name: item.product?.name || "Unknown Product",
        price: toNumber(item.product?.price || item.price),
        image: item.product?.image || null,
        sales: 0,
        amount: 0,
      };

      const netQuantity = Math.max(
        Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
        0
      );
      existing.sales += netQuantity;
      existing.amount += toNumber(item.price) * netQuantity;

      bestSellerMap.set(productId, existing);
    });

    saleExchangeItems.forEach((item) => {
      const productId = item.productId;
      const existing = bestSellerMap.get(productId) || {
        productId,
        name: item.product?.name || "Unknown Product",
        price: toNumber(item.product?.price || item.unitPrice),
        image: item.product?.image || null,
        sales: 0,
        amount: 0,
      };
      existing.sales += Number(item.quantity || 0);
      existing.amount += toNumber(item.subtotal);
      bestSellerMap.set(productId, existing);
    });

    const bestSellers = Array.from(bestSellerMap.values())
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    const monthlyMap = MONTHS.map((month) => ({
      m: month,
      v: 0,
    }));

    yearlySales.forEach((sale) => {
      const monthIndex = new Date(sale.createdAt).getMonth();
      monthlyMap[monthIndex].v += toNumber(sale.grandTotal);
    });

    const countryMap = new Map();

    countrySales.forEach((sale) => {
      const country = sale.customer?.country || "Unknown";

      const existing = countryMap.get(country) || {
        label: country,
        sales: 0,
        amount: 0,
      };

      existing.sales += 1;
      existing.amount += toNumber(sale.grandTotal);

      countryMap.set(country, existing);
    });

    const topCountry =
      Array.from(countryMap.values()).sort((a, b) => b.sales - a.sales)[0] || {
        label: "No Country",
        sales: 0,
        amount: 0,
      };

    return res.status(200).json({
      success: true,
      message: "Sales dashboard fetched successfully",
      data: {
        summary: {
          totalOrders: salesAggregate._count.id || 0,
          grandTotal: toNumber(salesAggregate._sum.grandTotal),
          paidAmount: toNumber(salesAggregate._sum.paidAmount),
          dueAmount: toNumber(salesAggregate._sum.dueAmount),
        },
        bestSellers,
        recentTransactions: {
          Sale: recentSales.map(mapSaleTransaction),
          Purchase: recentPurchases.map(mapPurchaseTransaction),
          Quotation: quotationSales.map(mapSaleTransaction),
          Expenses: recentExpenses.map(mapExpenseTransaction),
          Invoices: invoiceSales.map(mapSaleTransaction),
        },
        salesAnalytics: monthlyMap,
        salesByCountries: {
          label: topCountry.label,
          sales: topCountry.sales,
          amount: topCountry.amount,
          changePercent: 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSalesListByConfig = (configKey) => async (req, res, next) => {
  try {
    const pageConfig = SALE_PAGE_CONFIGS[configKey] || {};
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.max(Number(req.query.limit || 10), 1);
    const skip = (page - 1) * limit;

    const where = buildSalesWhere(req, pageConfig);

    const [sales, total, aggregate, invoicePaymentPolicy] = await Promise.all([
      prisma.sale.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: SALE_INCLUDE,
      }),

      prisma.sale.count({ where }),

      prisma.sale.aggregate({
        where,
        _sum: {
          grandTotal: true,
          paidAmount: true,
          dueAmount: true,
        },
      }),
      getInvoicePaymentPolicy(req.user.companyId),
    ]);

    return res.status(200).json({
      success: true,
      message: `${pageConfig.title || "Sales"} fetched successfully`,
      data: {
        sales: sales.map((sale) =>
          withInvoicePaymentState(sale, invoicePaymentPolicy)
        ),
        summary: {
          totalOrders: total,
          grandTotal: toNumber(aggregate._sum.grandTotal),
          paidAmount: toNumber(aggregate._sum.paidAmount),
          dueAmount: toNumber(aggregate._sum.dueAmount),
        },
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSaleById = async (req, res, next) => {
  try {
    const [sale, invoicePaymentPolicy] = await Promise.all([
      prisma.sale.findFirst({
        where: {
          id: req.params.id,
          companyId: req.user.companyId,
        },
        include: SALE_INCLUDE,
      }),
      getInvoicePaymentPolicy(req.user.companyId),
    ]);

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: "Sale not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sale fetched successfully",
      data: { sale: withInvoicePaymentState(sale, invoicePaymentPolicy) },
    });
  } catch (error) {
    next(error);
  }
};

const returnSale = async (req, res, next) => {
  try {
    const result = await executeReturnExchange({
      companyId: req.user.companyId,
      userId: req.user.id,
      saleId: req.params.id,
      requestId:
        req.body?.requestId ||
        req.get("Idempotency-Key") ||
        `full-return:${req.params.id}`,
      reason: req.body?.reason,
      returnAll: true,
      exchangeItems: [],
      refundMethod: req.body?.refundMethod || "CASH",
      additionalPaymentAmount: 0,
    });

    return res.status(200).json({
      success: true,
      message: result.duplicate
        ? "Sale return was already processed"
        : "Sale returned and inventory restored successfully",
      data: {
        sale: result.sale,
        returnOperation: result.operation,
        duplicate: result.duplicate,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateSaleStatus = async (req, res, next) => {
  try {
    const status = String(req.body?.status || "").trim().toUpperCase();

    if (!SALE_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: "A valid sale status is required",
      });
    }

    if (status === "RETURNED") {
      return res.status(400).json({
        success: false,
        message: "Use the protected sale return action so stock and refunds are restored safely",
      });
    }

    const existingSale = await prisma.sale.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId,
      },
    });

    if (!existingSale) {
      return res.status(404).json({
        success: false,
        message: "Sale not found",
      });
    }

    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existingSale.createdAt });

    const allowedTargets = SAFE_STATUS_TRANSITIONS[existingSale.status] || new Set();

    if (!allowedTargets.has(status)) {
      return res.status(409).json({
        success: false,
        message:
          existingSale.status === "COMPLETED"
            ? "Completed sales are final. Use the protected return action when a refund is required."
            : "This status change would bypass required inventory or payment processing",
      });
    }

    const updated = await prisma.sale.updateMany({
      where: {
        id: req.params.id,
        companyId: req.user.companyId,
        status: existingSale.status,
      },
      data: {
        status,
        ...(status !== "RETURNED" && {
          returnReason: null,
          returnedAt: null,
          returnedById: null,
        }),
      },
    });

    if (updated.count !== 1) {
      return res.status(409).json({
        success: false,
        message: "Sale status changed while this request was being processed",
      });
    }

    const sale = await prisma.sale.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId,
      },
      include: SALE_INCLUDE,
    });

    return res.status(200).json({
      success: true,
      message: "Sale status updated successfully",
      data: { sale },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSalesDashboard,

  getOnlineOrders: getSalesListByConfig("onlineOrders"),
  getPosOrders: getSalesListByConfig("posOrders"),
  getInvoices: getSalesListByConfig("invoices"),
  getSalesReturns: getSalesListByConfig("returns"),
  getQuotations: getSalesListByConfig("quotations"),
  getSplitHoldBills: getSalesListByConfig("splitHoldBills"),
  getReturnExchange: getSalesListByConfig("returnExchange"),
  getMultiPaymentSupport: getSalesListByConfig("multiPaymentSupport"),

  getSaleById,
  returnSale,
  updateSaleStatus,
};
