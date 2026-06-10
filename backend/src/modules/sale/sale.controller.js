const prisma = require("../../config/prisma");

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
  items: {
    include: {
      product: true,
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
    fixedStatuses: ["COMPLETED", "RETURNED", "HOLD", "DRAFT", "CANCELLED", "VOID"],
    filterMultiplePayments: false,
  },
  returns: {
    title: "Sales returns",
    fixedStatuses: ["RETURNED"],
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
    fixedStatuses: ["RETURNED"],
    filterMultiplePayments: false,
  },
  multiPaymentSupport: {
    title: "Multi payment support",
    fixedStatuses: null,
    filterMultiplePayments: true,
  },
};

const toNumber = (value) => Number(value || 0);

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

const getSalesListByConfig = (configKey) => async (req, res, next) => {
  try {
    const pageConfig = SALE_PAGE_CONFIGS[configKey] || {};
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.max(Number(req.query.limit || 10), 1);
    const skip = (page - 1) * limit;

    const where = buildSalesWhere(req, pageConfig);

    const [sales, total, aggregate] = await Promise.all([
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
    ]);

    return res.status(200).json({
      success: true,
      message: `${pageConfig.title || "Sales"} fetched successfully`,
      data: {
        sales,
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
    const sale = await prisma.sale.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId,
      },
      include: SALE_INCLUDE,
    });

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: "Sale not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sale fetched successfully",
      data: { sale },
    });
  } catch (error) {
    next(error);
  }
};

const updateSaleStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Status is required",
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

    const sale = await prisma.sale.update({
      where: { id: req.params.id },
      data: { status },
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
  getOnlineOrders: getSalesListByConfig("onlineOrders"),
  getPosOrders: getSalesListByConfig("posOrders"),
  getInvoices: getSalesListByConfig("invoices"),
  getSalesReturns: getSalesListByConfig("returns"),
  getQuotations: getSalesListByConfig("quotations"),
  getSplitHoldBills: getSalesListByConfig("splitHoldBills"),
  getReturnExchange: getSalesListByConfig("returnExchange"),
  getMultiPaymentSupport: getSalesListByConfig("multiPaymentSupport"),
  getSaleById,
  updateSaleStatus,
};
