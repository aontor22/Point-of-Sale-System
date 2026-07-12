const prisma = require("../../config/prisma");

const getProductInclude = {
  warehouse: true,
  store: true,
  category: true,
  batches: {
    where: { status: true },
    orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
    take: 5,
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
      avatar: true,
      roleType: true,
      role: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
};


const BATCH_INCLUDE = {
  product: {
    include: {
      category: true,
      brand: true,
      unit: true,
    },
  },
  warehouse: true,
  store: true,
};

const toNumber = (value) => Number(value || 0);

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const makeBatchNo = () => `BATCH-${Date.now()}`;

const getExpiryStatus = (expiryDate) => {
  if (!expiryDate) return "no_expiry";
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate);
  expiry.setHours(0, 0, 0, 0);
  const days = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (days < 0) return "expired";
  if (days <= 30) return "expiring";
  return "ok";
};

const serializeBatch = (batch) => {
  const expiryDate = batch?.expiryDate ? new Date(batch.expiryDate) : null;
  const daysToExpiry = expiryDate
    ? Math.ceil((expiryDate.getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24))
    : null;

  return {
    ...batch,
    quantity: Number(batch?.quantity || 0),
    costPrice: Number(batch?.costPrice || 0),
    sellingPrice: batch?.sellingPrice == null ? null : Number(batch.sellingPrice),
    daysToExpiry,
    expiryStatus: getExpiryStatus(batch?.expiryDate),
  };
};

const getBatchWhere = (req) => {
  const { search, productId, warehouseId, storeId, status, expiryStatus } = req.query;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiringTo = new Date(today);
  expiringTo.setDate(expiringTo.getDate() + 30);

  const where = {
    companyId: req.user.companyId,
    ...(productId && productId !== "all" && { productId }),
    ...(warehouseId && warehouseId !== "all" && { warehouseId }),
    ...(storeId && storeId !== "all" && { storeId }),
    ...(status !== undefined && status !== "all" && { status: status === true || status === "true" || status === "ACTIVE" || status === "Active" }),
  };

  if (expiryStatus === "expired") {
    where.expiryDate = { lt: today };
  } else if (expiryStatus === "expiring") {
    where.expiryDate = { gte: today, lte: expiringTo };
    where.quantity = { gt: 0 };
  } else if (expiryStatus === "ok") {
    where.expiryDate = { gt: expiringTo };
  } else if (expiryStatus === "no_expiry") {
    where.expiryDate = null;
  }

  if (search) {
    where.OR = [
      { batchNo: { contains: search, mode: "insensitive" } },
      { product: { is: { name: { contains: search, mode: "insensitive" } } } },
      { product: { is: { sku: { contains: search, mode: "insensitive" } } } },
      { product: { is: { itemCode: { contains: search, mode: "insensitive" } } } },
    ];
  }

  return where;
};

const findExistingBatch = async (tx, { companyId, productId, batchNo, warehouseId, storeId }) => {
  return tx.productBatch.findFirst({
    where: {
      companyId,
      productId,
      batchNo,
      warehouseId: warehouseId || null,
      storeId: storeId || null,
      status: true,
    },
  });
};

const getManageStock = async (req, res, next) => {
  try {
    const { search, storeId, warehouseId, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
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

    const skip = (Number(page) - 1) * Number(limit);

    const [stocks, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { updatedAt: "desc" },
        include: getProductInclude,
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      success: true,
      message: "Manage stock fetched successfully",
      data: {
        stocks,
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

const getStockAdjustments = getManageStock;

const createStockAdjustment = async (req, res, next) => {
  try {
    const { productId, quantity, type = "increase", reason } = req.body;

    if (!productId || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: "Product and quantity are required",
      });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, companyId: req.user.companyId },
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const qty = Number(quantity || 0);
    const newQuantity =
      type === "decrease" ? product.quantity - qty : product.quantity + qty;

    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        quantity: Math.max(newQuantity, 0),
        createdById: req.user.id,
      },
      include: getProductInclude,
    });

    res.status(201).json({
      success: true,
      message: "Stock adjusted successfully",
      data: { adjustment: updated, reason },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockAdjustment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { quantity, warehouseId, storeId } = req.body;

    const product = await prisma.product.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(quantity !== undefined && { quantity: Number(quantity || 0) }),
        ...(warehouseId !== undefined && { warehouseId: warehouseId || null }),
        ...(storeId !== undefined && { storeId: storeId || null }),
        createdById: req.user.id,
      },
      include: getProductInclude,
    });

    res.json({
      success: true,
      message: "Stock adjustment updated successfully",
      data: { adjustment: updated },
    });
  } catch (error) {
    next(error);
  }
};

const deleteStockAdjustment = async (req, res, next) => {
  try {
    const { id } = req.params;

    await prisma.product.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: "Stock adjustment deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const getStockTransfers = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [transfers, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { updatedAt: "desc" },
        include: getProductInclude,
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      success: true,
      message: "Stock transfers fetched successfully",
      data: {
        transfers,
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

const createStockTransfer = async (req, res, next) => {
  try {
    const { productId, toWarehouseId, quantity } = req.body;

    if (!productId || !toWarehouseId || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: "Product, target warehouse and quantity are required",
      });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, companyId: req.user.companyId },
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        warehouseId: toWarehouseId,
        quantity: Number(quantity || product.quantity),
        createdById: req.user.id,
      },
      include: getProductInclude,
    });

    res.status(201).json({
      success: true,
      message: "Stock transferred successfully",
      data: { transfer: updated },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockTransfer = updateStockAdjustment;
const deleteStockTransfer = deleteStockAdjustment;

const getStockValuation = async (req, res, next) => {
  try {
    const { search, categoryId, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(categoryId && categoryId !== "all" && { categoryId }),
      ...(status !== undefined &&
        status !== "all" && {
          status: status === "true" || status === "ACTIVE" || status === "Active",
        }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total, allProducts] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { updatedAt: "desc" },
        include: getProductInclude,
      }),
      prisma.product.count({ where }),
      prisma.product.findMany({
        where: { companyId: req.user.companyId },
        select: { quantity: true, costPrice: true },
      }),
    ]);

    const inventoryValue = allProducts.reduce(
      (sum, item) => sum + Number(item.quantity || 0) * Number(item.costPrice || 0),
      0
    );

    res.json({
      success: true,
      message: "Stock valuation fetched successfully",
      data: {
        products,
        inventoryValue,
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


const getStockBatches = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = getBatchWhere(req);

    const [batches, total, summaryRows] = await Promise.all([
      prisma.productBatch.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
        include: BATCH_INCLUDE,
      }),
      prisma.productBatch.count({ where }),
      prisma.productBatch.findMany({
        where: { companyId: req.user.companyId, status: true },
        select: { quantity: true, costPrice: true, expiryDate: true },
      }),
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in30 = new Date(today);
    in30.setDate(in30.getDate() + 30);

    const summary = summaryRows.reduce(
      (acc, item) => {
        const qty = Number(item.quantity || 0);
        acc.totalQuantity += qty;
        acc.totalValue += qty * Number(item.costPrice || 0);
        if (item.expiryDate) {
          const expiry = new Date(item.expiryDate);
          if (expiry < today && qty > 0) acc.expired += 1;
          if (expiry >= today && expiry <= in30 && qty > 0) acc.expiring += 1;
        }
        return acc;
      },
      { totalQuantity: 0, totalValue: 0, expired: 0, expiring: 0 }
    );

    res.json({
      success: true,
      message: "Stock batches fetched successfully",
      data: {
        batches: batches.map(serializeBatch),
        summary,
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

const createStockBatch = async (req, res, next) => {
  try {
    const {
      productId,
      warehouseId,
      storeId,
      batchNo,
      quantity = 0,
      costPrice = 0,
      sellingPrice,
      manufacturedDate,
      expiryDate,
    } = req.body;

    if (!productId) {
      return res.status(400).json({ success: false, message: "Product is required" });
    }

    const qty = Number(quantity || 0);
    if (qty < 0) {
      return res.status(400).json({ success: false, message: "Quantity cannot be negative" });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, companyId: req.user.companyId, status: true },
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const normalizedBatchNo = String(batchNo || makeBatchNo()).trim();

    const batch = await prisma.$transaction(async (tx) => {
      const existing = await findExistingBatch(tx, {
        companyId: req.user.companyId,
        productId,
        batchNo: normalizedBatchNo,
        warehouseId,
        storeId,
      });

      const payload = {
        companyId: req.user.companyId,
        productId,
        warehouseId: warehouseId || product.warehouseId || null,
        storeId: storeId || product.storeId || null,
        batchNo: normalizedBatchNo,
        costPrice: Number(costPrice || product.costPrice || 0),
        sellingPrice: sellingPrice === undefined || sellingPrice === null || sellingPrice === "" ? null : Number(sellingPrice || 0),
        manufacturedDate: toDate(manufacturedDate),
        expiryDate: toDate(expiryDate),
        status: true,
        createdById: req.user.id,
      };

      const saved = existing
        ? await tx.productBatch.update({
            where: { id: existing.id },
            data: { ...payload, quantity: { increment: qty } },
            include: BATCH_INCLUDE,
          })
        : await tx.productBatch.create({
            data: { ...payload, quantity: qty },
            include: BATCH_INCLUDE,
          });

      if (qty > 0) {
        await tx.product.update({
          where: { id: productId },
          data: { quantity: { increment: qty } },
        });

        await tx.stockMovement.create({
          data: {
            companyId: req.user.companyId,
            productId,
            productBatchId: saved.id,
            warehouseId: payload.warehouseId,
            storeId: payload.storeId,
            type: "ADJUSTMENT_IN",
            quantity: qty,
            referenceNo: saved.batchNo,
            note: "Batch stock added",
            createdById: req.user.id,
          },
        });
      }

      return saved;
    });

    res.status(201).json({
      success: true,
      message: "Stock batch saved successfully",
      data: { batch: serializeBatch(batch) },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockBatch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      quantity,
      warehouseId,
      storeId,
      batchNo,
      costPrice,
      sellingPrice,
      manufacturedDate,
      expiryDate,
      status,
    } = req.body;

    const existing = await prisma.productBatch.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Stock batch not found" });
    }

    const nextQuantity = quantity === undefined ? existing.quantity : Number(quantity || 0);
    if (nextQuantity < 0) {
      return res.status(400).json({ success: false, message: "Quantity cannot be negative" });
    }

    const quantityDelta = nextQuantity - Number(existing.quantity || 0);

    const batch = await prisma.$transaction(async (tx) => {
      const saved = await tx.productBatch.update({
        where: { id },
        data: {
          ...(batchNo !== undefined && { batchNo: String(batchNo || existing.batchNo).trim() }),
          ...(warehouseId !== undefined && { warehouseId: warehouseId || null }),
          ...(storeId !== undefined && { storeId: storeId || null }),
          ...(costPrice !== undefined && { costPrice: Number(costPrice || 0) }),
          ...(sellingPrice !== undefined && { sellingPrice: sellingPrice === null || sellingPrice === "" ? null : Number(sellingPrice || 0) }),
          ...(manufacturedDate !== undefined && { manufacturedDate: toDate(manufacturedDate) }),
          ...(expiryDate !== undefined && { expiryDate: toDate(expiryDate) }),
          ...(status !== undefined && { status: status === true || status === "true" || status === "ACTIVE" || status === "Active" }),
          quantity: nextQuantity,
        },
        include: BATCH_INCLUDE,
      });

      if (quantityDelta !== 0) {
        await tx.product.update({
          where: { id: existing.productId },
          data: {
            quantity: quantityDelta > 0 ? { increment: quantityDelta } : { decrement: Math.abs(quantityDelta) },
          },
        });

        await tx.stockMovement.create({
          data: {
            companyId: req.user.companyId,
            productId: existing.productId,
            productBatchId: existing.id,
            warehouseId: saved.warehouseId,
            storeId: saved.storeId,
            type: quantityDelta > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
            quantity: Math.abs(quantityDelta),
            referenceNo: saved.batchNo,
            note: "Batch stock adjusted",
            createdById: req.user.id,
          },
        });
      }

      return saved;
    });

    res.json({ success: true, message: "Stock batch updated successfully", data: { batch: serializeBatch(batch) } });
  } catch (error) {
    next(error);
  }
};

const deleteStockBatch = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existing = await prisma.productBatch.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Stock batch not found" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.productBatch.update({ where: { id }, data: { status: false, quantity: 0 } });
      if (Number(existing.quantity || 0) > 0) {
        await tx.product.update({
          where: { id: existing.productId },
          data: { quantity: { decrement: Number(existing.quantity || 0) } },
        });
        await tx.stockMovement.create({
          data: {
            companyId: req.user.companyId,
            productId: existing.productId,
            productBatchId: existing.id,
            warehouseId: existing.warehouseId,
            storeId: existing.storeId,
            type: "ADJUSTMENT_OUT",
            quantity: Number(existing.quantity || 0),
            referenceNo: existing.batchNo,
            note: "Batch archived",
            createdById: req.user.id,
          },
        });
      }
    });

    res.json({ success: true, message: "Stock batch archived successfully" });
  } catch (error) {
    next(error);
  }
};

const getExpiringStockBatches = async (req, res, next) => {
  try {
    const days = Math.max(1, Number(req.query.days || 30));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const to = new Date(today);
    to.setDate(to.getDate() + days);

    const batches = await prisma.productBatch.findMany({
      where: {
        companyId: req.user.companyId,
        status: true,
        quantity: { gt: 0 },
        expiryDate: { gte: today, lte: to },
      },
      orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
      include: BATCH_INCLUDE,
    });

    res.json({
      success: true,
      message: "Expiring stock batches fetched successfully",
      data: { batches: batches.map(serializeBatch) },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getManageStock,
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
  getStockValuation,
  getStockBatches,
  createStockBatch,
  updateStockBatch,
  deleteStockBatch,
  getExpiringStockBatches,
};
