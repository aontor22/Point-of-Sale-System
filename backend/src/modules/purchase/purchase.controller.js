const prisma = require("../../config/prisma");
const { hasPermission } = require("../../middleware/permission.middleware");
const { purchaseOrderOptions, purchaseReturnOptions } = require("./purchase-options.service");
const {
  completePurchaseReturn: completePurchaseReturnOperation,
} = require("./purchaseReturn.service");
const accounting = require("../finance/accounting.service");
const { scheduleCompanyWebhook } = require("../../utils/webhook");

const PURCHASE_INCLUDE = {
  supplier: true,
  store: true,
  warehouse: true,
  createdBy: {
    select: { id: true, fullName: true, email: true, avatar: true },
  },
  items: {
    include: {
      product: {
        include: {
          category: true,
          brand: true,
          unit: true,
        },
      },
      productBatch: true,
    },
  },
  payments: true,
};

const PURCHASE_ORDER_INCLUDE = {
  supplier: true,
};

const PURCHASE_RETURN_INCLUDE = {
  supplier: true,
  product: {
    include: {
      category: true,
      brand: true,
      unit: true,
    },
  },
  productBatch: true,
  purchaseItem: {
    include: {
      product: true,
      productBatch: true,
    },
  },
  purchase: {
    include: {
      supplier: true,
      store: true,
      warehouse: true,
    },
  },
  completedBy: {
    select: { id: true, fullName: true, email: true },
  },
  payments: true,
};

const toNumber = (value) => Number(value || 0);
const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const weightedBatchCost = ({ existingQuantity, existingCost, receivedQuantity, receivedCost }) => {
  const oldQuantity = Math.max(Number(existingQuantity || 0), 0);
  const newQuantity = Math.max(Number(receivedQuantity || 0), 0);
  const totalQuantity = oldQuantity + newQuantity;
  if (totalQuantity <= 0) return money(receivedCost);
  return money(
    (oldQuantity * money(existingCost) + newQuantity * money(receivedCost)) /
      totalQuantity
  );
};

const syncProductWeightedCost = async (tx, { companyId, productId }) => {
  const batches = await tx.productBatch.findMany({
    where: { companyId, productId, status: true, quantity: { gt: 0 } },
    select: { quantity: true, costPrice: true },
  });
  const totalQuantity = batches.reduce(
    (sum, batch) => sum + Number(batch.quantity || 0),
    0
  );
  if (totalQuantity <= 0) return;
  const costPrice = money(
    batches.reduce(
      (sum, batch) =>
        sum + Number(batch.quantity || 0) * money(batch.costPrice),
      0
    ) / totalQuantity
  );
  await tx.product.update({ where: { id: productId }, data: { costPrice } });
};


const runPurchaseSerializable = async (work, attempts = 3) => {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 45000,
      });
    } catch (error) {
      if (error?.code !== "P2034" || attempt === attempts) {
        if (error?.code === "P2034") {
          error.statusCode = 409;
          error.message = "Purchase inventory changed concurrently. Refresh and try again";
        }
        throw error;
      }
    }
  }
  const error = new Error("Purchase transaction could not be serialized");
  error.statusCode = 409;
  throw error;
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const normalizePaymentMethod = (value) => {
  const allowed = [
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

  const normalized = String(value || "CASH").trim().toUpperCase().replace(/\s+/g, "_");
  return allowed.includes(normalized) ? normalized : "CASH";
};

const normalizePaymentStatus = (value) => {
  const allowed = ["PAID", "PENDING", "FAILED", "REFUNDED", "PARTIAL", "OVERDUE"];
  const normalized = String(value || "PENDING").trim().toUpperCase().replace(/\s+/g, "_");
  return allowed.includes(normalized) ? normalized : "PENDING";
};

const normalizePurchaseStatus = (value) => {
  const map = {
    DELIVERED: "RECEIVED",
    RECEIVED: "RECEIVED",
    PARTIALLY_RETURNED: "PARTIALLY_RETURNED",
    RETURNED: "RETURNED",
    PROCESSING: "PENDING",
    PENDING: "PENDING",
    IN_TRANSIT: "ORDERED",
    ORDERED: "ORDERED",
    DELAYED: "CANCELLED",
    CANCELLED: "CANCELLED",
    CANCELED: "CANCELLED",
  };

  const normalized = String(value || "PENDING").trim().toUpperCase().replace(/\s+/g, "_");
  return map[normalized] || "PENDING";
};

const normalizePurchaseOrderStatus = (value) => {
  const map = {
    DRAFT: "DRAFT",
    PENDING: "PENDING_APPROVAL",
    PENDING_APPROVAL: "PENDING_APPROVAL",
    APPROVED: "APPROVED",
    COMPLETED: "COMPLETED",
    CANCELLED: "CANCELLED",
    CANCELED: "CANCELLED",
  };

  const normalized = String(value || "DRAFT").trim().toUpperCase().replace(/\s+/g, "_");
  return map[normalized] || "DRAFT";
};

const normalizePurchasePriority = (value) => {
  const allowed = ["LOW", "MEDIUM", "HIGH"];
  const normalized = String(value || "MEDIUM").trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "MEDIUM";
};

const normalizePurchaseReturnStatus = (value) => {
  const allowed = ["PENDING", "APPROVED", "PROCESSING", "COMPLETED", "REJECTED"];
  const normalized = String(value || "PENDING").trim().toUpperCase().replace(/\s+/g, "_");
  return allowed.includes(normalized) ? normalized : "PENDING";
};

const parseDateRange = (startDate, endDate, field = "createdAt") => {
  const dateFilter = {};

  if (startDate) {
    const start = toDate(startDate);
    if (start) dateFilter.gte = start;
  }

  if (endDate) {
    const end = toDate(endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      dateFilter.lte = end;
    }
  }

  return Object.keys(dateFilter).length ? { [field]: dateFilter } : {};
};

const generateReference = (prefix) => `${prefix}-${Date.now()}`;

const getFirstItem = (purchase) => purchase.items?.[0] || null;

const getPaymentStatusFromPurchase = (purchase) => {
  if (purchase.payments?.[0]?.status) return purchase.payments[0].status;
  if (toNumber(purchase.dueAmount) <= 0) return "PAID";
  if (toNumber(purchase.paidAmount) > 0) return "PARTIAL";

  const dueDate = toDate(purchase.dueDate);
  if (dueDate && dueDate < new Date()) return "OVERDUE";

  return "PENDING";
};

const getDeliveryStatusFromPurchase = (status) => {
  const map = {
    RECEIVED: "Delivered",
    PARTIALLY_RETURNED: "Partially Returned",
    RETURNED: "Returned",
    PENDING: "Processing",
    ORDERED: "In Transit",
    CANCELLED: "Delayed",
  };
  return map[status] || "Processing";
};

const getPurchaseStatusFromDelivery = (value) => normalizePurchaseStatus(value);

const buildPurchaseWhere = (req) => {
  const { search, supplierId, paymentStatus, deliveryStatus, startDate, endDate } = req.query;

  const where = {
    companyId: req.user.companyId,
    ...(supplierId && supplierId !== "all" && { supplierId }),
    ...parseDateRange(startDate, endDate, "createdAt"),
  };

  if (deliveryStatus && deliveryStatus !== "all") {
    where.status = getPurchaseStatusFromDelivery(deliveryStatus);
  }

  if (paymentStatus && paymentStatus !== "all") {
    const normalizedPaymentStatus = normalizePaymentStatus(paymentStatus);

    if (normalizedPaymentStatus === "PAID") {
      where.dueAmount = { lte: 0 };
    } else if (normalizedPaymentStatus === "PARTIAL") {
      where.paidAmount = { gt: 0 };
      where.dueAmount = { gt: 0 };
    } else if (normalizedPaymentStatus === "PENDING") {
      where.paidAmount = { lte: 0 };
      where.dueAmount = { gt: 0 };
    } else if (normalizedPaymentStatus === "OVERDUE") {
      where.dueAmount = { gt: 0 };
      where.dueDate = { lt: new Date() };
    } else {
      where.payments = {
        some: {
          status: normalizedPaymentStatus,
        },
      };
    }
  }

  if (search) {
    where.OR = [
      { referenceNo: { contains: search, mode: "insensitive" } },
      {
        supplier: {
          is: { name: { contains: search, mode: "insensitive" } },
        },
      },
      {
        items: {
          some: {
            product: { name: { contains: search, mode: "insensitive" } },
          },
        },
      },
      {
        items: {
          some: {
            product: { sku: { contains: search, mode: "insensitive" } },
          },
        },
      },
    ];
  }

  return where;
};

const buildPurchaseOrderWhere = (req) => {
  const { search, supplierId, status, priority, startDate, endDate } = req.query;

  const where = {
    companyId: req.user.companyId,
    ...(supplierId && supplierId !== "all" && { supplierId }),
    ...(status && status !== "all" && { status: normalizePurchaseOrderStatus(status) }),
    ...(priority && priority !== "all" && { priority: normalizePurchasePriority(priority) }),
    ...parseDateRange(startDate, endDate, "orderDate"),
  };

  if (search) {
    where.OR = [
      { orderNo: { contains: search, mode: "insensitive" } },
      {
        supplier: {
          is: { name: { contains: search, mode: "insensitive" } },
        },
      },
    ];
  }

  return where;
};

const buildPurchaseReturnWhere = (req) => {
  const { search, supplierId, productId, status, reason, startDate, endDate } = req.query;

  const where = {
    companyId: req.user.companyId,
    ...(supplierId && supplierId !== "all" && { supplierId }),
    ...(productId && productId !== "all" && { productId }),
    ...(status && status !== "all" && { status: normalizePurchaseReturnStatus(status) }),
    ...(reason && reason !== "all" && { reason }),
    ...parseDateRange(startDate, endDate, "returnDate"),
  };

  if (search) {
    where.OR = [
      { returnNo: { contains: search, mode: "insensitive" } },
      { purchaseOrderNo: { contains: search, mode: "insensitive" } },
      { reason: { contains: search, mode: "insensitive" } },
      {
        supplier: {
          is: { name: { contains: search, mode: "insensitive" } },
        },
      },
      {
        product: {
          is: { name: { contains: search, mode: "insensitive" } },
        },
      },
    ];
  }

  return where;
};

const mapPurchaseRow = (purchase) => {
  const firstItem = getFirstItem(purchase);
  const paymentStatus = getPaymentStatusFromPurchase(purchase);

  return {
    id: purchase.id,
    poID: purchase.id,
    poCode: purchase.referenceNo,
    poSupplierId: purchase.supplierId || "",
    poSupplier: purchase.supplier?.name || "-",
    poDate: purchase.createdAt,
    poProductId: firstItem?.productId || "",
    poProduct: firstItem?.product?.name || "-",
    poQuantity: firstItem?.quantity || purchase.totalItems || 0,
    poUnitPrice: toNumber(firstItem?.costPrice),
    poTotalAmount: toNumber(
      purchase.netTotalAmount ?? purchase.totalAmount
    ),
    poOriginalTotalAmount: toNumber(
      purchase.originalTotalAmount ?? purchase.totalAmount
    ),
    poReturnCreditTotal: toNumber(purchase.returnCreditTotal),
    poPaymentStatus: paymentStatus,
    poDeliveryStatus: getDeliveryStatusFromPurchase(purchase.status),
    raw: purchase,
  };
};

const mapPurchaseOrderRow = (order, createdBy = null) => ({
  id: order.id,
  prID: order.id,
  prCode: order.orderNo,
  prSupplierId: order.supplierId || "",
  prSupplier: order.supplier?.name || "-",
  prOrderDate: order.orderDate,
  prExpectedDelivery: order.expectedDelivery,
  prTotalItems: order.totalItems || 0,
  prTotalAmount: toNumber(order.totalAmount),
  prPriority: order.priority,
  prStatus: order.status,
  prCreatedBy: createdBy,
  raw: {
    ...order,
    createdBy,
  },
});

const mapPurchaseReturnRow = (purchaseReturn) => ({
  id: purchaseReturn.id,
  returnID: purchaseReturn.id,
  returnCode: purchaseReturn.returnNo,
  purchaseId: purchaseReturn.purchaseId || "",
  purchaseItemId: purchaseReturn.purchaseItemId || "",
  productBatchId: purchaseReturn.productBatchId || "",
  purchaseOrderCode:
    purchaseReturn.purchase?.referenceNo ||
    purchaseReturn.purchaseOrderNo ||
    "-",
  supplierId: purchaseReturn.supplierId || "",
  supplier: purchaseReturn.supplier?.name || "-",
  productId: purchaseReturn.productId || "",
  returnDate: purchaseReturn.returnDate,
  product: purchaseReturn.product?.name || "-",
  batchNo: purchaseReturn.productBatch?.batchNo || "-",
  qtyReturned: purchaseReturn.quantity || 0,
  unitCost: toNumber(purchaseReturn.unitCost),
  refundAmount: toNumber(purchaseReturn.refundAmount),
  dueCreditAmount: toNumber(purchaseReturn.dueCreditAmount),
  cashRefundAmount: toNumber(purchaseReturn.cashRefundAmount),
  refundMethod: purchaseReturn.refundMethod || "-",
  reason: purchaseReturn.reason || "-",
  status: purchaseReturn.status,
  completedAt: purchaseReturn.completedAt,
  completedBy: purchaseReturn.completedBy?.fullName || "-",
  raw: purchaseReturn,
});

const getPurchaseOrderOptions = async (req, res, next) => {
  try {
    return res.status(200).json({ success: true, message: "Purchase order options fetched successfully", data: await purchaseOrderOptions(prisma, req.user) });
  } catch (error) { next(error); }
};

const getPurchaseReturnOptions = async (req, res, next) => {
  try {
    return res.status(200).json({ success: true, message: "Purchase return options fetched successfully", data: await purchaseReturnOptions(prisma, req.user) });
  } catch (error) { next(error); }
};

const getPurchaseOptions = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const companyId = req.user.companyId;

    const [
      suppliers,
      products,
      stores,
      warehouses,
      purchaseOrders,
      purchases,
      productBatches,
    ] = await Promise.all([
      // Match the Supplier page list: include both Active and Inactive suppliers.
      // Purchase filters/forms should not hide a supplier just because its status is inactive.
      prisma.supplier.findMany({
        where: { companyId },
        orderBy: { name: "asc" },
        select: { id: true, code: true, name: true, status: true },
      }),

      // Match the Products page list: load all company products for purchase dropdowns/forms.
      prisma.product.findMany({
        where: { companyId },
        orderBy: { name: "asc" },
        include: { category: true, brand: true, unit: true },
      }),

      // Keep filters consistent with existing Store/Warehouse pages as well.
      prisma.store.findMany({
        where: { companyId },
        orderBy: { name: "asc" },
        select: { id: true, name: true, status: true },
      }),

      prisma.warehouse.findMany({
        where: { companyId },
        orderBy: { name: "asc" },
        select: { id: true, name: true, status: true },
      }),

      hasPermission(req.user, "purchases.orders.view") ? prisma.purchaseOrder.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNo: true,
          supplierId: true,
          orderDate: true,
          status: true,
        },
      }) : [],

      prisma.purchase.findMany({
        where: {
          companyId,
          status: { in: ["RECEIVED", "PARTIALLY_RETURNED"] },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          referenceNo: true,
          supplierId: true,
          storeId: true,
          warehouseId: true,
          status: true,
          createdAt: true,
          totalAmount: true,
          netTotalAmount: true,
          paidAmount: true,
          dueAmount: true,
          items: {
            select: {
              id: true,
              productId: true,
              productBatchId: true,
              batchNo: true,
              quantity: true,
              returnedQuantity: true,
              costPrice: true,
              product: {
                select: { id: true, name: true, sku: true },
              },
              productBatch: {
                select: { id: true, batchNo: true, quantity: true },
              },
            },
          },
        },
      }),


      prisma.productBatch.findMany({
        where: {
          companyId,
          status: true,
          quantity: { gt: 0 },
        },
        orderBy: [
          { expiryDate: "asc" },
          { createdAt: "asc" },
        ],
        select: {
          id: true,
          productId: true,
          storeId: true,
          warehouseId: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          expiryDate: true,
        },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Purchase options fetched successfully",
      data: {
        suppliers,
        products,
        stores,
        warehouses,
        purchaseOrders,
        productBatches: productBatches.map((batch) => ({
          ...batch,
          quantity: Number(batch.quantity || 0),
          costPrice: toNumber(batch.costPrice),
        })),
        purchases: purchases.map((purchase) => ({
          ...purchase,
          totalAmount: toNumber(purchase.totalAmount),
          netTotalAmount: toNumber(
            purchase.netTotalAmount ?? purchase.totalAmount
          ),
          paidAmount: toNumber(purchase.paidAmount),
          dueAmount: toNumber(purchase.dueAmount),
          items: purchase.items.map((item) => ({
            ...item,
            quantity: Number(item.quantity || 0),
            returnedQuantity: Number(item.returnedQuantity || 0),
            returnableQuantity: Math.max(
              Number(item.quantity || 0) -
                Number(item.returnedQuantity || 0),
              0
            ),
            costPrice: toNumber(item.costPrice),
          })),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const validatePurchasePayload = async ({
  companyId,
  supplierId,
  productId,
  storeId,
  warehouseId,
  referenceNo,
  quantity,
  costPrice,
  totalAmount,
  dueDate,
  manufacturedDate,
  expiryDate,
  excludeId,
  requireSupplier = false,
  requireProduct = false,
}) => {
  const normalizedReference = String(referenceNo || "").trim();
  const normalizedSupplierId = supplierId || null;
  const normalizedProductId = productId || null;
  const normalizedStoreId = storeId || null;
  const normalizedWarehouseId = warehouseId || null;

  if (requireSupplier && !normalizedSupplierId) {
    return { message: "Supplier is required" };
  }

  if (requireProduct && !normalizedProductId) {
    return { message: "Product is required" };
  }

  const [supplier, product, store, warehouse, duplicateReference] =
    await Promise.all([
      normalizedSupplierId
        ? prisma.supplier.findFirst({
            where: { id: normalizedSupplierId, companyId },
            select: { id: true },
          })
        : null,
      normalizedProductId
        ? prisma.product.findFirst({
            where: { id: normalizedProductId, companyId },
            select: {
              id: true,
              costPrice: true,
              price: true,
            },
          })
        : null,
      normalizedStoreId
        ? prisma.store.findFirst({
            where: { id: normalizedStoreId, companyId },
            select: { id: true },
          })
        : null,
      normalizedWarehouseId
        ? prisma.warehouse.findFirst({
            where: { id: normalizedWarehouseId, companyId },
            select: { id: true },
          })
        : null,
      normalizedReference
        ? prisma.purchase.findFirst({
            where: {
              companyId,
              referenceNo: normalizedReference,
              ...(excludeId && { id: { not: excludeId } }),
            },
            select: { id: true },
          })
        : null,
    ]);

  if (normalizedSupplierId && !supplier) {
    return { message: "Supplier was not found in your company" };
  }

  if (normalizedProductId && !product) {
    return { message: "Product was not found in your company" };
  }

  if (normalizedStoreId && !store) {
    return { message: "Store was not found in your company" };
  }

  if (normalizedWarehouseId && !warehouse) {
    return { message: "Warehouse was not found in your company" };
  }

  if (duplicateReference) {
    return { message: "Purchase ID already exists in your company" };
  }

  if (quantity !== undefined) {
    const normalizedQuantity = Number(quantity);
    if (!Number.isInteger(normalizedQuantity) || normalizedQuantity <= 0) {
      return { message: "Quantity must be a positive whole number" };
    }
  }

  if (costPrice !== undefined) {
    const normalizedCostPrice = Number(costPrice);
    if (!Number.isFinite(normalizedCostPrice) || normalizedCostPrice < 0) {
      return { message: "Unit price cannot be negative" };
    }
  }

  if (totalAmount !== undefined) {
    const normalizedTotalAmount = Number(totalAmount);
    if (!Number.isFinite(normalizedTotalAmount) || normalizedTotalAmount < 0) {
      return { message: "Total amount cannot be negative" };
    }
  }

  const normalizedDueDate = dueDate ? toDate(dueDate) : null;
  const normalizedManufacturedDate = manufacturedDate
    ? toDate(manufacturedDate)
    : null;
  const normalizedExpiryDate = expiryDate ? toDate(expiryDate) : null;

  if (dueDate && !normalizedDueDate) {
    return { message: "Due date is invalid" };
  }

  if (manufacturedDate && !normalizedManufacturedDate) {
    return { message: "Manufactured date is invalid" };
  }

  if (expiryDate && !normalizedExpiryDate) {
    return { message: "Expiry date is invalid" };
  }

  if (
    normalizedManufacturedDate &&
    normalizedExpiryDate &&
    normalizedExpiryDate < normalizedManufacturedDate
  ) {
    return { message: "Expiry date cannot be before manufactured date" };
  }

  return {
    message: "",
    values: {
      supplierId: normalizedSupplierId,
      productId: normalizedProductId,
      storeId: normalizedStoreId,
      warehouseId: normalizedWarehouseId,
      referenceNo: normalizedReference,
      dueDate: normalizedDueDate,
      manufacturedDate: normalizedManufacturedDate,
      expiryDate: normalizedExpiryDate,
      product,
    },
  };
};

const getPurchases = async (req, res, next) => {
  try {
    if (typeof req.user?.companyId !== "string" || !req.user.companyId.trim()) {
      return res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
    }
    const where = buildPurchaseWhere(req);
    const { page = 1, limit = 10 } = req.query;
    const normalizedPage = Math.max(1, Number(page) || 1);
    const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (normalizedPage - 1) * normalizedLimit;

    const [purchases, total, aggregate] = await Promise.all([
      prisma.purchase.findMany({
        where,
        skip,
        take: normalizedLimit,
        orderBy: { createdAt: "desc" },
        include: PURCHASE_INCLUDE,
      }),
      prisma.purchase.count({ where }),
      prisma.purchase.aggregate({
        where,
        _sum: { netTotalAmount: true, paidAmount: true, dueAmount: true },
      }),
    ]);

    const requestedPaymentStatus = req.query.paymentStatus
      ? normalizePaymentStatus(req.query.paymentStatus)
      : null;
    const paidOrders = requestedPaymentStatus
      ? requestedPaymentStatus === "PAID"
        ? total
        : 0
      : await prisma.purchase.count({
          where: {
            ...where,
            dueAmount: { lte: 0 },
          },
        });

    return res.status(200).json({
      success: true,
      message: "Purchases fetched successfully",
      data: {
        purchases,
        rows: purchases.map(mapPurchaseRow),
        summary: {
          totalPurchasesAmount: toNumber(aggregate._sum.netTotalAmount),
          paidAmount: toNumber(aggregate._sum.paidAmount),
          pendingPaymentAmount: toNumber(aggregate._sum.dueAmount),
          paidOrders,
          pendingOrders: Math.max(0, total - paidOrders),
        },
        pagination: {
          total,
          page: normalizedPage,
          limit: normalizedLimit,
          totalPages: Math.max(1, Math.ceil(total / normalizedLimit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createPurchase = async (req, res, next) => {
  try {
    const {
      supplierId,
      storeId,
      warehouseId,
      referenceNo,
      productId,
      quantity = 1,
      costPrice,
      totalAmount,
      paymentStatus = "PENDING",
      paymentMethod = "CASH",
      deliveryStatus = "PENDING",
      dueDate,
      batchNo,
      manufacturedDate,
      expiryDate,
    } = req.body;

    const validation = await validatePurchasePayload({
      companyId: req.user.companyId,
      supplierId,
      productId,
      storeId,
      warehouseId,
      referenceNo,
      quantity,
      costPrice,
      totalAmount,
      dueDate,
      manufacturedDate,
      expiryDate,
      requireSupplier: true,
      requireProduct: true,
    });

    if (validation.message) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const qty = Number(quantity);
    const product = validation.values.product;
    const price = Number(costPrice ?? product.costPrice ?? 0);
    const subtotal = Number(totalAmount ?? qty * price);
    const normalizedPaymentStatus = normalizePaymentStatus(paymentStatus);
    const normalizedDeliveryStatus = normalizePurchaseStatus(deliveryStatus);
    const paidAmount =
      normalizedPaymentStatus === "PAID"
        ? subtotal
        : normalizedPaymentStatus === "PARTIAL"
          ? subtotal / 2
          : 0;
    const dueAmount = Math.max(subtotal - paidAmount, 0);
    const normalizedReference =
      validation.values.referenceNo || generateReference("PUR");

    const purchase = await runPurchaseSerializable(async (tx) => {
      const created = await tx.purchase.create({
        data: {
          companyId: req.user.companyId,
          supplierId: validation.values.supplierId,
          storeId: validation.values.storeId,
          warehouseId: validation.values.warehouseId,
          referenceNo: normalizedReference,
          dueDate: validation.values.dueDate,
          status: normalizedDeliveryStatus,
          paymentMethod: normalizePaymentMethod(paymentMethod),
          totalItems: qty,
          totalAmount: subtotal,
          originalTotalAmount: subtotal,
          netTotalAmount: subtotal,
          paidAmount,
          dueAmount,
          createdById: req.user.id,
          items: {
            create: {
              productId: validation.values.productId,
              batchNo: String(batchNo || "").trim() || null,
              manufacturedDate: validation.values.manufacturedDate,
              expiryDate: validation.values.expiryDate,
              quantity: qty,
              costPrice: price,
              subtotal,
            },
          },
          payments:
            paidAmount > 0 || normalizedPaymentStatus !== "PENDING"
              ? {
                  create: {
                    companyId: req.user.companyId,
                    paymentMethod: normalizePaymentMethod(paymentMethod),
                    amount: paidAmount,
                    referenceNo: normalizedReference,
                    status: normalizedPaymentStatus,
                  },
                }
              : undefined,
        },
        include: PURCHASE_INCLUDE,
      });

      if (normalizedDeliveryStatus === "RECEIVED") {
        await tx.product.update({
          where: { id: validation.values.productId },
          data: { quantity: { increment: qty } },
        });

        const normalizedBatchNo = String(
          batchNo || `BATCH-${created.referenceNo}`
        ).trim();
        const existingBatch = await tx.productBatch.findFirst({
          where: {
            companyId: req.user.companyId,
            productId: validation.values.productId,
            batchNo: normalizedBatchNo,
            warehouseId: validation.values.warehouseId,
            storeId: validation.values.storeId,
            status: true,
          },
        });

        const receivedBatchCost = existingBatch
          ? weightedBatchCost({
              existingQuantity: existingBatch.quantity,
              existingCost: existingBatch.costPrice,
              receivedQuantity: qty,
              receivedCost: price,
            })
          : money(price);

        const productBatch = existingBatch
          ? await tx.productBatch.update({
              where: { id: existingBatch.id },
              data: {
                quantity: { increment: qty },
                costPrice: receivedBatchCost,
                manufacturedDate: validation.values.manufacturedDate,
                expiryDate: validation.values.expiryDate,
              },
            })
          : await tx.productBatch.create({
              data: {
                companyId: req.user.companyId,
                productId: validation.values.productId,
                warehouseId: validation.values.warehouseId,
                storeId: validation.values.storeId,
                batchNo: normalizedBatchNo,
                quantity: qty,
                costPrice: price,
                sellingPrice: product.price || null,
                manufacturedDate: validation.values.manufacturedDate,
                expiryDate: validation.values.expiryDate,
                createdById: req.user.id,
              },
            });

        await syncProductWeightedCost(tx, {
          companyId: req.user.companyId,
          productId: validation.values.productId,
        });

        await tx.purchaseItem.updateMany({
          where: {
            purchaseId: created.id,
            productId: validation.values.productId,
          },
          data: { productBatchId: productBatch.id },
        });

        await tx.stockMovement.create({
          data: {
            companyId: req.user.companyId,
            productId: validation.values.productId,
            productBatchId: productBatch.id,
            warehouseId: validation.values.warehouseId,
            storeId: validation.values.storeId,
            type: "PURCHASE",
            quantity: qty,
            referenceNo: created.referenceNo,
            note: `Purchase received into batch ${productBatch.batchNo}`,
            createdById: req.user.id,
          },
        });
      }

      return created;
    });

    scheduleCompanyWebhook({
      companyId: req.user.companyId,
      event: "purchase.created",
      data: {
        id: purchase.id,
        referenceNo: purchase.referenceNo,
        supplierId: purchase.supplierId,
        status: purchase.status,
        totalAmount: Number(purchase.totalAmount || 0),
        paidAmount: Number(purchase.paidAmount || 0),
        dueAmount: Number(purchase.dueAmount || 0),
        dueDate: purchase.dueDate,
        createdAt: purchase.createdAt,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Purchase created successfully",
      data: { purchase, row: mapPurchaseRow(purchase) },
    });
  } catch (error) {
    next(error);
  }
};

const updatePurchase = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      supplierId,
      storeId,
      warehouseId,
      referenceNo,
      paymentStatus,
      paymentMethod,
      deliveryStatus,
      dueDate,
    } = req.body;

    const existing = await prisma.purchase.findFirst({
      where: { id, companyId: req.user.companyId },
      include: PURCHASE_INCLUDE,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase not found",
      });
    }
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.createdAt });

    const nextSupplierId =
      supplierId !== undefined ? supplierId || null : existing.supplierId;
    const nextStoreId =
      storeId !== undefined ? storeId || null : existing.storeId;
    const nextWarehouseId =
      warehouseId !== undefined ? warehouseId || null : existing.warehouseId;
    const nextReferenceNo =
      referenceNo !== undefined ? referenceNo : existing.referenceNo;
    const nextDueDate = dueDate !== undefined ? dueDate : existing.dueDate;
    const nextDeliveryStatus = deliveryStatus
      ? normalizePurchaseStatus(deliveryStatus)
      : existing.status;
    const inventoryLockedStatuses = new Set([
      "RECEIVED",
      "PARTIALLY_RETURNED",
      "RETURNED",
    ]);
    const inventoryLocked = inventoryLockedStatuses.has(existing.status);
    const hasLedgerSettlement = existing.payments.some(
      (payment) => payment.partySettlementId
    );

    if (paymentStatus && hasLedgerSettlement) {
      return res.status(409).json({
        success: false,
        message:
          "Purchase payment status cannot be rewritten after a supplier ledger settlement. Record another ledger settlement or adjustment instead.",
      });
    }

    if (inventoryLocked && nextDeliveryStatus !== existing.status) {
      return res.status(400).json({
        success: false,
        message:
          "A stock-managed purchase cannot be moved to another delivery status. Use purchase return or stock adjustment workflows instead.",
      });
    }

    if (
      inventoryLocked &&
      (nextStoreId !== existing.storeId ||
        nextWarehouseId !== existing.warehouseId)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Store or warehouse cannot be changed after stock has been received",
      });
    }

    const returnLifecycleLocked = [
      "PARTIALLY_RETURNED",
      "RETURNED",
    ].includes(existing.status);
    if (
      returnLifecycleLocked &&
      (nextSupplierId !== existing.supplierId ||
        String(nextReferenceNo || "").trim() !== existing.referenceNo)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Supplier and purchase reference cannot change after a supplier return has been completed",
      });
    }

    const validation = await validatePurchasePayload({
      companyId: req.user.companyId,
      supplierId: nextSupplierId,
      storeId: nextStoreId,
      warehouseId: nextWarehouseId,
      referenceNo: nextReferenceNo,
      dueDate: nextDueDate,
      excludeId: id,
      requireSupplier: true,
    });

    if (validation.message) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const updated = await runPurchaseSerializable(async (tx) => {
      const current = await tx.purchase.findFirst({
        where: { id, companyId: req.user.companyId },
        select: { id: true, status: true, updatedAt: true },
      });
      if (!current) {
        const error = new Error("Purchase not found");
        error.statusCode = 404;
        throw error;
      }
      if (
        new Date(current.updatedAt).getTime() !==
        new Date(existing.updatedAt).getTime()
      ) {
        const error = new Error(
          "Purchase changed after it was loaded. Refresh and try again"
        );
        error.statusCode = 409;
        throw error;
      }

      const data = {
        supplierId: validation.values.supplierId,
        storeId: validation.values.storeId,
        warehouseId: validation.values.warehouseId,
        referenceNo:
          validation.values.referenceNo || existing.referenceNo,
        dueDate: validation.values.dueDate,
        ...(deliveryStatus && { status: nextDeliveryStatus }),
        ...(paymentMethod && {
          paymentMethod: normalizePaymentMethod(paymentMethod),
        }),
      };

      let normalizedPaymentStatus = null;
      if (paymentStatus) {
        normalizedPaymentStatus = normalizePaymentStatus(paymentStatus);
        const accountingTotal = toNumber(
          existing.netTotalAmount ?? existing.totalAmount
        );
        const paidAmount =
          normalizedPaymentStatus === "PAID"
            ? accountingTotal
            : normalizedPaymentStatus === "PARTIAL"
              ? accountingTotal / 2
              : 0;
        data.paidAmount = paidAmount;
        data.dueAmount = Math.max(accountingTotal - paidAmount, 0);
      }

      const purchase = await tx.purchase.update({
        where: { id },
        data,
        include: PURCHASE_INCLUDE,
      });

      if (paymentStatus) {
        await tx.payment.deleteMany({
          where: {
            purchaseId: id,
            purchaseReturnId: null,
            partySettlementId: null,
          },
        });

        if (
          toNumber(purchase.paidAmount) > 0 ||
          normalizedPaymentStatus !== "PENDING"
        ) {
          await tx.payment.create({
            data: {
              companyId: req.user.companyId,
              purchaseId: id,
              paymentMethod: normalizePaymentMethod(
                paymentMethod || purchase.paymentMethod
              ),
              amount: purchase.paidAmount,
              referenceNo: purchase.referenceNo,
              status: normalizedPaymentStatus,
            },
          });
        }
      }

      if (!inventoryLocked && nextDeliveryStatus === "RECEIVED") {
        for (const item of existing.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { quantity: { increment: item.quantity } },
          });

          const normalizedBatchNo = String(
            item.batchNo || `BATCH-${existing.referenceNo}`
          ).trim();
          const existingBatch = await tx.productBatch.findFirst({
            where: {
              companyId: req.user.companyId,
              productId: item.productId,
              batchNo: normalizedBatchNo,
              warehouseId: validation.values.warehouseId,
              storeId: validation.values.storeId,
              status: true,
            },
          });

          const receivedBatchCost = existingBatch
            ? weightedBatchCost({
                existingQuantity: existingBatch.quantity,
                existingCost: existingBatch.costPrice,
                receivedQuantity: item.quantity,
                receivedCost: item.costPrice,
              })
            : money(item.costPrice);

          const productBatch = existingBatch
            ? await tx.productBatch.update({
                where: { id: existingBatch.id },
                data: {
                  quantity: { increment: item.quantity },
                  costPrice: receivedBatchCost,
                  manufacturedDate: item.manufacturedDate,
                  expiryDate: item.expiryDate,
                },
              })
            : await tx.productBatch.create({
                data: {
                  companyId: req.user.companyId,
                  productId: item.productId,
                  warehouseId: validation.values.warehouseId,
                  storeId: validation.values.storeId,
                  batchNo: normalizedBatchNo,
                  quantity: item.quantity,
                  costPrice: receivedBatchCost,
                  sellingPrice: item.product?.price || null,
                  manufacturedDate: item.manufacturedDate,
                  expiryDate: item.expiryDate,
                  createdById: req.user.id,
                },
              });

          await syncProductWeightedCost(tx, {
            companyId: req.user.companyId,
            productId: item.productId,
          });

          await tx.purchaseItem.update({
            where: { id: item.id },
            data: { productBatchId: productBatch.id },
          });

          await tx.stockMovement.create({
            data: {
              companyId: req.user.companyId,
              productId: item.productId,
              productBatchId: productBatch.id,
              warehouseId: validation.values.warehouseId,
              storeId: validation.values.storeId,
              type: "PURCHASE",
              quantity: item.quantity,
              referenceNo: purchase.referenceNo,
              note: `Purchase received into batch ${productBatch.batchNo}`,
              createdById: req.user.id,
            },
          });
        }
      }

      return tx.purchase.findFirst({
        where: { id, companyId: req.user.companyId },
        include: PURCHASE_INCLUDE,
      });
    });

    return res.status(200).json({
      success: true,
      message: "Purchase updated successfully",
      data: { purchase: updated, row: mapPurchaseRow(updated) },
    });
  } catch (error) {
    next(error);
  }
};

const deletePurchase = async (req, res, next) => {
  try {
    const existing = await prisma.purchase.findFirst({
      where: {
        id: req.params.id,
        companyId: req.user.companyId,
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase not found",
      });
    }

    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.createdAt });

    if (["RECEIVED", "PARTIALLY_RETURNED", "RETURNED"].includes(existing.status)) {
      return res.status(400).json({
        success: false,
        message:
          "A stock-managed purchase cannot be deleted. Use purchase return or stock adjustment workflows to preserve stock and audit history.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.deleteMany({ where: { purchaseId: req.params.id } });
      await tx.purchaseItem.deleteMany({
        where: { purchaseId: req.params.id },
      });
      await tx.purchase.delete({ where: { id: req.params.id } });
    });

    return res.status(200).json({
      success: true,
      message: "Purchase deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const validatePurchaseOrderPayload = async ({
  companyId,
  supplierId,
  orderDate,
  expectedDelivery,
  totalItems,
  totalAmount,
}) => {
  if (supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: supplierId,
        companyId,
      },
      select: {
        id: true,
      },
    });

    if (!supplier) {
      return "Supplier was not found in your company";
    }
  }

  const normalizedOrderDate = toDate(orderDate);
  const normalizedExpectedDelivery = toDate(expectedDelivery);

  if (orderDate && !normalizedOrderDate) {
    return "Order date is invalid";
  }

  if (expectedDelivery && !normalizedExpectedDelivery) {
    return "Expected delivery date is invalid";
  }

  if (
    normalizedOrderDate &&
    normalizedExpectedDelivery &&
    normalizedExpectedDelivery < normalizedOrderDate
  ) {
    return "Expected delivery cannot be before the order date";
  }

  if (totalItems !== undefined && Number(totalItems) < 0) {
    return "Total items cannot be negative";
  }

  if (totalAmount !== undefined && Number(totalAmount) < 0) {
    return "Total amount cannot be negative";
  }

  return "";
};

const getPurchaseOrders = async (req, res, next) => {
  try {
    const where = buildPurchaseOrderWhere(req);
    const { page = 1, limit = 10 } = req.query;
    const normalizedPage = Math.max(1, Number(page) || 1);
    const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (normalizedPage - 1) * normalizedLimit;

    const [orders, total, aggregate, allForSummary] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        skip,
        take: normalizedLimit,
        orderBy: { createdAt: "desc" },
        include: PURCHASE_ORDER_INCLUDE,
      }),
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.aggregate({
        where,
        _sum: { totalAmount: true },
      }),
      prisma.purchaseOrder.findMany({
        where,
        select: { status: true },
      }),
    ]);

    const creatorIds = Array.from(
      new Set(orders.map((order) => order.createdById).filter(Boolean))
    );
    const creators = creatorIds.length
      ? await prisma.user.findMany({
          where: {
            companyId: req.user.companyId,
            id: { in: creatorIds },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            avatar: true,
          },
        })
      : [];
    const creatorById = new Map(
      creators.map((creator) => [creator.id, creator])
    );

    return res.status(200).json({
      success: true,
      message: "Purchase orders fetched successfully",
      data: {
        orders,
        rows: orders.map((order) =>
          mapPurchaseOrderRow(
            order,
            creatorById.get(order.createdById) || null
          )
        ),
        summary: {
          totalOrders: total,
          activeOrders: allForSummary.filter(
            (row) => row.status !== "CANCELLED"
          ).length,
          draftOrders: allForSummary.filter(
            (row) => row.status === "DRAFT"
          ).length,
          pendingApproval: allForSummary.filter(
            (row) => row.status === "PENDING_APPROVAL"
          ).length,
          approvedOrders: allForSummary.filter(
            (row) => row.status === "APPROVED"
          ).length,
          totalValue: toNumber(aggregate._sum.totalAmount),
        },
        pagination: {
          total,
          page: normalizedPage,
          limit: normalizedLimit,
          totalPages: Math.max(1, Math.ceil(total / normalizedLimit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createPurchaseOrder = async (req, res, next) => {
  try {
    const {
      orderNo,
      supplierId,
      orderDate,
      expectedDelivery,
      totalItems = 0,
      totalAmount = 0,
      priority = "MEDIUM",
      status = "DRAFT",
    } = req.body;

    const validationMessage = await validatePurchaseOrderPayload({
      companyId: req.user.companyId,
      supplierId,
      orderDate,
      expectedDelivery,
      totalItems,
      totalAmount,
    });

    if (validationMessage) {
      return res.status(400).json({
        success: false,
        message: validationMessage,
      });
    }

    const order = await prisma.purchaseOrder.create({
      data: {
        companyId: req.user.companyId,
        orderNo: String(orderNo || "").trim() || generateReference("PO"),
        supplierId: supplierId || null,
        orderDate: toDate(orderDate) || new Date(),
        expectedDelivery: toDate(expectedDelivery),
        totalItems: Math.max(0, Number(totalItems || 0)),
        totalAmount: Math.max(0, Number(totalAmount || 0)),
        priority: normalizePurchasePriority(priority),
        status: normalizePurchaseOrderStatus(status),
        createdById: req.user.id,
      },
      include: PURCHASE_ORDER_INCLUDE,
    });

    const createdBy = {
      id: req.user.id,
      fullName: req.user.fullName,
      email: req.user.email,
      avatar: req.user.avatar,
    };

    scheduleCompanyWebhook({
      companyId: req.user.companyId,
      event: "purchase_order.created",
      data: {
        id: order.id,
        orderNo: order.orderNo,
        supplierId: order.supplierId,
        status: order.status,
        priority: order.priority,
        totalItems: order.totalItems,
        totalAmount: Number(order.totalAmount || 0),
        expectedDelivery: order.expectedDelivery,
        createdAt: order.createdAt,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Purchase order created successfully",
      data: hasPermission(req.user, "purchases.orders.view") ? {
        order,
        row: mapPurchaseOrderRow(order, createdBy),
      } : { id: order.id },
    });
  } catch (error) {
    next(error);
  }
};

const updatePurchaseOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.purchaseOrder.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found",
      });
    }

    const {
      orderNo,
      supplierId,
      orderDate,
      expectedDelivery,
      totalItems,
      totalAmount,
      priority,
      status,
    } = req.body;

    const validationMessage = await validatePurchaseOrderPayload({
      companyId: req.user.companyId,
      supplierId:
        supplierId !== undefined ? supplierId : existing.supplierId,
      orderDate:
        orderDate !== undefined ? orderDate : existing.orderDate,
      expectedDelivery:
        expectedDelivery !== undefined
          ? expectedDelivery
          : existing.expectedDelivery,
      totalItems:
        totalItems !== undefined ? totalItems : existing.totalItems,
      totalAmount:
        totalAmount !== undefined ? totalAmount : existing.totalAmount,
    });

    if (validationMessage) {
      return res.status(400).json({
        success: false,
        message: validationMessage,
      });
    }

    const order = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        ...(orderNo !== undefined && {
          orderNo: String(orderNo || "").trim() || existing.orderNo,
        }),
        ...(supplierId !== undefined && {
          supplierId: supplierId || null,
        }),
        ...(orderDate !== undefined && {
          orderDate: toDate(orderDate) || existing.orderDate,
        }),
        ...(expectedDelivery !== undefined && {
          expectedDelivery: toDate(expectedDelivery),
        }),
        ...(totalItems !== undefined && {
          totalItems: Math.max(0, Number(totalItems || 0)),
        }),
        ...(totalAmount !== undefined && {
          totalAmount: Math.max(0, Number(totalAmount || 0)),
        }),
        ...(priority && {
          priority: normalizePurchasePriority(priority),
        }),
        ...(status && {
          status: normalizePurchaseOrderStatus(status),
        }),
      },
      include: PURCHASE_ORDER_INCLUDE,
    });

    const creator = order.createdById
      ? await prisma.user.findFirst({
          where: {
            id: order.createdById,
            companyId: req.user.companyId,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            avatar: true,
          },
        })
      : null;

    return res.status(200).json({
      success: true,
      message: "Purchase order updated successfully",
      data: hasPermission(req.user, "purchases.orders.view") ? {
        order,
        row: mapPurchaseOrderRow(order, creator),
      } : { id: order.id },
    });
  } catch (error) {
    next(error);
  }
};

const deletePurchaseOrder = async (req, res, next) => {
  try {
    const existing = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Purchase order not found" });
    await prisma.purchaseOrder.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Purchase order deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const validatePurchaseReturnPayload = async ({
  companyId,
  purchaseId,
  purchaseItemId,
  returnNo,
  purchaseOrderNo,
  supplierId,
  productId,
  returnDate,
  quantity,
  reason,
  excludeId = null,
}) => {
  const normalizedPurchaseId = String(purchaseId || "").trim();
  const normalizedPurchaseItemId = String(purchaseItemId || "").trim();
  const normalizedReference = String(purchaseOrderNo || "").trim();
  const normalizedReturnNo = String(returnNo || "").trim();
  const normalizedSupplierId = String(supplierId || "").trim();
  const normalizedProductId = String(productId || "").trim();
  const normalizedReturnDate = toDate(returnDate);
  const normalizedQuantity = Number(quantity);
  const normalizedReason = String(reason || "").trim();

  if (!normalizedPurchaseId && !normalizedReference) {
    return { message: "A received purchase is required" };
  }

  if (!normalizedReturnDate) {
    return { message: "Return date is invalid" };
  }

  if (!Number.isInteger(normalizedQuantity) || normalizedQuantity <= 0) {
    return { message: "Returned quantity must be a positive whole number" };
  }

  if (normalizedReason.length < 3) {
    return { message: "A clear return reason is required" };
  }

  const [purchase, duplicateReturn] = await Promise.all([
    prisma.purchase.findFirst({
      where: {
        companyId,
        ...(normalizedPurchaseId
          ? { id: normalizedPurchaseId }
          : { referenceNo: normalizedReference }),
      },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
            productBatch: true,
          },
        },
      },
    }),
    normalizedReturnNo
      ? prisma.purchaseReturn.findFirst({
          where: {
            companyId,
            returnNo: normalizedReturnNo,
            ...(excludeId && { id: { not: excludeId } }),
          },
          select: { id: true },
        })
      : null,
  ]);

  if (!purchase) {
    return { message: "Purchase was not found in your company" };
  }

  if (!["RECEIVED", "PARTIALLY_RETURNED"].includes(purchase.status)) {
    return {
      message: "Only received or partially returned purchases can be returned",
    };
  }

  if (
    normalizedSupplierId &&
    purchase.supplierId &&
    purchase.supplierId !== normalizedSupplierId
  ) {
    return { message: "Selected supplier does not match the purchase" };
  }

  let item = normalizedPurchaseItemId
    ? purchase.items.find((row) => row.id === normalizedPurchaseItemId)
    : null;

  if (!item && normalizedProductId) {
    const matches = purchase.items.filter(
      (row) => row.productId === normalizedProductId
    );
    if (matches.length === 1) item = matches[0];
  }

  if (
    !item &&
    !normalizedPurchaseItemId &&
    !normalizedProductId &&
    purchase.items.length === 1
  ) {
    item = purchase.items[0];
  }

  if (!item) {
    return { message: "Select a valid product line from this purchase" };
  }

  const returnableQuantity = Math.max(
    Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
    0
  );

  if (normalizedQuantity > returnableQuantity) {
    return {
      message: `Only ${returnableQuantity} item(s) remain returnable for this purchase line`,
    };
  }

  if (
    purchase.createdAt &&
    normalizedReturnDate.toISOString().slice(0, 10) <
      new Date(purchase.createdAt).toISOString().slice(0, 10)
  ) {
    return { message: "Return date cannot be before the purchase date" };
  }

  if (duplicateReturn) {
    return { message: "Return ID already exists in your company" };
  }

  const unitCost = Number(item.costPrice || 0);
  const refundAmount = Math.round(
    (unitCost * normalizedQuantity + Number.EPSILON) * 100
  ) / 100;

  return {
    message: "",
    values: {
      purchaseId: purchase.id,
      purchaseItemId: item.id,
      productBatchId: item.productBatchId || item.productBatch?.id || null,
      returnNo: normalizedReturnNo,
      purchaseOrderNo: purchase.referenceNo,
      supplierId: purchase.supplierId,
      productId: item.productId,
      returnDate: normalizedReturnDate,
      quantity: normalizedQuantity,
      unitCost,
      refundAmount,
      reason: normalizedReason,
    },
  };
};

const getPurchaseReturns = async (req, res, next) => {
  try {
    const where = buildPurchaseReturnWhere(req);
    const { page = 1, limit = 10 } = req.query;
    const normalizedPage = Math.max(1, Number(page) || 1);
    const normalizedLimit = Math.min(
      100,
      Math.max(1, Number(limit) || 10)
    );
    const skip = (normalizedPage - 1) * normalizedLimit;

    const [returns, total, completedAggregate, allForSummary] =
      await Promise.all([
        prisma.purchaseReturn.findMany({
          where,
          skip,
          take: normalizedLimit,
          orderBy: { createdAt: "desc" },
          include: PURCHASE_RETURN_INCLUDE,
        }),
        prisma.purchaseReturn.count({ where }),
        prisma.purchaseReturn.aggregate({
          where: { AND: [where, { status: "COMPLETED" }] },
          _sum: {
            refundAmount: true,
            quantity: true,
          },
        }),
        prisma.purchaseReturn.findMany({
          where,
          select: { status: true },
        }),
      ]);

    return res.status(200).json({
      success: true,
      message: "Purchase returns fetched successfully",
      data: {
        returns,
        rows: returns.map(mapPurchaseReturnRow),
        summary: {
          totalReturns: total,
          totalItemsReturned: toNumber(
            completedAggregate._sum.quantity
          ),
          pendingReturns: allForSummary.filter(
            (row) => row.status === "PENDING"
          ).length,
          completedReturns: allForSummary.filter(
            (row) => row.status === "COMPLETED"
          ).length,
          totalRefund: toNumber(
            completedAggregate._sum.refundAmount
          ),
        },
        pagination: {
          total,
          page: normalizedPage,
          limit: normalizedLimit,
          totalPages: Math.max(
            1,
            Math.ceil(total / normalizedLimit)
          ),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createPurchaseReturn = async (req, res, next) => {
  try {
    const {
      purchaseId,
      purchaseItemId,
      returnNo,
      purchaseOrderNo,
      supplierId,
      productId,
      returnDate,
      quantity = 1,
      reason,
      status = "PENDING",
    } = req.body;

    const normalizedStatus = normalizePurchaseReturnStatus(status);
    if (normalizedStatus === "COMPLETED") {
      return res.status(400).json({
        success: false,
        message:
          "Create the return first, then use Complete & Reconcile for the atomic stock and refund operation",
      });
    }

    const validation = await validatePurchaseReturnPayload({
      companyId: req.user.companyId,
      purchaseId,
      purchaseItemId,
      returnNo,
      purchaseOrderNo,
      supplierId,
      productId,
      returnDate,
      quantity,
      reason,
    });

    if (validation.message) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const purchaseReturn = await prisma.purchaseReturn.create({
      data: {
        companyId: req.user.companyId,
        purchaseId: validation.values.purchaseId,
        purchaseItemId: validation.values.purchaseItemId,
        productBatchId: validation.values.productBatchId,
        returnNo: validation.values.returnNo || generateReference("PR"),
        purchaseOrderNo: validation.values.purchaseOrderNo,
        supplierId: validation.values.supplierId,
        productId: validation.values.productId,
        returnDate: validation.values.returnDate,
        quantity: validation.values.quantity,
        unitCost: validation.values.unitCost,
        returnSubtotal: validation.values.refundAmount,
        refundAmount: validation.values.refundAmount,
        reason: validation.values.reason,
        status: normalizedStatus,
        createdById: req.user.id,
      },
      include: PURCHASE_RETURN_INCLUDE,
    });

    return res.status(201).json({
      success: true,
      message: "Purchase return created successfully",
      data: hasPermission(req.user, "purchases.returns.view") ? {
        return: purchaseReturn,
        row: mapPurchaseReturnRow(purchaseReturn),
      } : { id: purchaseReturn.id },
    });
  } catch (error) {
    next(error);
  }
};

const updatePurchaseReturn = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.purchaseReturn.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase return not found",
      });
    }

    if (existing.status === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "A completed purchase return cannot be edited",
      });
    }
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.returnDate });
    if (req.body.returnDate) await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: req.body.returnDate });

    const nextStatus = req.body.status
      ? normalizePurchaseReturnStatus(req.body.status)
      : existing.status;
    if (nextStatus === "COMPLETED") {
      return res.status(400).json({
        success: false,
        message:
          "Use Complete & Reconcile to complete the atomic stock and refund operation",
      });
    }

    const validation = await validatePurchaseReturnPayload({
      companyId: req.user.companyId,
      purchaseId:
        req.body.purchaseId !== undefined
          ? req.body.purchaseId
          : existing.purchaseId,
      purchaseItemId:
        req.body.purchaseItemId !== undefined
          ? req.body.purchaseItemId
          : existing.purchaseItemId,
      returnNo:
        req.body.returnNo !== undefined
          ? req.body.returnNo
          : existing.returnNo,
      purchaseOrderNo:
        req.body.purchaseOrderNo !== undefined
          ? req.body.purchaseOrderNo
          : existing.purchaseOrderNo,
      supplierId:
        req.body.supplierId !== undefined
          ? req.body.supplierId
          : existing.supplierId,
      productId:
        req.body.productId !== undefined
          ? req.body.productId
          : existing.productId,
      returnDate:
        req.body.returnDate !== undefined
          ? req.body.returnDate
          : existing.returnDate,
      quantity:
        req.body.quantity !== undefined
          ? req.body.quantity
          : existing.quantity,
      reason:
        req.body.reason !== undefined
          ? req.body.reason
          : existing.reason,
      excludeId: id,
    });

    if (validation.message) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const purchaseReturn = await prisma.purchaseReturn.update({
      where: { id },
      data: {
        purchaseId: validation.values.purchaseId,
        purchaseItemId: validation.values.purchaseItemId,
        productBatchId: validation.values.productBatchId,
        returnNo: validation.values.returnNo || existing.returnNo,
        purchaseOrderNo: validation.values.purchaseOrderNo,
        supplierId: validation.values.supplierId,
        productId: validation.values.productId,
        returnDate: validation.values.returnDate,
        quantity: validation.values.quantity,
        unitCost: validation.values.unitCost,
        returnSubtotal: validation.values.refundAmount,
        refundAmount: validation.values.refundAmount,
        reason: validation.values.reason,
        status: nextStatus,
      },
      include: PURCHASE_RETURN_INCLUDE,
    });

    return res.status(200).json({
      success: true,
      message: "Purchase return updated successfully",
      data: hasPermission(req.user, "purchases.returns.view") ? {
        return: purchaseReturn,
        row: mapPurchaseReturnRow(purchaseReturn),
      } : { id: purchaseReturn.id },
    });
  } catch (error) {
    next(error);
  }
};

const deletePurchaseReturn = async (req, res, next) => {
  try {
    const existing = await prisma.purchaseReturn.findFirst({
      where: { id: req.params.id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase return not found",
      });
    }

    if (existing.status === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message:
          "A completed purchase return cannot be deleted because it has stock, payment and audit history",
      });
    }
    await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: existing.returnDate });

    await prisma.purchaseReturn.delete({ where: { id: req.params.id } });
    return res.status(200).json({
      success: true,
      message: "Purchase return deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const completePurchaseReturn = async (req, res, next) => {
  try {
    const pendingReturn = await prisma.purchaseReturn.findFirst({ where: { id: req.params.id, companyId: req.user.companyId }, select: { returnDate: true } });
    if (pendingReturn) await accounting.assertPeriodEditable({ companyId: req.user.companyId, entryDate: pendingReturn.returnDate });
    const result = await completePurchaseReturnOperation({
      companyId: req.user.companyId,
      userId: req.user.id,
      returnId: req.params.id,
      requestId: req.body?.requestId,
      refundMethod: req.body?.refundMethod,
      purchaseId: req.body?.purchaseId,
      purchaseItemId: req.body?.purchaseItemId,
      productBatchId: req.body?.productBatchId,
    });

    return res.status(200).json({
      success: true,
      message: result.duplicate
        ? "Purchase return was already completed with this request"
        : "Purchase return completed and reconciled successfully",
      data: hasPermission(req.user, "purchases.returns.view") ? {
        return: result.purchaseReturn,
        row: mapPurchaseReturnRow(result.purchaseReturn),
        duplicate: result.duplicate,
      } : { id: result.purchaseReturn.id, duplicate: result.duplicate },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPurchaseOptions,
  getPurchaseOrderOptions,
  getPurchaseReturnOptions,
  getPurchases,
  createPurchase,
  updatePurchase,
  deletePurchase,
  getPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  getPurchaseReturns,
  createPurchaseReturn,
  updatePurchaseReturn,
  deletePurchaseReturn,
  completePurchaseReturn,
};
