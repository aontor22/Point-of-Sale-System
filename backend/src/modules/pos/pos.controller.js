const crypto = require("crypto");
const prisma = require("../../config/prisma");

const PRODUCT_INCLUDE = {
  category: true,
  unit: true,
  brand: true,
  store: true,
  warehouse: true,
};

const toNumber = (value) => Number(value || 0);

const makeInvoiceNo = () => `POS-${Date.now()}`;
const makeTransactionNo = () => `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const POS_SCAN_SESSION_TTL_MS = 15 * 60 * 1000;
const posScanSessions = new Map();

const makeScanSessionId = () => crypto.randomBytes(12).toString("hex");
const makeScanSessionToken = () => crypto.randomBytes(24).toString("hex");

const cleanupScanSessions = () => {
  const now = Date.now();
  for (const [id, session] of posScanSessions.entries()) {
    if (!session || session.expiresAt <= now) {
      posScanSessions.delete(id);
    }
  }
};

const getActiveScanSession = (sessionId) => {
  cleanupScanSessions();
  const session = posScanSessions.get(sessionId);
  if (!session || session.expiresAt <= Date.now()) return null;
  return session;
};

const serializeScanSession = (session) => ({
  id: session.id,
  expiresAt: new Date(session.expiresAt).toISOString(),
  scanCount: session.scanCount || 0,
  lastScan: session.lastScan || null,
});

const createPosScanSession = async (req, res, next) => {
  try {
    cleanupScanSessions();

    const session = {
      id: makeScanSessionId(),
      token: makeScanSessionToken(),
      companyId: req.user.companyId,
      createdById: req.user.id,
      createdAt: Date.now(),
      expiresAt: Date.now() + POS_SCAN_SESSION_TTL_MS,
      scanCount: 0,
      lastScan: null,
    };

    posScanSessions.set(session.id, session);

    return res.status(201).json({
      success: true,
      message: "POS phone scanner session created successfully",
      data: {
        session: {
          ...serializeScanSession(session),
          token: session.token,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPosScanSession = async (req, res, next) => {
  try {
    const session = getActiveScanSession(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ success: false, message: "Scanner session expired or not found" });
    }

    if (session.companyId !== req.user.companyId) {
      return res.status(403).json({ success: false, message: "Forbidden scanner session" });
    }

    return res.status(200).json({
      success: true,
      message: "POS phone scanner session fetched successfully",
      data: { session: serializeScanSession(session) },
    });
  } catch (error) {
    next(error);
  }
};

const closePosScanSession = async (req, res, next) => {
  try {
    const session = getActiveScanSession(req.params.sessionId);

    if (session && session.companyId !== req.user.companyId) {
      return res.status(403).json({ success: false, message: "Forbidden scanner session" });
    }

    posScanSessions.delete(req.params.sessionId);

    return res.status(200).json({
      success: true,
      message: "POS phone scanner session closed successfully",
    });
  } catch (error) {
    next(error);
  }
};

const submitPosRemoteScan = async (req, res, next) => {
  try {
    const { token, code } = req.body || {};
    const session = getActiveScanSession(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ success: false, message: "Scanner session expired or not found" });
    }

    if (!token || token !== session.token) {
      return res.status(403).json({ success: false, message: "Invalid scanner token" });
    }

    const normalizedCode = String(code || "").trim();
    if (!normalizedCode) {
      return res.status(400).json({ success: false, message: "Scanned code is required" });
    }

    const scan = {
      id: crypto.randomBytes(12).toString("hex"),
      code: normalizedCode,
      createdAt: new Date().toISOString(),
    };

    session.scanCount = Number(session.scanCount || 0) + 1;
    session.lastScan = scan;
    session.expiresAt = Date.now() + POS_SCAN_SESSION_TTL_MS;
    posScanSessions.set(session.id, session);

    return res.status(201).json({
      success: true,
      message: "Scan sent to POS successfully",
      data: { scan },
    });
  } catch (error) {
    next(error);
  }
};


const getPosOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [categories, customers, stores, warehouses, todaySales, totalOrders, lowStockCount, lastSale] =
      await Promise.all([
        prisma.category.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          include: {
            _count: { select: { products: true } },
            products: {
              where: { status: true },
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { image: true, name: true },
            },
          },
        }),
        prisma.customer.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
        }),
        prisma.store.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
        }),
        prisma.warehouse.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
        }),
        prisma.sale.aggregate({
          where: { companyId, createdAt: { gte: todayStart, lte: todayEnd } },
          _sum: { grandTotal: true },
        }),
        prisma.sale.count({ where: { companyId } }),
        prisma.product.count({
          where: {
            companyId,
            status: true,
            quantity: { lte: 10 },
          },
        }),
        prisma.sale.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
          include: { customer: true },
        }),
      ]);

    return res.status(200).json({
      success: true,
      message: "POS options fetched successfully",
      data: {
        categories,
        customers,
        stores,
        warehouses,
        summary: {
          todaySales: toNumber(todaySales._sum.grandTotal),
          totalOrders,
          lowStockCount,
          lastCustomer: lastSale?.customer?.name || "Walk-in Customer",
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPosProducts = async (req, res, next) => {
  try {
    const { search, categoryId, storeId, warehouseId, limit = 100 } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      quantity: { gt: 0 },
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(storeId && storeId !== "all" && { storeId }),
      ...(warehouseId && warehouseId !== "all" && { warehouseId }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const products = await prisma.product.findMany({
      where,
      take: Number(limit),
      orderBy: { createdAt: "desc" },
      include: PRODUCT_INCLUDE,
    });

    return res.status(200).json({
      success: true,
      message: "POS products fetched successfully",
      data: { products },
    });
  } catch (error) {
    next(error);
  }
};

const createPosOrder = async (req, res, next) => {
  try {
    const {
      customerId,
      storeId,
      warehouseId,
      status = "COMPLETED",
      paymentMethod = "CASH",
      paidAmount,
      splitPayments = [],
      discount = 0,
      tax = 0,
      shipping = 0,
      items = [],
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required",
      });
    }

    const allowedStatuses = ["DRAFT", "HOLD", "COMPLETED", "VOID", "CANCELLED", "RETURNED"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid POS order status" });
    }

    const allowedPaymentMethods = [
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
    ];

    if (paymentMethod && !allowedPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: "Invalid payment method" });
    }

    const normalizedSplitPayments = Array.isArray(splitPayments)
      ? splitPayments
          .map((item) => ({
            paymentMethod: item.paymentMethod || item.method,
            amount: Number(item.amount || 0),
            referenceNo: item.referenceNo || null,
          }))
          .filter((item) => item.paymentMethod && item.amount > 0)
      : [];

    for (const payment of normalizedSplitPayments) {
      if (!allowedPaymentMethods.includes(payment.paymentMethod) || payment.paymentMethod === "MULTIPLE") {
        return res.status(400).json({ success: false, message: "Invalid split payment method" });
      }
    }

    const productIds = items.map((item) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, companyId: req.user.companyId, status: true },
    });

    const productMap = new Map(products.map((product) => [product.id, product]));

    for (const item of items) {
      const product = productMap.get(item.productId);
      const requestedQty = Number(item.quantity || 0);

      if (!product) {
        return res.status(404).json({ success: false, message: "Product not found" });
      }

      if (requestedQty <= 0) {
        return res.status(400).json({ success: false, message: `Invalid quantity for ${product.name}` });
      }

      if (status === "COMPLETED" && Number(product.quantity || 0) < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `${product.name} has only ${product.quantity} stock available`,
        });
      }
    }

    const saleItems = items.map((item) => {
      const product = productMap.get(item.productId);
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price ?? product.price ?? 0);
      return {
        productId: product.id,
        batchNo: item.batchNo || null,
        quantity,
        price,
        subtotal: quantity * price,
      };
    });

    const subtotal = saleItems.reduce((sum, item) => sum + item.subtotal, 0);
    const discountValue = Number(discount || 0);
    const taxValue = Number(tax || 0);
    const shippingValue = Number(shipping || 0);
    const grandTotal = subtotal + taxValue + shippingValue - discountValue;
    const splitPaidAmount = normalizedSplitPayments.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );
    const finalPaidAmount =
      normalizedSplitPayments.length > 0
        ? splitPaidAmount
        : paidAmount !== undefined && paidAmount !== null
        ? Number(paidAmount || 0)
        : status === "COMPLETED"
        ? grandTotal
        : 0;
    const dueAmount = Math.max(grandTotal - finalPaidAmount, 0);
    const paymentRows =
      status === "COMPLETED"
        ? normalizedSplitPayments.length > 0
          ? normalizedSplitPayments.map((item) => ({
              companyId: req.user.companyId,
              paymentMethod: item.paymentMethod,
              amount: item.amount,
              referenceNo: item.referenceNo || makeTransactionNo(),
              status: dueAmount > 0 ? "PARTIAL" : "PAID",
            }))
          : [
              {
                companyId: req.user.companyId,
                paymentMethod,
                amount: finalPaidAmount,
                referenceNo: makeTransactionNo(),
                status: dueAmount > 0 ? "PARTIAL" : "PAID",
              },
            ]
        : [];

    const sale = await prisma.$transaction(async (tx) => {
      const createdSale = await tx.sale.create({
        data: {
          companyId: req.user.companyId,
          storeId: storeId || null,
          warehouseId: warehouseId || null,
          customerId: customerId || null,
          invoiceNo: makeInvoiceNo(),
          transactionNo: makeTransactionNo(),
          status,
          subtotal,
          tax: taxValue,
          shipping: shippingValue,
          discount: discountValue,
          grandTotal,
          paidAmount: finalPaidAmount,
          dueAmount,
          createdById: req.user.id,
          items: {
            create: saleItems.map((item) => ({
              productId: item.productId,
              batchNo: item.batchNo,
              quantity: item.quantity,
              price: item.price,
              subtotal: item.subtotal,
            })),
          },
          payments:
            paymentRows.length > 0
              ? {
                  create: paymentRows,
                }
              : undefined,
        },
        include: {
          customer: true,
          store: true,
          warehouse: true,
          items: { include: { product: true } },
          payments: true,
        },
      });

      if (status === "COMPLETED") {
        for (const item of saleItems) {
          await tx.product.update({
            where: { id: item.productId },
            data: { quantity: { decrement: item.quantity } },
          });

          await tx.stockMovement.create({
            data: {
              companyId: req.user.companyId,
              productId: item.productId,
              warehouseId: warehouseId || null,
              storeId: storeId || null,
              type: "SALE",
              quantity: item.quantity,
              referenceNo: createdSale.invoiceNo,
              note: "POS sale completed",
              createdById: req.user.id,
            },
          });
        }
      }

      return createdSale;
    });

    return res.status(201).json({
      success: true,
      message: status === "COMPLETED" ? "POS order completed successfully" : "POS order saved successfully",
      data: { sale },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPosOptions,
  getPosProducts,
  createPosOrder,
  createPosScanSession,
  getPosScanSession,
  closePosScanSession,
  submitPosRemoteScan,
};
