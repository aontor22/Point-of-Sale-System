const crypto = require("crypto");
const prisma = require("../../config/prisma");
const { canUseScanSession } = require("./scan-session-access");
const {
  loadAuthoritativeSaleItems,
  resolvePromotionPricing,
  roundMoney,
} = require("./pos.promotions");
const {
  evaluateBusinessHours,
  getPosRuntimePolicy,
  isPaymentMethodEnabled,
} = require("../../utils/settingsPolicy");
const { scheduleCompanyWebhook } = require("../../utils/webhook");
const {
  getCompanySubscriptionAccess,
  isFeatureAllowed,
} = require("../../utils/subscriptionPolicy");
const {
  normalizeConfiguredCustomFields,
} = require("../../utils/customFields");

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true } },
  unit: { select: { id: true, name: true, shortName: true } },
  brand: { select: { id: true, name: true } },
  store: { select: { id: true, name: true } },
  warehouse: { select: { id: true, name: true } },
};

const SALE_INCLUDE = {
  customer: true,
  store: true,
  warehouse: true,
  items: { include: { product: true, productBatch: true } },
  payments: true,
  coupon: true,
  appliedDiscount: true,
  giftCard: true,
};

const toNumber = (value) => Number(value || 0);

const normalizeDocumentPrefix = (value, fallback) =>
  String(value || fallback)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "")
    .slice(0, 16) || fallback;

const makeInvoiceNo = (prefix = "INV") =>
  `${normalizeDocumentPrefix(prefix, "INV")}-${Date.now()}`;
const makeTransactionNo = (prefix = "RCPT") =>
  `${normalizeDocumentPrefix(prefix, "RCPT")}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;


const allocateFifoBatches = async (tx, { companyId, productId, quantity, warehouseId, storeId, requestedBatchId }) => {
  const qty = Number(quantity || 0);
  if (qty <= 0) return { allocations: [], remainder: 0 };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const where = {
    companyId,
    productId,
    status: true,
    quantity: { gt: 0 },
    OR: [{ expiryDate: null }, { expiryDate: { gte: today } }],
    ...(warehouseId && { warehouseId }),
    ...(storeId && { storeId }),
    ...(requestedBatchId && { id: requestedBatchId }),
  };

  const batches = await tx.productBatch.findMany({
    where,
    orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
  });

  let remaining = qty;
  const allocations = [];

  for (const batch of batches) {
    if (remaining <= 0) break;
    const available = Number(batch.quantity || 0);
    if (available <= 0) continue;
    const take = Math.min(available, remaining);
    allocations.push({ batch, quantity: take });
    remaining -= take;
  }

  return { allocations, remainder: remaining };
};

const POS_SCAN_SESSION_TTL_MS = 60 * 60 * 1000;
const MAX_REMOTE_SCAN_CODE_LENGTH = 256;

// PosScanSession is migration-managed. Runtime application users no longer need
// schema-creation privileges just to use the scanner feature.
const ensurePosScanSessionTable = async () => {};

const makeScanSessionId = () => crypto.randomBytes(12).toString("hex");
const makeScanSessionToken = () => crypto.randomBytes(24).toString("hex");
const hashScanSessionToken = (token) =>
  crypto.createHash("sha256").update(String(token || ""), "utf8").digest("hex");

const secureTokenMatches = (providedToken, storedToken) => {
  const provided = String(providedToken || "");
  const stored = String(storedToken || "");
  if (!provided || !stored) return false;

  // New sessions store a SHA-256 token digest. Plaintext comparison remains for
  // legacy sessions created shortly before deployment, and still uses a
  // constant-time comparison to avoid a token oracle.
  const candidate = /^[a-f0-9]{64}$/i.test(stored)
    ? hashScanSessionToken(provided)
    : provided;
  const left = Buffer.from(candidate, "utf8");
  const right = Buffer.from(stored, "utf8");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const cleanupScanSessions = async () => {
  await ensurePosScanSessionTable();
  await prisma.posScanSession.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
};

const normalizeScanSessionRow = (row) => {
  if (!row) return null;

  return {
    id: row.id,
    token: row.token,
    companyId: row.companyId,
    createdById: row.createdById,
    creatorAuthVersion: row.creatorAuthVersion,
    scanCount: Number(row.scanCount || 0),
    lastScanId: row.lastScanId,
    lastScanCode: row.lastScanCode,
    lastScanCreatedAt: row.lastScanCreatedAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

const getActiveScanSession = async (sessionId) => {
  await cleanupScanSessions();

  const session = await prisma.posScanSession.findFirst({
    where: {
      id: String(sessionId || ""),
      expiresAt: { gt: new Date() },
    },
  });

  return normalizeScanSessionRow(session);
};

const setScanNoStoreHeaders = (res) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
};

const serializeScanSession = (session) => ({
  id: session.id,
  expiresAt: new Date(session.expiresAt).toISOString(),
  scanCount: Number(session.scanCount || 0),
  lastScan: session.lastScanId
    ? {
        id: session.lastScanId,
        code: session.lastScanCode,
        createdAt: session.lastScanCreatedAt
          ? new Date(session.lastScanCreatedAt).toISOString()
          : new Date().toISOString(),
      }
    : null,
});

const createPosScanSession = async (req, res, next) => {
  try {
    const binding = { companyId: req.user.companyId, createdById: req.user.id, creatorAuthVersion: req.user.authVersion };
    if (!canUseScanSession(binding, req.user)) {
      return res.status(403).json({ success: false, message: "Scanner requires an active company account" });
    }
    const expectedOwner = req.body?.expectedOwner;
    if (expectedOwner !== undefined && (!expectedOwner || expectedOwner.companyId !== binding.companyId || expectedOwner.userId !== binding.createdById)) {
      return res.status(409).json({ success: false, message: "POS account changed; reopen scanner" });
    }
    // Auth middleware already enforces tenant subscriptions. Recheck here so
    // SUPER_ADMIN or a session created around a subscription change cannot
    // produce a phone-scanner link that the public scan endpoint will reject.
    const subscription = req.subscription || await getCompanySubscriptionAccess(req.user.companyId);
    if (!subscription.allowed) {
      return res.status(402).json({
        success: false,
        code: subscription.code,
        message: subscription.message,
        data: { subscription },
      });
    }
    if (!isFeatureAllowed(subscription, "pos")) {
      return res.status(403).json({
        success: false,
        code: "PLAN_FEATURE_UNAVAILABLE",
        message: "POS is not included in the current subscription plan.",
        data: { requiredFeature: "pos", subscription },
      });
    }

    const runtimePolicy = await getPosRuntimePolicy(req.user.companyId);
    if (!runtimePolicy.mobile.cameraScanner) {
      return res.status(403).json({
        success: false,
        message: "Camera scanner is disabled in mobile settings",
      });
    }

    await cleanupScanSessions();

    const sessionId = makeScanSessionId();
    const token = makeScanSessionToken();
    const expiresAt = new Date(Date.now() + POS_SCAN_SESSION_TTL_MS);

    const session = normalizeScanSessionRow(
      await prisma.posScanSession.create({
        data: {
          id: sessionId,
          token: hashScanSessionToken(token),
          companyId: req.user.companyId || null,
          createdById: binding.createdById,
          creatorAuthVersion: binding.creatorAuthVersion,
          scanCount: 0,
          expiresAt,
        },
      })
    );

    setScanNoStoreHeaders(res);

    return res.status(201).json({
      success: true,
      message: "POS phone scanner session created successfully",
      data: {
        session: {
          ...serializeScanSession(session),
          token,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPosScanSession = async (req, res, next) => {
  try {
    const session = await getActiveScanSession(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ success: false, message: "Scanner session expired or not found" });
    }

    if (!canUseScanSession(session, req.user)) {
      return res.status(403).json({ success: false, message: "Forbidden scanner session" });
    }

    const subscription = req.subscription || await getCompanySubscriptionAccess(session.companyId);
    if (!subscription.allowed) {
      return res.status(402).json({
        success: false,
        code: subscription.code,
        message: subscription.message,
        data: { subscription },
      });
    }
    if (!isFeatureAllowed(subscription, "pos")) {
      return res.status(403).json({
        success: false,
        code: "PLAN_FEATURE_UNAVAILABLE",
        message: "POS is not included in the current subscription plan.",
        data: { requiredFeature: "pos", subscription },
      });
    }

    const runtimePolicy = await getPosRuntimePolicy(session.companyId);
    if (!runtimePolicy.mobile.cameraScanner) {
      return res.status(403).json({
        success: false,
        message: "Camera scanner is disabled in mobile settings",
      });
    }

    setScanNoStoreHeaders(res);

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
    const session = await getActiveScanSession(req.params.sessionId);

    if (session && !canUseScanSession(session, req.user)) {
      return res.status(403).json({ success: false, message: "Forbidden scanner session" });
    }

    // Do not delete the session immediately. In production/SPAs the scanner modal can
    // re-render or reconnect while the phone page is still open. Let TTL cleanup handle it
    // so repeated phone scans keep working during the same POS scanner session.
    setScanNoStoreHeaders(res);

    return res.status(200).json({
      success: true,
      message: "POS phone scanner session kept active until expiry",
    });
  } catch (error) {
    next(error);
  }
};

const submitPosRemoteScan = async (req, res, next) => {
  try {
    const { token, code } = req.body || {};
    const session = await getActiveScanSession(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ success: false, message: "Scanner session expired or not found" });
    }

    if (!secureTokenMatches(token, session.token)) {
      return res.status(403).json({ success: false, message: "Invalid scanner token" });
    }

    const creator = session.createdById ? await prisma.user.findUnique({
      where: { id: session.createdById },
      select: {
        id: true, companyId: true, authVersion: true, status: true, roleType: true,
        company: { select: { status: true } },
        role: { select: { status: true, companyId: true, permissions: { select: { permission: { select: { key: true } } } } } },
      },
    }) : null;
    if (!canUseScanSession(session, creator)) {
      return res.status(403).json({ success: false, message: "Scanner session authorization changed; pair again" });
    }

    const subscription = await getCompanySubscriptionAccess(session.companyId);
    if (!subscription.allowed) {
      return res.status(402).json({
        success: false,
        code: subscription.code,
        message: subscription.message,
        data: { subscription },
      });
    }
    if (!isFeatureAllowed(subscription, "pos")) {
      return res.status(403).json({
        success: false,
        code: "PLAN_FEATURE_UNAVAILABLE",
        message: "POS is not included in the current subscription plan.",
        data: { requiredFeature: "pos", subscription },
      });
    }

    const runtimePolicy = await getPosRuntimePolicy(session.companyId);
    if (!runtimePolicy.mobile.cameraScanner) {
      return res.status(403).json({
        success: false,
        message: "Camera scanner is disabled in mobile settings",
      });
    }

    const normalizedCode = String(code || "").trim();
    if (!normalizedCode) {
      return res.status(400).json({ success: false, message: "Scanned code is required" });
    }
    if (normalizedCode.length > MAX_REMOTE_SCAN_CODE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Scanned code must be ${MAX_REMOTE_SCAN_CODE_LENGTH} characters or fewer`,
      });
    }

    const scan = {
      id: crypto.randomBytes(12).toString("hex"),
      code: normalizedCode,
      createdAt: new Date().toISOString(),
    };

    const expiresAt = new Date(Date.now() + POS_SCAN_SESSION_TTL_MS);

    // Recheck the creator version and expiry at the write, not only at the initial read.
    const saved = await prisma.posScanSession.updateMany({
      where: {
        id: session.id, companyId: session.companyId, createdById: session.createdById,
        creatorAuthVersion: session.creatorAuthVersion, token: session.token,
        expiresAt: { gt: new Date() },
        createdBy: { is: { id: session.createdById, companyId: session.companyId, status: "ACTIVE", authVersion: session.creatorAuthVersion, company: { is: { status: true } } } },
      },
      data: {
        scanCount: { increment: 1 },
        lastScanId: scan.id,
        lastScanCode: scan.code,
        lastScanCreatedAt: new Date(scan.createdAt),
        expiresAt,
      },
    });
    if (saved.count !== 1) {
      return res.status(403).json({ success: false, message: "Scanner session authorization changed; pair again" });
    }

    setScanNoStoreHeaders(res);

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
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const companyId = req.user.companyId;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [categories, customers, stores, warehouses, discounts, todaySales, totalOrders, lowStockCount, lastSale, runtimeSettings] =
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
          select: { id: true, name: true, phone: true, email: true },
        }),
        prisma.store.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
        prisma.warehouse.findMany({
          where: { companyId, status: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
        prisma.discount.findMany({
          where: {
            companyId,
            status: true,
            AND: [
              { OR: [{ startDate: null }, { startDate: { lte: todayEnd } }] },
              { OR: [{ expiryDate: null }, { expiryDate: { gte: todayStart } }] },
            ],
          },
          orderBy: { name: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            discountType: true,
            discountValue: true,
            appliesTo: true,
            categoryId: true,
            productId: true,
            category: { select: { name: true } },
            product: { select: { name: true } },
            startDate: true,
            expiryDate: true,
          },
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
          select: { customer: { select: { name: true } } },
        }),
        getPosRuntimePolicy(companyId),
      ]);

    return res.status(200).json({
      success: true,
      message: "POS options fetched successfully",
      data: {
        categories,
        customers,
        stores,
        warehouses,
        discounts,
        runtimeSettings,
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

    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 100);

    const products = await prisma.product.findMany({
      where,
      take: safeLimit,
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

const previewPosPromotions = async (req, res, next) => {
  try {
    const runtimePolicy = await getPosRuntimePolicy(req.user.companyId);
    if (
      !runtimePolicy.pos.allowDiscountAtPos &&
      (req.body?.couponCode || req.body?.discountId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Discounts are disabled in POS settings",
      });
    }

    const { saleItems, productMap } = await loadAuthoritativeSaleItems(prisma, {
      companyId: req.user.companyId,
      items: req.body?.items,
      requireStock: true,
    });
    const pricing = await resolvePromotionPricing(prisma, {
      companyId: req.user.companyId,
      saleItems,
      productMap,
      couponCode: req.body?.couponCode,
      discountId: req.body?.discountId,
      giftCardNo: req.body?.giftCardNo,
      giftCardAmount: req.body?.giftCardAmount,
      taxSettings: runtimePolicy.tax,
    });

    return res.status(200).json({
      success: true,
      message: "POS promotions validated successfully",
      data: {
        pricing: {
          subtotal: pricing.subtotal,
          tax: pricing.tax,
          taxRate: pricing.taxRate,
          taxName: pricing.taxName,
          taxInclusive: pricing.taxInclusive,
          shipping: pricing.shipping,
          discount: pricing.discount,
          grandTotal: pricing.grandTotal,
          giftCardAmount: pricing.giftCardAmount,
          remainingPayable: pricing.remainingPayable,
          promotionLabel: pricing.promotionLabel,
          coupon: pricing.coupon
            ? { id: pricing.coupon.id, code: pricing.coupon.code, name: pricing.coupon.name }
            : null,
          configuredDiscount: pricing.configuredDiscount
            ? { id: pricing.configuredDiscount.id, code: pricing.configuredDiscount.code, name: pricing.configuredDiscount.name }
            : null,
          giftCard: pricing.giftCard
            ? {
                id: pricing.giftCard.id,
                cardNo: pricing.giftCard.cardNo,
                holderName: pricing.giftCard.holderName,
                balance: Number(pricing.giftCard.balance || 0),
              }
            : null,
        },
      },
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
      couponCode,
      discountId,
      giftCardNo,
      giftCardAmount,
      items = [],
      clientOrderId,
      expectedOwner,
      customFields,
    } = req.body;

    // Bind upgraded clients to the account that composed the order, never to a supplied identity.
    if (expectedOwner !== undefined) {
      if (!expectedOwner || typeof expectedOwner !== "object" || Array.isArray(expectedOwner) || Object.keys(expectedOwner).length !== 2 || typeof expectedOwner.companyId !== "string" || !expectedOwner.companyId.trim() || typeof expectedOwner.userId !== "string" || !expectedOwner.userId.trim()) {
        return res.status(400).json({ success: false, message: "Invalid POS order owner" });
      }
      if (expectedOwner.companyId !== req.user.companyId || expectedOwner.userId !== req.user.id) {
        return res.status(409).json({ success: false, message: "POS account changed; order not submitted" });
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required",
      });
    }

    const runtimePolicy = await getPosRuntimePolicy(req.user.companyId);

    const allowedStatuses = ["DRAFT", "HOLD", "COMPLETED", "VOID", "CANCELLED", "RETURNED"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid POS order status" });
    }

    if (status === "HOLD" && !runtimePolicy.pos.allowHoldBill) {
      return res.status(403).json({
        success: false,
        message: "Hold bill is disabled in POS settings",
      });
    }

    if (
      status === "COMPLETED" &&
      runtimePolicy.pos.requireCustomerForSale &&
      !customerId
    ) {
      return res.status(400).json({
        success: false,
        message: "Customer is required for this sale",
      });
    }

    if (
      !runtimePolicy.pos.allowDiscountAtPos &&
      (couponCode || discountId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Discounts are disabled in POS settings",
      });
    }

    if (status === "COMPLETED") {
      const hoursState = evaluateBusinessHours({
        businessHours: runtimePolicy.businessHours,
        localization: runtimePolicy.localization,
      });

      if (!hoursState.allowed) {
        const message =
          hoursState.reason === "weekly-holiday"
            ? `Sales are disabled on the configured weekly holiday (${runtimePolicy.businessHours.weeklyHoliday})`
            : "Store is closed. Sales are not allowed outside configured business hours";
        return res.status(403).json({
          success: false,
          code: "OUTSIDE_BUSINESS_HOURS",
          message,
        });
      }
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
    ];

    if (paymentMethod && paymentMethod !== "MULTIPLE" && !allowedPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: "Invalid payment method" });
    }

    const normalizedClientOrderId = String(clientOrderId || "").trim();

    if (normalizedClientOrderId) {
      const existingSale = await prisma.sale.findFirst({
        where: {
          companyId: req.user.companyId,
          clientOrderId: normalizedClientOrderId,
        },
        include: SALE_INCLUDE,
      });

      if (existingSale) {
        if (expectedOwner !== undefined && existingSale.createdById !== req.user.id) {
          return res.status(409).json({ success: false, message: "POS order belongs to a different account" });
        }
        return res.status(200).json({
          success: true,
          message: "POS order already synced",
          data: { sale: existingSale },
        });
      }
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
      if (!allowedPaymentMethods.includes(payment.paymentMethod)) {
        return res.status(400).json({ success: false, message: "Invalid split payment method" });
      }
      if (
        status === "COMPLETED" &&
        !isPaymentMethodEnabled(payment.paymentMethod, runtimePolicy.paymentMethods)
      ) {
        return res.status(403).json({
          success: false,
          message: `${payment.paymentMethod} payment is disabled in settings`,
        });
      }
    }

    if (paymentMethod === "MULTIPLE" && normalizedSplitPayments.length === 0) {
      return res.status(400).json({ success: false, message: "Split payments are required" });
    }

    const { saleItems, productMap } = await loadAuthoritativeSaleItems(prisma, {
      companyId: req.user.companyId,
      items,
      requireStock: status === "COMPLETED",
    });
    const pricing = await resolvePromotionPricing(prisma, {
      companyId: req.user.companyId,
      saleItems,
      productMap,
      couponCode,
      discountId,
      giftCardNo,
      giftCardAmount,
      taxSettings: runtimePolicy.tax,
    });

    const {
      subtotal,
      tax: taxValue,
      shipping: shippingValue,
      discount: discountValue,
      grandTotal,
    } = pricing;
    const effectiveGiftCardAmount = status === "COMPLETED" ? pricing.giftCardAmount : 0;
    const splitPaidAmount = normalizedSplitPayments.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );
    const regularPaidAmount =
      normalizedSplitPayments.length > 0
        ? splitPaidAmount
        : paidAmount !== undefined && paidAmount !== null
        ? Number(paidAmount || 0)
        : status === "COMPLETED"
        ? pricing.remainingPayable
        : 0;

    if (!Number.isFinite(regularPaidAmount) || regularPaidAmount < 0) {
      return res.status(400).json({ success: false, message: "Paid amount is invalid" });
    }
    if (roundMoney(regularPaidAmount) > pricing.remainingPayable) {
      return res.status(400).json({
        success: false,
        message: "Paid amount cannot exceed the remaining payable amount",
      });
    }

    if (
      status === "COMPLETED" &&
      regularPaidAmount > 0 &&
      normalizedSplitPayments.length === 0 &&
      !isPaymentMethodEnabled(paymentMethod, runtimePolicy.paymentMethods)
    ) {
      return res.status(403).json({
        success: false,
        message: `${paymentMethod} payment is disabled in settings`,
      });
    }

    const finalPaidAmount = roundMoney(effectiveGiftCardAmount + regularPaidAmount);
    const dueAmount = roundMoney(Math.max(grandTotal - finalPaidAmount, 0));
    const dueDate =
      status === "COMPLETED" && dueAmount > 0
        ? new Date(
            Date.now() +
              runtimePolicy.invoicePayment.paymentDueDays * 24 * 60 * 60 * 1000
          )
        : null;
    const paymentStatus = dueAmount > 0 ? "PARTIAL" : "PAID";
    const paymentRows = [];

    if (status === "COMPLETED" && effectiveGiftCardAmount > 0) {
      paymentRows.push({
        companyId: req.user.companyId,
        paymentMethod: "GIFT_CARD",
        amount: effectiveGiftCardAmount,
        referenceNo: pricing.giftCard.cardNo,
        status: paymentStatus,
      });
    }

    if (status === "COMPLETED" && normalizedSplitPayments.length > 0) {
      paymentRows.push(
        ...normalizedSplitPayments.map((item) => ({
          companyId: req.user.companyId,
          paymentMethod: item.paymentMethod,
          amount: roundMoney(item.amount),
          referenceNo:
            item.referenceNo ||
            makeTransactionNo(runtimePolicy.invoiceReceipt.receiptPrefix),
          status: paymentStatus,
        }))
      );
    } else if (status === "COMPLETED" && regularPaidAmount > 0) {
      paymentRows.push({
        companyId: req.user.companyId,
        paymentMethod,
        amount: roundMoney(regularPaidAmount),
        referenceNo: makeTransactionNo(runtimePolicy.invoiceReceipt.receiptPrefix),
        status: paymentStatus,
      });
    }

    const sale = await prisma.$transaction(async (tx) => {
      if (status === "COMPLETED" && pricing.coupon) {
        const couponUpdate = await tx.coupon.updateMany({
          where: {
            id: pricing.coupon.id,
            companyId: req.user.companyId,
            status: true,
            OR: [
              { usageLimit: 0 },
              { usedCount: { lt: Number(pricing.coupon.usageLimit || 0) } },
            ],
          },
          data: { usedCount: { increment: 1 } },
        });

        if (couponUpdate.count !== 1) {
          const couponError = new Error("Coupon usage limit was reached. Please refresh and try again.");
          couponError.statusCode = 409;
          throw couponError;
        }
      }

      if (status === "COMPLETED" && effectiveGiftCardAmount > 0) {
        const giftCardUpdate = await tx.giftCard.updateMany({
          where: {
            id: pricing.giftCard.id,
            companyId: req.user.companyId,
            status: true,
            balance: { gte: effectiveGiftCardAmount },
          },
          data: { balance: { decrement: effectiveGiftCardAmount } },
        });

        if (giftCardUpdate.count !== 1) {
          const giftCardError = new Error("Gift card balance changed. Please refresh and try again.");
          giftCardError.statusCode = 409;
          throw giftCardError;
        }

        await tx.giftCard.updateMany({
          where: { id: pricing.giftCard.id, balance: { lte: 0 } },
          data: { status: false },
        });
      }

      const createdSale = await tx.sale.create({
        data: {
          companyId: req.user.companyId,
          storeId: storeId || null,
          warehouseId: warehouseId || null,
          customerId: customerId || null,
          invoiceNo: makeInvoiceNo(runtimePolicy.invoiceReceipt.invoicePrefix),
          transactionNo: makeTransactionNo(runtimePolicy.invoiceReceipt.receiptPrefix),
          clientOrderId: normalizedClientOrderId || null,
          couponId: pricing.coupon?.id || null,
          discountId: pricing.configuredDiscount?.id || null,
          giftCardId: effectiveGiftCardAmount > 0 ? pricing.giftCard?.id : null,
          couponCode: pricing.coupon?.code || null,
          discountName: pricing.configuredDiscount?.name || null,
          giftCardNo: effectiveGiftCardAmount > 0 ? pricing.giftCard?.cardNo : null,
          giftCardAmount: effectiveGiftCardAmount,
          status,
          subtotal,
          tax: taxValue,
          shipping: shippingValue,
          discount: discountValue,
          grandTotal,
          paidAmount: finalPaidAmount,
          dueAmount,
          dueDate,
          customFields: normalizeConfiguredCustomFields(customFields, {
            enabled: runtimePolicy.customFields.enableCustomFields,
            label: runtimePolicy.customFields.invoiceCustomField,
            entityName: "invoice",
          }),
          createdById: req.user.id,
          payments:
            paymentRows.length > 0
              ? {
                  create: paymentRows,
                }
              : undefined,
        },
      });

      for (const item of saleItems) {
        if (status !== "COMPLETED") {
          await tx.saleItem.create({
            data: {
              saleId: createdSale.id,
              productId: item.productId,
              batchNo: item.batchNo,
              quantity: item.quantity,
              price: item.price,
              subtotal: item.subtotal,
            },
          });
          continue;
        }

        const { allocations, remainder } = await allocateFifoBatches(tx, {
          companyId: req.user.companyId,
          productId: item.productId,
          quantity: item.quantity,
          warehouseId: warehouseId || null,
          storeId: storeId || null,
          requestedBatchId: item.productBatchId || null,
        });

        for (const allocation of allocations) {
          const batchUpdate = await tx.productBatch.updateMany({
            where: {
              id: allocation.batch.id,
              companyId: req.user.companyId,
              quantity: { gte: allocation.quantity },
            },
            data: { quantity: { decrement: allocation.quantity } },
          });

          if (batchUpdate.count !== 1) {
            const stockError = new Error(
              `Stock changed while selling ${productMap.get(item.productId)?.name || "product"}. Please refresh and try again.`
            );
            stockError.statusCode = 409;
            throw stockError;
          }

          await tx.saleItem.create({
            data: {
              saleId: createdSale.id,
              productId: item.productId,
              productBatchId: allocation.batch.id,
              batchNo: allocation.batch.batchNo,
              quantity: allocation.quantity,
              price: item.price,
              subtotal: allocation.quantity * item.price,
            },
          });

          await tx.stockMovement.create({
            data: {
              companyId: req.user.companyId,
              productId: item.productId,
              productBatchId: allocation.batch.id,
              warehouseId: warehouseId || allocation.batch.warehouseId || null,
              storeId: storeId || allocation.batch.storeId || null,
              type: "SALE",
              quantity: allocation.quantity,
              referenceNo: createdSale.invoiceNo,
              note: `POS sale completed from batch ${allocation.batch.batchNo}`,
              createdById: req.user.id,
            },
          });
        }

        if (remainder > 0) {
          await tx.saleItem.create({
            data: {
              saleId: createdSale.id,
              productId: item.productId,
              batchNo: item.batchNo,
              quantity: remainder,
              price: item.price,
              subtotal: remainder * item.price,
            },
          });

          await tx.stockMovement.create({
            data: {
              companyId: req.user.companyId,
              productId: item.productId,
              warehouseId: warehouseId || null,
              storeId: storeId || null,
              type: "SALE",
              quantity: remainder,
              referenceNo: createdSale.invoiceNo,
              note: "POS sale completed from unbatched stock",
              createdById: req.user.id,
            },
          });
        }

        const productUpdate = await tx.product.updateMany({
          where: {
            id: item.productId,
            companyId: req.user.companyId,
            quantity: { gte: item.quantity },
          },
          data: { quantity: { decrement: item.quantity } },
        });

        if (productUpdate.count !== 1) {
          const stockError = new Error(
            `Stock changed while selling ${productMap.get(item.productId)?.name || "product"}. Please refresh and try again.`
          );
          stockError.statusCode = 409;
          throw stockError;
        }
      }

      return tx.sale.findUnique({
        where: { id: createdSale.id },
        include: SALE_INCLUDE,
      });
    });

    scheduleCompanyWebhook({
      companyId: req.user.companyId,
      event: "sale.created",
      data: {
        id: sale.id,
        invoiceNo: sale.invoiceNo,
        transactionNo: sale.transactionNo,
        status: sale.status,
        customerId: sale.customerId,
        subtotal: Number(sale.subtotal || 0),
        tax: Number(sale.tax || 0),
        discount: Number(sale.discount || 0),
        grandTotal: Number(sale.grandTotal || 0),
        paidAmount: Number(sale.paidAmount || 0),
        dueAmount: Number(sale.dueAmount || 0),
        createdAt: sale.createdAt,
        items: (sale.items || []).map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: Number(item.price || 0),
        })),
      },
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
  previewPosPromotions,
  createPosOrder,
  createPosScanSession,
  getPosScanSession,
  closePosScanSession,
  submitPosRemoteScan,
};
