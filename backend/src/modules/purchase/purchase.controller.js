const prisma = require("../../config/prisma");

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
};

const toNumber = (value) => Number(value || 0);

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
  return "PENDING";
};

const getDeliveryStatusFromPurchase = (status) => {
  const map = {
    RECEIVED: "Delivered",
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
    where.payments = {
      some: {
        status: normalizePaymentStatus(paymentStatus),
      },
    };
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
    poTotalAmount: toNumber(purchase.totalAmount),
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
  purchaseOrderCode: purchaseReturn.purchaseOrderNo || "-",
  supplierId: purchaseReturn.supplierId || "",
  supplier: purchaseReturn.supplier?.name || "-",
  productId: purchaseReturn.productId || "",
  returnDate: purchaseReturn.returnDate,
  product: purchaseReturn.product?.name || "-",
  qtyReturned: purchaseReturn.quantity || 0,
  refundAmount: toNumber(purchaseReturn.refundAmount),
  reason: purchaseReturn.reason || "-",
  status: purchaseReturn.status,
  raw: purchaseReturn,
});

const getPurchaseOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const [suppliers, products, stores, warehouses, purchaseOrders] = await Promise.all([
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

      prisma.purchaseOrder.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNo: true,
          supplierId: true,
          orderDate: true,
          status: true,
        },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Purchase options fetched successfully",
      data: { suppliers, products, stores, warehouses, purchaseOrders },
    });
  } catch (error) {
    next(error);
  }
};

const getPurchases = async (req, res, next) => {
  try {
    const where = buildPurchaseWhere(req);
    const { page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [purchases, total, aggregate] = await Promise.all([
      prisma.purchase.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: PURCHASE_INCLUDE,
      }),
      prisma.purchase.count({ where }),
      prisma.purchase.aggregate({
        where,
        _sum: { totalAmount: true, paidAmount: true, dueAmount: true },
      }),
    ]);

    const rows = purchases.map(mapPurchaseRow);
    const paidOrders = purchases.filter((item) => getPaymentStatusFromPurchase(item) === "PAID").length;
    const pendingOrders = purchases.filter((item) => getPaymentStatusFromPurchase(item) !== "PAID").length;

    return res.status(200).json({
      success: true,
      message: "Purchases fetched successfully",
      data: {
        purchases,
        rows,
        summary: {
          totalPurchasesAmount: toNumber(aggregate._sum.totalAmount),
          paidAmount: toNumber(aggregate._sum.paidAmount),
          pendingPaymentAmount: toNumber(aggregate._sum.dueAmount),
          paidOrders,
          pendingOrders,
        },
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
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

    const qty = Math.max(Number(quantity || 1), 1);
    const product = productId
      ? await prisma.product.findFirst({ where: { id: productId, companyId: req.user.companyId } })
      : null;
    const price = Number(costPrice ?? product?.costPrice ?? 0);
    const subtotal = Number(totalAmount ?? qty * price);
    const normalizedPaymentStatus = normalizePaymentStatus(paymentStatus);
    const paidAmount = normalizedPaymentStatus === "PAID" ? subtotal : normalizedPaymentStatus === "PARTIAL" ? subtotal / 2 : 0;
    const dueAmount = Math.max(subtotal - paidAmount, 0);

    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.purchase.create({
        data: {
          companyId: req.user.companyId,
          supplierId: supplierId || null,
          storeId: storeId || null,
          warehouseId: warehouseId || null,
          referenceNo: referenceNo || generateReference("PO"),
          dueDate: toDate(dueDate),
          status: normalizePurchaseStatus(deliveryStatus),
          paymentMethod: normalizePaymentMethod(paymentMethod),
          totalItems: productId ? qty : 0,
          totalAmount: subtotal,
          paidAmount,
          dueAmount,
          createdById: req.user.id,
          items: productId
            ? {
                create: {
                  productId,
                  batchNo: batchNo || null,
                  manufacturedDate: toDate(manufacturedDate),
                  expiryDate: toDate(expiryDate),
                  quantity: qty,
                  costPrice: price,
                  subtotal,
                },
              }
            : undefined,
          payments:
            paidAmount > 0
              ? {
                  create: {
                    companyId: req.user.companyId,
                    paymentMethod: normalizePaymentMethod(paymentMethod),
                    amount: paidAmount,
                    referenceNo: referenceNo || generateReference("PAY"),
                    status: normalizedPaymentStatus,
                  },
                }
              : undefined,
        },
        include: PURCHASE_INCLUDE,
      });

      if (productId && normalizePurchaseStatus(deliveryStatus) === "RECEIVED") {
        await tx.product.update({
          where: { id: productId },
          data: { quantity: { increment: qty } },
        });

        const normalizedBatchNo = String(batchNo || `BATCH-${created.referenceNo}`).trim();
        let productBatch = null;

        if (normalizedBatchNo) {
          const existingBatch = await tx.productBatch.findFirst({
            where: {
              companyId: req.user.companyId,
              productId,
              batchNo: normalizedBatchNo,
              warehouseId: warehouseId || null,
              storeId: storeId || null,
              status: true,
            },
          });

          productBatch = existingBatch
            ? await tx.productBatch.update({
                where: { id: existingBatch.id },
                data: { quantity: { increment: qty }, costPrice: price, manufacturedDate: toDate(manufacturedDate), expiryDate: toDate(expiryDate) },
              })
            : await tx.productBatch.create({
                data: {
                  companyId: req.user.companyId,
                  productId,
                  warehouseId: warehouseId || null,
                  storeId: storeId || null,
                  batchNo: normalizedBatchNo,
                  quantity: qty,
                  costPrice: price,
                  sellingPrice: product?.price || null,
                  manufacturedDate: toDate(manufacturedDate),
                  expiryDate: toDate(expiryDate),
                  createdById: req.user.id,
                },
              });
        }

        await tx.stockMovement.create({
          data: {
            companyId: req.user.companyId,
            productId,
            productBatchId: productBatch?.id || null,
            warehouseId: warehouseId || null,
            storeId: storeId || null,
            type: "PURCHASE",
            quantity: qty,
            referenceNo: created.referenceNo,
            note: productBatch ? `Purchase received into batch ${productBatch.batchNo}` : "Purchase received",
            createdById: req.user.id,
          },
        });
      }

      return created;
    });

    return res.status(201).json({ success: true, message: "Purchase created successfully", data: { purchase, row: mapPurchaseRow(purchase) } });
  } catch (error) {
    next(error);
  }
};

const updatePurchase = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { supplierId, storeId, warehouseId, referenceNo, paymentStatus, paymentMethod, deliveryStatus, dueDate } = req.body;

    const existing = await prisma.purchase.findFirst({ where: { id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Purchase not found" });

    const data = {
      ...(supplierId !== undefined && { supplierId: supplierId || null }),
      ...(storeId !== undefined && { storeId: storeId || null }),
      ...(warehouseId !== undefined && { warehouseId: warehouseId || null }),
      ...(referenceNo && { referenceNo }),
      ...(deliveryStatus && { status: normalizePurchaseStatus(deliveryStatus) }),
      ...(paymentMethod && { paymentMethod: normalizePaymentMethod(paymentMethod) }),
      ...(dueDate !== undefined && { dueDate: toDate(dueDate) }),
    };

    if (paymentStatus) {
      const normalizedPaymentStatus = normalizePaymentStatus(paymentStatus);
      const paidAmount = normalizedPaymentStatus === "PAID" ? toNumber(existing.totalAmount) : normalizedPaymentStatus === "PARTIAL" ? toNumber(existing.totalAmount) / 2 : 0;
      data.paidAmount = paidAmount;
      data.dueAmount = Math.max(toNumber(existing.totalAmount) - paidAmount, 0);
    }

    const purchase = await prisma.purchase.update({ where: { id }, data, include: PURCHASE_INCLUDE });

    if (paymentStatus) {
      await prisma.payment.deleteMany({ where: { purchaseId: id } });
      if (toNumber(purchase.paidAmount) > 0) {
        await prisma.payment.create({
          data: {
            companyId: req.user.companyId,
            purchaseId: id,
            paymentMethod: normalizePaymentMethod(paymentMethod || purchase.paymentMethod),
            amount: purchase.paidAmount,
            referenceNo: purchase.referenceNo,
            status: normalizePaymentStatus(paymentStatus),
          },
        });
      }
    }

    const updated = await prisma.purchase.findFirst({ where: { id }, include: PURCHASE_INCLUDE });

    return res.status(200).json({ success: true, message: "Purchase updated successfully", data: { purchase: updated, row: mapPurchaseRow(updated) } });
  } catch (error) {
    next(error);
  }
};

const deletePurchase = async (req, res, next) => {
  try {
    const existing = await prisma.purchase.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Purchase not found" });

    await prisma.$transaction(async (tx) => {
      await tx.payment.deleteMany({ where: { purchaseId: req.params.id } });
      await tx.purchaseItem.deleteMany({ where: { purchaseId: req.params.id } });
      await tx.purchase.delete({ where: { id: req.params.id } });
    });

    return res.status(200).json({ success: true, message: "Purchase deleted successfully" });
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

    return res.status(201).json({
      success: true,
      message: "Purchase order created successfully",
      data: {
        order,
        row: mapPurchaseOrderRow(order, createdBy),
      },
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
      data: {
        order,
        row: mapPurchaseOrderRow(order, creator),
      },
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
  returnNo,
  purchaseOrderNo,
  supplierId,
  productId,
  returnDate,
  quantity,
  refundAmount,
  excludeId = null,
}) => {
  const normalizedReturnNo = String(returnNo || "").trim();
  const normalizedPurchaseOrderNo = String(
    purchaseOrderNo || ""
  ).trim();
  const normalizedSupplierId = String(supplierId || "").trim();
  const normalizedProductId = String(productId || "").trim();
  const normalizedReturnDate = toDate(returnDate);
  const normalizedQuantity = Number(quantity);
  const normalizedRefundAmount = Number(refundAmount);

  if (!normalizedPurchaseOrderNo) {
    return { message: "Purchase order is required" };
  }

  if (!normalizedSupplierId) {
    return { message: "Supplier is required" };
  }

  if (!normalizedProductId) {
    return { message: "Product is required" };
  }

  if (!normalizedReturnDate) {
    return { message: "Return date is invalid" };
  }

  if (
    !Number.isInteger(normalizedQuantity) ||
    normalizedQuantity <= 0
  ) {
    return {
      message: "Returned quantity must be a positive whole number",
    };
  }

  if (
    !Number.isFinite(normalizedRefundAmount) ||
    normalizedRefundAmount < 0
  ) {
    return { message: "Refund amount cannot be negative" };
  }

  const [purchaseOrder, supplier, product, duplicateReturn] =
    await Promise.all([
      prisma.purchaseOrder.findFirst({
        where: {
          companyId,
          orderNo: normalizedPurchaseOrderNo,
        },
        select: {
          id: true,
          orderNo: true,
          supplierId: true,
          orderDate: true,
        },
      }),
      prisma.supplier.findFirst({
        where: {
          id: normalizedSupplierId,
          companyId,
        },
        select: {
          id: true,
        },
      }),
      prisma.product.findFirst({
        where: {
          id: normalizedProductId,
          companyId,
        },
        select: {
          id: true,
        },
      }),
      normalizedReturnNo
        ? prisma.purchaseReturn.findFirst({
            where: {
              companyId,
              returnNo: normalizedReturnNo,
              ...(excludeId && {
                id: {
                  not: excludeId,
                },
              }),
            },
            select: {
              id: true,
            },
          })
        : null,
    ]);

  if (!purchaseOrder) {
    return {
      message: "Purchase order was not found in your company",
    };
  }

  if (!supplier) {
    return { message: "Supplier was not found in your company" };
  }

  if (!product) {
    return { message: "Product was not found in your company" };
  }

  if (
    purchaseOrder.supplierId &&
    purchaseOrder.supplierId !== normalizedSupplierId
  ) {
    return {
      message: "Selected supplier does not match the purchase order",
    };
  }

  if (
    purchaseOrder.orderDate &&
    normalizedReturnDate < new Date(purchaseOrder.orderDate)
  ) {
    return {
      message: "Return date cannot be before the purchase order date",
    };
  }

  if (duplicateReturn) {
    return {
      message: "Return ID already exists in your company",
    };
  }

  return {
    message: "",
    values: {
      returnNo: normalizedReturnNo,
      purchaseOrderNo: normalizedPurchaseOrderNo,
      supplierId: normalizedSupplierId,
      productId: normalizedProductId,
      returnDate: normalizedReturnDate,
      quantity: normalizedQuantity,
      refundAmount: normalizedRefundAmount,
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

    const [returns, total, aggregate, allForSummary] =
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
          where,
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
            aggregate._sum.quantity
          ),
          pendingReturns: allForSummary.filter(
            (row) => row.status === "PENDING"
          ).length,
          completedReturns: allForSummary.filter(
            (row) => row.status === "COMPLETED"
          ).length,
          totalRefund: toNumber(
            aggregate._sum.refundAmount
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
      returnNo,
      purchaseOrderNo,
      supplierId,
      productId,
      returnDate,
      quantity = 1,
      refundAmount = 0,
      reason,
      status = "PENDING",
    } = req.body;

    const validation = await validatePurchaseReturnPayload({
      companyId: req.user.companyId,
      returnNo,
      purchaseOrderNo,
      supplierId,
      productId,
      returnDate,
      quantity,
      refundAmount,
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
        returnNo:
          validation.values.returnNo ||
          generateReference("PR"),
        purchaseOrderNo:
          validation.values.purchaseOrderNo,
        supplierId: validation.values.supplierId,
        productId: validation.values.productId,
        returnDate: validation.values.returnDate,
        quantity: validation.values.quantity,
        refundAmount: validation.values.refundAmount,
        reason: String(reason || "").trim() || null,
        status: normalizePurchaseReturnStatus(status),
        createdById: req.user.id,
      },
      include: PURCHASE_RETURN_INCLUDE,
    });

    return res.status(201).json({
      success: true,
      message: "Purchase return created successfully",
      data: {
        return: purchaseReturn,
        row: mapPurchaseReturnRow(purchaseReturn),
      },
    });
  } catch (error) {
    next(error);
  }
};

const updatePurchaseReturn = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.purchaseReturn.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Purchase return not found",
      });
    }

    const {
      returnNo,
      purchaseOrderNo,
      supplierId,
      productId,
      returnDate,
      quantity,
      refundAmount,
      reason,
      status,
    } = req.body;

    const validation = await validatePurchaseReturnPayload({
      companyId: req.user.companyId,
      returnNo:
        returnNo !== undefined ? returnNo : existing.returnNo,
      purchaseOrderNo:
        purchaseOrderNo !== undefined
          ? purchaseOrderNo
          : existing.purchaseOrderNo,
      supplierId:
        supplierId !== undefined
          ? supplierId
          : existing.supplierId,
      productId:
        productId !== undefined
          ? productId
          : existing.productId,
      returnDate:
        returnDate !== undefined
          ? returnDate
          : existing.returnDate,
      quantity:
        quantity !== undefined
          ? quantity
          : existing.quantity,
      refundAmount:
        refundAmount !== undefined
          ? refundAmount
          : existing.refundAmount,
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
        returnNo:
          validation.values.returnNo || existing.returnNo,
        purchaseOrderNo:
          validation.values.purchaseOrderNo,
        supplierId: validation.values.supplierId,
        productId: validation.values.productId,
        returnDate: validation.values.returnDate,
        quantity: validation.values.quantity,
        refundAmount: validation.values.refundAmount,
        ...(reason !== undefined && {
          reason: String(reason || "").trim() || null,
        }),
        ...(status && {
          status: normalizePurchaseReturnStatus(status),
        }),
      },
      include: PURCHASE_RETURN_INCLUDE,
    });

    return res.status(200).json({
      success: true,
      message: "Purchase return updated successfully",
      data: {
        return: purchaseReturn,
        row: mapPurchaseReturnRow(purchaseReturn),
      },
    });
  } catch (error) {
    next(error);
  }
};

const deletePurchaseReturn = async (req, res, next) => {
  try {
    const existing = await prisma.purchaseReturn.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Purchase return not found" });
    await prisma.purchaseReturn.delete({ where: { id: req.params.id } });
    return res.status(200).json({ success: true, message: "Purchase return deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPurchaseOptions,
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
};
