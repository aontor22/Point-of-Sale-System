const { randomUUID } = require("node:crypto");
const prisma = require("../../config/prisma");
const { getReferenceChoices } = require("../product/product-reference-access");
const { getStockPageOptions } = require("./stock-page-options");
const { hasPermission } = require("../../middleware/permission.middleware");
const {
  createProduct: createStockProduct,
  deleteProduct: deleteStockProduct,
} = require("../product/product.controller");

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

const STOCK_ADJUSTMENT_INCLUDE = {
  product: {
    include: {
      category: true,
      brand: true,
      unit: true,
    },
  },
  productBatch: true,
};

const STOCK_TRANSFER_INCLUDE = {
  fromWarehouse: true,
  toWarehouse: true,
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
      avatar: true,
      roleType: true,
      role: {
        select: { id: true, name: true, slug: true },
      },
    },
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
    orderBy: { id: "asc" },
  },
};

async function runStockSerializable(work, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 30000,
      });
    } catch (error) {
      if (error?.code !== "P2034" || attempt === attempts) throw error;
    }
  }

  throw new Error("Serializable stock transaction failed");
}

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

const getStockIntegrityReport = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const [products, batchGroups, movementGroups] = await Promise.all([
      prisma.product.findMany({
        where: { companyId },
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
          status: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.productBatch.groupBy({
        by: ["productId"],
        where: { companyId, status: true },
        _sum: { quantity: true },
        _count: { _all: true },
      }),
      prisma.stockMovement.groupBy({
        by: ["productId", "type"],
        where: { companyId },
        _sum: { quantity: true },
      }),
    ]);

    const batchByProduct = new Map(
      batchGroups.map((row) => [
        row.productId,
        {
          quantity: Number(row._sum?.quantity || 0),
          count: Number(row._count?._all || 0),
        },
      ])
    );

    const incomingTypes = new Set([
      "PURCHASE",
      "ADJUSTMENT_IN",
      "TRANSFER_IN",
      "RETURN_IN",
    ]);
    const outgoingTypes = new Set([
      "SALE",
      "ADJUSTMENT_OUT",
      "TRANSFER_OUT",
      "RETURN_OUT",
      "DAMAGE",
      "EXPIRED",
    ]);
    const movementByProduct = new Map();
    for (const row of movementGroups) {
      const current = movementByProduct.get(row.productId) || {
        net: 0,
        count: 0,
      };
      const quantity = Number(row._sum?.quantity || 0);
      if (incomingTypes.has(row.type)) current.net += quantity;
      if (outgoingTypes.has(row.type)) current.net -= quantity;
      current.count += 1;
      movementByProduct.set(row.productId, current);
    }

    const rows = products.map((product) => {
      const productQuantity = Number(product.quantity || 0);
      const batch = batchByProduct.get(product.id) || { quantity: 0, count: 0 };
      const movement = movementByProduct.get(product.id) || { net: 0, count: 0 };
      const batchMismatch = productQuantity !== batch.quantity;
      const movementMismatch = movement.count > 0 && productQuantity !== movement.net;
      const stockWithoutBatch = productQuantity > 0 && batch.count === 0;

      return {
        productId: product.id,
        name: product.name,
        sku: product.sku,
        status: product.status,
        productQuantity,
        activeBatchCount: batch.count,
        activeBatchQuantity: batch.quantity,
        movementNetQuantity: movement.net,
        hasMovementHistory: movement.count > 0,
        batchMismatch,
        movementMismatch,
        stockWithoutBatch,
        healthy: !batchMismatch && !movementMismatch && !stockWithoutBatch,
      };
    });

    const mismatches = rows.filter((row) => !row.healthy);

    return res.status(200).json({
      success: true,
      message: "Stock integrity report generated successfully",
      data: {
        summary: {
          totalProducts: rows.length,
          healthyProducts: rows.length - mismatches.length,
          mismatchedProducts: mismatches.length,
          stockWithoutBatch: rows.filter((row) => row.stockWithoutBatch).length,
          batchMismatches: rows.filter((row) => row.batchMismatch).length,
          movementMismatches: rows.filter((row) => row.movementMismatch).length,
        },
        mismatches,
      },
    });
  } catch (error) {
    next(error);
  }
};

const stockPageOptions = mode => async (req, res, next) => {
  try {
    const data = await getStockPageOptions(prisma, req.user.companyId, mode);
    return res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};
const getManageStockOptions = stockPageOptions("manage");
const getStockBatchOptions = stockPageOptions("batches");

const getManageStock = async (req, res, next) => {
  try {
    const { search, categoryId, storeId, warehouseId, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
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

const createManageStock = createStockProduct;

const updateManageStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const requestedQuantity =
      body.quantity === undefined ? undefined : Number(body.quantity);
    if (
      requestedQuantity !== undefined &&
      (!Number.isInteger(requestedQuantity) || requestedQuantity < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a non-negative whole number",
      });
    }

    const requestedCost =
      body.costPrice === undefined ? undefined : Number(body.costPrice);
    if (
      requestedCost !== undefined &&
      (!Number.isFinite(requestedCost) || requestedCost < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Cost price must be a non-negative number",
      });
    }

    const requestedPrice =
      body.price === undefined ? undefined : Number(body.price);
    if (
      requestedPrice !== undefined &&
      (!Number.isFinite(requestedPrice) || requestedPrice < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Selling price must be a non-negative number",
      });
    }

    const product = await runStockSerializable(async (tx) => {
      // Re-read the product inside the Serializable transaction. The quantity
      // delta must always be based on the latest committed stock value.
      const existing = await tx.product.findFirst({
        where: { id, companyId: req.user.companyId },
      });

      if (!existing) throw createHttpError("Product not found", 404);

      const targetQuantity =
        requestedQuantity === undefined
          ? Number(existing.quantity || 0)
          : requestedQuantity;
      const nextCost =
        requestedCost === undefined
          ? Number(existing.costPrice || 0)
          : requestedCost;
      const nextPrice =
        requestedPrice === undefined
          ? Number(existing.price || 0)
          : requestedPrice;
      const requestedWarehouseId =
        body.warehouseId === undefined
          ? existing.warehouseId || null
          : body.warehouseId || null;
      const requestedStoreId =
        body.storeId === undefined
          ? existing.storeId || null
          : body.storeId || null;
      const locationChanged =
        requestedWarehouseId !== (existing.warehouseId || null) ||
        requestedStoreId !== (existing.storeId || null);

      if (
        targetQuantity > 0 &&
        nextCost !== Number(existing.costPrice || 0)
      ) {
        throw createHttpError(
          "Use Stock Valuation revaluation to change cost while stock is on hand.",
          409
        );
      }

      if (body.sku && String(body.sku).trim() !== existing.sku) {
        const duplicate = await tx.product.findFirst({
          where: {
            companyId: req.user.companyId,
            sku: String(body.sku).trim(),
            NOT: { id },
          },
          select: { id: true },
        });
        if (duplicate) throw createHttpError("Product SKU already exists", 409);
      }

      if (body.categoryId) {
        const category = await tx.category.findFirst({
          where: { id: body.categoryId, companyId: req.user.companyId },
          select: { id: true },
        });
        if (!category) throw createHttpError("Category not found", 404);
      }

      await validateLocation(
        tx,
        "warehouse",
        req.user.companyId,
        requestedWarehouseId,
        "Warehouse"
      );
      await validateLocation(
        tx,
        "store",
        req.user.companyId,
        requestedStoreId,
        "Store"
      );

      if (locationChanged) {
        const batchStock = await tx.productBatch.aggregate({
          where: {
            companyId: req.user.companyId,
            productId: id,
            status: true,
          },
          _sum: { quantity: true },
        });
        if (
          Number(existing.quantity || 0) > 0 ||
          Number(batchStock._sum?.quantity || 0) > 0
        ) {
          throw createHttpError(
            "Stock location cannot be changed while inventory is on hand. Use Stock Transfer, or reduce stock to zero first.",
            409
          );
        }
      }

      const delta = targetQuantity - Number(existing.quantity || 0);
      let batch = null;

      if (delta !== 0) {
        if (body.productBatchId) {
          batch = await tx.productBatch.findFirst({
            where: {
              id: body.productBatchId,
              companyId: req.user.companyId,
              productId: id,
              status: true,
            },
          });
          if (!batch) {
            throw createHttpError(
              "Selected stock batch was not found for this product",
              400
            );
          }
        } else {
          const activeBatches = await tx.productBatch.findMany({
            where: { companyId: req.user.companyId, productId: id, status: true },
            orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
            take: 2,
          });
          if (activeBatches.length > 1) {
            throw createHttpError(
              "This product has multiple batches. Use Stock Adjustment and select the exact batch.",
              409
            );
          }
          batch = activeBatches[0] || null;
        }

        if (!batch) {
          batch = await tx.productBatch.create({
            data: {
              companyId: req.user.companyId,
              productId: id,
              warehouseId: requestedWarehouseId,
              storeId: requestedStoreId,
              batchNo: `MANAGE-${existing.sku}-${Date.now()}`,
              quantity: Number(existing.quantity || 0),
              costPrice: Number(existing.costPrice || 0),
              sellingPrice: Number(existing.price || 0),
              status: true,
              createdById: req.user.id,
            },
          });

          const movementRows = await tx.stockMovement.findMany({
            where: { companyId: req.user.companyId, productId: id },
            select: { type: true, quantity: true },
          });
          const incomingTypes = new Set([
            "PURCHASE",
            "ADJUSTMENT_IN",
            "TRANSFER_IN",
            "RETURN_IN",
          ]);
          const outgoingTypes = new Set([
            "SALE",
            "ADJUSTMENT_OUT",
            "TRANSFER_OUT",
            "RETURN_OUT",
            "DAMAGE",
            "EXPIRED",
          ]);
          const movementNet = movementRows.reduce((sum, movement) => {
            const movementQuantity = Number(movement.quantity || 0);
            if (incomingTypes.has(movement.type)) return sum + movementQuantity;
            if (outgoingTypes.has(movement.type)) return sum - movementQuantity;
            return sum;
          }, 0);
          const movementCorrection =
            Number(existing.quantity || 0) - movementNet;

          if (movementCorrection !== 0) {
            await tx.stockMovement.create({
              data: {
                companyId: req.user.companyId,
                productId: id,
                productBatchId: batch.id,
                warehouseId: batch.warehouseId,
                storeId: batch.storeId,
                type:
                  movementCorrection < 0 ? "ADJUSTMENT_OUT" : "ADJUSTMENT_IN",
                quantity: Math.abs(movementCorrection),
                referenceNo: batch.batchNo,
                note:
                  "Legacy aggregate stock and movement history linked to a batch before managed adjustment",
                createdById: req.user.id,
              },
            });
          }
        }

        const adjustment = await tx.stockAdjustment.create({
          data: {
            companyId: req.user.companyId,
            productId: id,
            productBatchId: batch.id,
            warehouseId: batch.warehouseId,
            storeId: batch.storeId,
            type: delta > 0 ? "INCREASE" : "DECREASE",
            quantity: Math.abs(delta),
            reason: String(body.reason || "Manage Stock quantity change").trim(),
            date: new Date(),
            createdById: req.user.id,
          },
        });

        await applyStockEffect(tx, {
          companyId: req.user.companyId,
          userId: req.user.id,
          productId: id,
          productBatchId: batch.id,
          warehouseId: batch.warehouseId,
          storeId: batch.storeId,
          type: adjustment.type,
          quantity: adjustment.quantity,
          referenceNo: `MANAGE-${adjustment.id}`,
          note: adjustment.reason,
          requireBatchForManagedProduct: true,
        });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: String(body.name).trim() }),
          ...(body.sku !== undefined && { sku: String(body.sku).trim() }),
          ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
          ...(body.warehouseId !== undefined && {
            warehouseId: requestedWarehouseId,
          }),
          ...(body.storeId !== undefined && { storeId: requestedStoreId }),
          ...(body.costPrice !== undefined && { costPrice: nextCost }),
          ...(body.price !== undefined && { price: nextPrice }),
          ...(body.quantityAlert !== undefined && {
            quantityAlert: Number(body.quantityAlert || 0),
          }),
          createdById: req.user.id,
        },
        include: getProductInclude,
      });
    });

    return res.status(200).json({
      success: true,
      message: "Manage stock updated with batch and movement history",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

const deleteManageStock = deleteStockProduct;

const normalizeAdjustmentType = (value) => {
  const normalized = String(value || "INCREASE")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  const map = {
    IN: "INCREASE",
    INCREASE: "INCREASE",
    ADJUSTMENT_IN: "INCREASE",
    OUT: "DECREASE",
    DECREASE: "DECREASE",
    ADJUSTMENT_OUT: "DECREASE",
    DAMAGE: "DAMAGE",
    EXPIRED: "EXPIRED",
  };

  return map[normalized] || "INCREASE";
};

const getAdjustmentDirection = (type) =>
  normalizeAdjustmentType(type) === "INCREASE" ? 1 : -1;

const getAdjustmentMovementType = (type) => {
  const normalized = normalizeAdjustmentType(type);
  if (normalized === "INCREASE") return "ADJUSTMENT_IN";
  if (normalized === "DAMAGE") return "DAMAGE";
  if (normalized === "EXPIRED") return "EXPIRED";
  return "ADJUSTMENT_OUT";
};

const getReversalMovementType = (type) =>
  getAdjustmentDirection(type) > 0 ? "ADJUSTMENT_OUT" : "ADJUSTMENT_IN";

const createHttpError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizePositiveInteger = (value, fieldLabel = "Quantity") => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw createHttpError(`${fieldLabel} must be a positive whole number`, 400);
  }
  return parsed;
};

const normalizePageParams = (page, limit) => {
  const normalizedPage = Math.max(1, Number(page) || 1);
  const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  return {
    page: normalizedPage,
    limit: normalizedLimit,
    skip: (normalizedPage - 1) * normalizedLimit,
  };
};

const buildStockAdjustmentWhere = (req) => {
  const {
    search,
    warehouseId,
    storeId,
    productId,
    type,
    startDate,
    endDate,
  } = req.query;

  const where = {
    companyId: req.user.companyId,
    ...(warehouseId && warehouseId !== "all" && { warehouseId }),
    ...(storeId && storeId !== "all" && { storeId }),
    ...(productId && productId !== "all" && { productId }),
    ...(type && type !== "all" && { type: normalizeAdjustmentType(type) }),
  };

  const dateFilter = {};
  const start = toDate(startDate);
  const end = toDate(endDate);
  if (start) {
    start.setHours(0, 0, 0, 0);
    dateFilter.gte = start;
  }
  if (end) {
    end.setHours(23, 59, 59, 999);
    dateFilter.lte = end;
  }
  if (Object.keys(dateFilter).length) where.date = dateFilter;

  if (search) {
    where.OR = [
      { reason: { contains: search, mode: "insensitive" } },
      {
        product: {
          is: { name: { contains: search, mode: "insensitive" } },
        },
      },
      {
        product: {
          is: { sku: { contains: search, mode: "insensitive" } },
        },
      },
      {
        product: {
          is: { itemCode: { contains: search, mode: "insensitive" } },
        },
      },
      {
        productBatch: {
          is: { batchNo: { contains: search, mode: "insensitive" } },
        },
      },
    ];
  }

  return where;
};

const hydrateStockAdjustments = async (adjustments, companyId) => {
  const warehouseIds = Array.from(
    new Set(adjustments.map((item) => item.warehouseId).filter(Boolean))
  );
  const storeIds = Array.from(
    new Set(adjustments.map((item) => item.storeId).filter(Boolean))
  );
  const creatorIds = Array.from(
    new Set(adjustments.map((item) => item.createdById).filter(Boolean))
  );

  const [warehouses, stores, creators] = await Promise.all([
    warehouseIds.length
      ? prisma.warehouse.findMany({
          where: { companyId, id: { in: warehouseIds } },
          select: { id: true, name: true },
        })
      : [],
    storeIds.length
      ? prisma.store.findMany({
          where: { companyId, id: { in: storeIds } },
          select: { id: true, name: true },
        })
      : [],
    creatorIds.length
      ? prisma.user.findMany({
          where: { companyId, id: { in: creatorIds } },
          select: {
            id: true,
            fullName: true,
            email: true,
            avatar: true,
            roleType: true,
            role: {
              select: { id: true, name: true, slug: true },
            },
          },
        })
      : [],
  ]);

  const warehouseById = new Map(warehouses.map((item) => [item.id, item]));
  const storeById = new Map(stores.map((item) => [item.id, item]));
  const creatorById = new Map(creators.map((item) => [item.id, item]));

  return adjustments.map((item) => ({
    ...item,
    quantity: Number(item.quantity || 0),
    signedQuantity:
      getAdjustmentDirection(item.type) * Number(item.quantity || 0),
    warehouse: warehouseById.get(item.warehouseId) || null,
    store: storeById.get(item.storeId) || null,
    createdBy: creatorById.get(item.createdById) || null,
  }));
};

const getStockAdjustmentOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    // Product and batch choices are only needed to create or edit; viewers receive filter locations only.
    const canChoose = hasPermission(req.user, "stock.adjustments.create") || hasPermission(req.user, "stock.adjustments.update");

    const [products, batches, warehouses, stores] = await Promise.all([
      canChoose ? prisma.product.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
          warehouseId: true,
          storeId: true,
        },
      }) : [],
      canChoose ? prisma.productBatch.findMany({
        where: { companyId, status: true },
        orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          productId: true,
          batchNo: true,
          quantity: true,
          warehouseId: true,
          storeId: true,
          expiryDate: true,
          product: {
            select: { id: true, name: true, sku: true },
          },
        },
      }) : [],
      prisma.warehouse.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.store.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Stock adjustment options fetched successfully",
      data: { products, batches, warehouses, stores },
    });
  } catch (error) {
    next(error);
  }
};

// Lookup data for the Stock Transfer page. Same company-scoped contract the page used before Step 13E5B;
// kept independent so stock adjustment rights never change what a transfer form can load.
const getStockTransferOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const [products, batches, warehouses, stores] = await Promise.all([
      prisma.product.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
          warehouseId: true,
          storeId: true,
        },
      }),
      prisma.productBatch.findMany({
        where: { companyId, status: true },
        orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          productId: true,
          batchNo: true,
          quantity: true,
          warehouseId: true,
          storeId: true,
          expiryDate: true,
          product: {
            select: { id: true, name: true, sku: true },
          },
        },
      }),
      prisma.warehouse.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.store.findMany({
        where: { companyId, status: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Stock transfer options fetched successfully",
      data: { products, batches, warehouses, stores },
    });
  } catch (error) {
    next(error);
  }
};
const getStockAdjustments = async (req, res, next) => {
  try {
    const where = buildStockAdjustmentWhere(req);
    const pagination = normalizePageParams(req.query.page, req.query.limit);

    const [adjustments, total, grouped] = await Promise.all([
      prisma.stockAdjustment.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: STOCK_ADJUSTMENT_INCLUDE,
      }),
      prisma.stockAdjustment.count({ where }),
      prisma.stockAdjustment.groupBy({
        by: ["type"],
        where,
        _sum: { quantity: true },
        _count: { _all: true },
      }),
    ]);

    const hydrated = await hydrateStockAdjustments(
      adjustments,
      req.user.companyId
    );

    const summary = grouped.reduce(
      (result, row) => {
        const type = normalizeAdjustmentType(row.type);
        const quantity = Number(row._sum?.quantity || 0);
        const count = Number(row._count?._all || 0);

        result.totalAdjustments += count;
        if (getAdjustmentDirection(type) > 0) {
          result.increaseQuantity += quantity;
          result.netQuantity += quantity;
        } else {
          result.decreaseQuantity += quantity;
          result.netQuantity -= quantity;
        }

        if (type === "DAMAGE") result.damageQuantity += quantity;
        if (type === "EXPIRED") result.expiredQuantity += quantity;
        return result;
      },
      {
        totalAdjustments: 0,
        increaseQuantity: 0,
        decreaseQuantity: 0,
        damageQuantity: 0,
        expiredQuantity: 0,
        netQuantity: 0,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Stock adjustments fetched successfully",
      data: {
        adjustments: hydrated,
        summary,
        pagination: {
          total,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const validateLocation = async (db, model, companyId, id, label) => {
  if (!id) return null;
  const record = await db[model].findFirst({
    where: { id, companyId },
    select: { id: true, name: true },
  });
  if (!record) throw createHttpError(`${label} was not found in your company`, 400);
  return record;
};

const getAdjustmentContext = async (
  db,
  { companyId, productId, productBatchId, warehouseId, storeId },
  {
    requireBatchForManagedProduct = true,
    requireActiveProduct = true,
    requireActiveBatch = true,
  } = {}
) => {
  const product = await db.product.findFirst({
    where: {
      id: productId,
      companyId,
      ...(requireActiveProduct && { status: true }),
    },
  });
  if (!product) throw createHttpError("Product not found", 404);

  let batch = null;
  if (productBatchId) {
    batch = await db.productBatch.findFirst({
      where: {
        id: productBatchId,
        companyId,
        productId,
        ...(requireActiveBatch && { status: true }),
      },
    });
    if (!batch) {
      throw createHttpError(
        "Stock batch was not found for the selected product",
        400
      );
    }
  } else if (requireBatchForManagedProduct) {
    const activeBatchCount = await db.productBatch.count({
      where: { companyId, productId, status: true },
    });
    if (activeBatchCount > 0) {
      throw createHttpError(
        "A stock batch is required for this batch-managed product",
        400
      );
    }
  }

  if (batch?.warehouseId && warehouseId && batch.warehouseId !== warehouseId) {
    throw createHttpError("Selected warehouse does not match the stock batch", 400);
  }
  if (batch?.storeId && storeId && batch.storeId !== storeId) {
    throw createHttpError("Selected store does not match the stock batch", 400);
  }

  const effectiveWarehouseId =
    batch?.warehouseId || warehouseId || product.warehouseId || null;
  const effectiveStoreId = batch?.storeId || storeId || product.storeId || null;

  await validateLocation(
    db,
    "warehouse",
    companyId,
    effectiveWarehouseId,
    "Warehouse"
  );
  await validateLocation(db, "store", companyId, effectiveStoreId, "Store");

  return {
    product,
    batch,
    warehouseId: effectiveWarehouseId,
    storeId: effectiveStoreId,
  };
};

const applyStockEffect = async (
  tx,
  {
    companyId,
    userId,
    productId,
    productBatchId,
    warehouseId,
    storeId,
    type,
    quantity,
    referenceNo,
    note,
    movementType,
    requireBatchForManagedProduct = true,
    requireActiveProduct = true,
    requireActiveBatch = true,
  }
) => {
  const context = await getAdjustmentContext(
    tx,
    {
      companyId,
      productId,
      productBatchId,
      warehouseId,
      storeId,
    },
    {
      requireBatchForManagedProduct,
      requireActiveProduct,
      requireActiveBatch,
    }
  );

  const direction = getAdjustmentDirection(type);

  if (direction > 0) {
    await tx.product.update({
      where: { id: productId },
      data: {
        quantity: { increment: quantity },
        createdById: userId,
      },
    });
  } else {
    const productUpdate = await tx.product.updateMany({
      where: {
        id: productId,
        companyId,
        quantity: { gte: quantity },
      },
      data: {
        quantity: { decrement: quantity },
        createdById: userId,
      },
    });

    if (!productUpdate.count) {
      throw createHttpError("Insufficient product stock for this adjustment", 409);
    }
  }

  if (context.batch) {
    if (direction > 0) {
      await tx.productBatch.update({
        where: { id: context.batch.id },
        data: { quantity: { increment: quantity } },
      });
    } else {
      const batchUpdate = await tx.productBatch.updateMany({
        where: {
          id: context.batch.id,
          companyId,
          quantity: { gte: quantity },
        },
        data: { quantity: { decrement: quantity } },
      });

      if (!batchUpdate.count) {
        throw createHttpError("Insufficient stock in the selected batch", 409);
      }
    }
  }

  await tx.stockMovement.create({
    data: {
      companyId,
      productId,
      productBatchId: context.batch?.id || null,
      warehouseId: context.warehouseId,
      storeId: context.storeId,
      type: movementType || getAdjustmentMovementType(type),
      quantity,
      referenceNo,
      note,
      createdById: userId,
    },
  });

  return context;
};

const createStockAdjustment = async (req, res, next) => {
  try {
    const {
      productId,
      productBatchId,
      warehouseId,
      storeId,
      quantity,
      type = "INCREASE",
      reason,
      date,
    } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: "Product is required",
      });
    }

    const normalizedQuantity = normalizePositiveInteger(quantity);
    const normalizedType = normalizeAdjustmentType(type);
    const adjustmentDate = date ? toDate(date) : new Date();
    if (!adjustmentDate) {
      return res.status(400).json({
        success: false,
        message: "Adjustment date is invalid",
      });
    }

    const adjustment = await prisma.$transaction(async (tx) => {
      const context = await getAdjustmentContext(tx, {
        companyId: req.user.companyId,
        productId,
        productBatchId: productBatchId || null,
        warehouseId: warehouseId || null,
        storeId: storeId || null,
      });

      const created = await tx.stockAdjustment.create({
        data: {
          companyId: req.user.companyId,
          productId,
          productBatchId: context.batch?.id || null,
          warehouseId: context.warehouseId,
          storeId: context.storeId,
          type: normalizedType,
          quantity: normalizedQuantity,
          reason: String(reason || "").trim() || null,
          date: adjustmentDate,
          createdById: req.user.id,
        },
        include: STOCK_ADJUSTMENT_INCLUDE,
      });

      await applyStockEffect(tx, {
        companyId: req.user.companyId,
        userId: req.user.id,
        productId,
        productBatchId: context.batch?.id || null,
        warehouseId: context.warehouseId,
        storeId: context.storeId,
        type: normalizedType,
        quantity: normalizedQuantity,
        referenceNo: `ADJ-${created.id}`,
        note: created.reason || "Manual stock adjustment",
        requireBatchForManagedProduct: true,
      });

      return created;
    });

    const [hydrated] = await hydrateStockAdjustments(
      [adjustment],
      req.user.companyId
    );

    return res.status(201).json({
      success: true,
      message: "Stock adjustment created successfully",
      data: { adjustment: hydrated },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockAdjustment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.stockAdjustment.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Stock adjustment not found",
      });
    }

    const merged = {
      productId: req.body.productId ?? existing.productId,
      productBatchId:
        req.body.productBatchId !== undefined
          ? req.body.productBatchId || null
          : existing.productBatchId,
      warehouseId:
        req.body.warehouseId !== undefined
          ? req.body.warehouseId || null
          : existing.warehouseId,
      storeId:
        req.body.storeId !== undefined
          ? req.body.storeId || null
          : existing.storeId,
      quantity:
        req.body.quantity !== undefined
          ? normalizePositiveInteger(req.body.quantity)
          : Number(existing.quantity),
      type: normalizeAdjustmentType(req.body.type ?? existing.type),
      reason:
        req.body.reason !== undefined
          ? String(req.body.reason || "").trim() || null
          : existing.reason,
      date:
        req.body.date !== undefined
          ? toDate(req.body.date)
          : existing.date,
    };

    if (!merged.date) {
      return res.status(400).json({
        success: false,
        message: "Adjustment date is invalid",
      });
    }

    const adjustment = await prisma.$transaction(async (tx) => {
      const current = await tx.stockAdjustment.findFirst({
        where: { id, companyId: req.user.companyId },
      });
      if (!current) throw createHttpError("Stock adjustment not found", 404);

      await applyStockEffect(tx, {
        companyId: req.user.companyId,
        userId: req.user.id,
        productId: current.productId,
        productBatchId: current.productBatchId,
        warehouseId: current.warehouseId,
        storeId: current.storeId,
        type:
          getAdjustmentDirection(current.type) > 0
            ? "DECREASE"
            : "INCREASE",
        quantity: Number(current.quantity),
        referenceNo: `ADJ-REV-${current.id}`,
        note: "Stock adjustment update reversal",
        movementType: getReversalMovementType(current.type),
        requireBatchForManagedProduct: false,
        requireActiveProduct: false,
        requireActiveBatch: false,
      });

      const nextContext = await getAdjustmentContext(tx, {
        companyId: req.user.companyId,
        productId: merged.productId,
        productBatchId: merged.productBatchId,
        warehouseId: merged.warehouseId,
        storeId: merged.storeId,
      });

      await applyStockEffect(tx, {
        companyId: req.user.companyId,
        userId: req.user.id,
        productId: merged.productId,
        productBatchId: nextContext.batch?.id || null,
        warehouseId: nextContext.warehouseId,
        storeId: nextContext.storeId,
        type: merged.type,
        quantity: merged.quantity,
        referenceNo: `ADJ-UPD-${current.id}`,
        note: merged.reason || "Updated stock adjustment",
        requireBatchForManagedProduct: true,
      });

      return tx.stockAdjustment.update({
        where: { id },
        data: {
          productId: merged.productId,
          productBatchId: nextContext.batch?.id || null,
          warehouseId: nextContext.warehouseId,
          storeId: nextContext.storeId,
          type: merged.type,
          quantity: merged.quantity,
          reason: merged.reason,
          date: merged.date,
          createdById: req.user.id,
        },
        include: STOCK_ADJUSTMENT_INCLUDE,
      });
    });

    const [hydrated] = await hydrateStockAdjustments(
      [adjustment],
      req.user.companyId
    );

    return res.status(200).json({
      success: true,
      message: "Stock adjustment updated successfully",
      data: { adjustment: hydrated },
    });
  } catch (error) {
    next(error);
  }
};

const deleteStockAdjustment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.stockAdjustment.findFirst({
      where: { id, companyId: req.user.companyId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Stock adjustment not found",
      });
    }

    await prisma.$transaction(async (tx) => {
      const current = await tx.stockAdjustment.findFirst({
        where: { id, companyId: req.user.companyId },
      });
      if (!current) throw createHttpError("Stock adjustment not found", 404);

      await applyStockEffect(tx, {
        companyId: req.user.companyId,
        userId: req.user.id,
        productId: current.productId,
        productBatchId: current.productBatchId,
        warehouseId: current.warehouseId,
        storeId: current.storeId,
        type:
          getAdjustmentDirection(current.type) > 0
            ? "DECREASE"
            : "INCREASE",
        quantity: Number(current.quantity),
        referenceNo: `ADJ-DEL-${current.id}`,
        note: "Stock adjustment deletion reversal",
        movementType: getReversalMovementType(current.type),
        requireBatchForManagedProduct: false,
        requireActiveProduct: false,
        requireActiveBatch: false,
      });

      await tx.stockAdjustment.delete({ where: { id } });
    });

    return res.status(200).json({
      success: true,
      message: "Stock adjustment reversed and deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const serializeStockTransfer = (transfer) => ({
  ...transfer,
  itemCount: transfer.items?.length || 0,
  totalQuantity: (transfer.items || []).reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  ),
  items: (transfer.items || []).map((item) => ({
    ...item,
    quantity: Number(item.quantity || 0),
  })),
});

const getStockTransfers = async (req, res, next) => {
  try {
    const { search } = req.query;
    const pagination = normalizePageParams(req.query.page, req.query.limit);

    const where = {
      companyId: req.user.companyId,
      ...(search && {
        OR: [
          { referenceNo: { contains: search, mode: "insensitive" } },
          {
            fromWarehouse: {
              is: { name: { contains: search, mode: "insensitive" } },
            },
          },
          {
            toWarehouse: {
              is: { name: { contains: search, mode: "insensitive" } },
            },
          },
          {
            items: {
              some: {
                product: {
                  is: { name: { contains: search, mode: "insensitive" } },
                },
              },
            },
          },
          {
            items: {
              some: {
                product: {
                  is: { sku: { contains: search, mode: "insensitive" } },
                },
              },
            },
          },
          {
            items: {
              some: {
                productBatch: {
                  is: { batchNo: { contains: search, mode: "insensitive" } },
                },
              },
            },
          },
        ],
      }),
    };

    const [transfers, total] = await Promise.all([
      prisma.stockTransfer.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: STOCK_TRANSFER_INCLUDE,
      }),
      prisma.stockTransfer.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Stock transfers fetched successfully",
      data: {
        transfers: transfers.map(serializeStockTransfer),
        pagination: {
          total,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createStockTransfer = async (req, res, next) => {
  try {
    const {
      productId,
      productBatchId,
      fromWarehouseId,
      toWarehouseId,
      quantity,
      referenceNo,
      date,
    } = req.body || {};

    if (!productId || !productBatchId || !toWarehouseId) {
      return res.status(400).json({
        success: false,
        message:
          "Product, source stock batch and target warehouse are required",
      });
    }

    const normalizedQuantity = normalizePositiveInteger(quantity);
    const transferDate = date ? toDate(date) : new Date();
    if (!transferDate) {
      return res.status(400).json({
        success: false,
        message: "Transfer date is invalid",
      });
    }

    const normalizedReference = String(referenceNo || "").trim();
    if (normalizedReference.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Reference number must be 100 characters or fewer",
      });
    }

    const transfer = await runStockSerializable(async (tx) => {
      const sourceBatch = await tx.productBatch.findFirst({
        where: {
          id: productBatchId,
          companyId: req.user.companyId,
          productId,
          status: true,
        },
        include: { product: true, warehouse: true },
      });

      if (!sourceBatch) {
        throw createHttpError(
          "Source stock batch was not found for this product",
          404
        );
      }
      if (!sourceBatch.product?.status) {
        throw createHttpError("Product is inactive", 409);
      }
      if (!sourceBatch.warehouseId) {
        throw createHttpError(
          "The selected batch is not assigned to a source warehouse",
          409
        );
      }
      if (
        fromWarehouseId &&
        fromWarehouseId !== sourceBatch.warehouseId
      ) {
        throw createHttpError(
          "Source warehouse does not match the selected stock batch",
          400
        );
      }
      if (sourceBatch.warehouseId === toWarehouseId) {
        throw createHttpError(
          "Source and target warehouses must be different",
          400
        );
      }

      if (!sourceBatch.warehouse?.status) {
        throw createHttpError("Source warehouse is inactive", 409);
      }

      const targetWarehouse = await tx.warehouse.findFirst({
        where: {
          id: toWarehouseId,
          companyId: req.user.companyId,
          status: true,
        },
        select: { id: true, name: true },
      });
      if (!targetWarehouse) {
        throw createHttpError(
          "Active target warehouse was not found in your company",
          400
        );
      }

      const sourceUpdate = await tx.productBatch.updateMany({
        where: {
          id: sourceBatch.id,
          companyId: req.user.companyId,
          productId,
          status: true,
          quantity: { gte: normalizedQuantity },
        },
        data: { quantity: { decrement: normalizedQuantity } },
      });
      if (!sourceUpdate.count) {
        throw createHttpError(
          "Insufficient stock in the selected source batch",
          409
        );
      }

      let destinationBatch = await tx.productBatch.findFirst({
        where: {
          companyId: req.user.companyId,
          productId,
          batchNo: sourceBatch.batchNo,
          warehouseId: toWarehouseId,
          storeId: sourceBatch.storeId || null,
          status: true,
        },
      });

      if (destinationBatch) {
        destinationBatch = await tx.productBatch.update({
          where: { id: destinationBatch.id },
          data: {
            quantity: { increment: normalizedQuantity },
            costPrice: sourceBatch.costPrice,
            sellingPrice: sourceBatch.sellingPrice,
            manufacturedDate: sourceBatch.manufacturedDate,
            expiryDate: sourceBatch.expiryDate,
            status: true,
          },
        });
      } else {
        destinationBatch = await tx.productBatch.create({
          data: {
            companyId: req.user.companyId,
            productId,
            warehouseId: toWarehouseId,
            storeId: sourceBatch.storeId || null,
            batchNo: sourceBatch.batchNo,
            quantity: normalizedQuantity,
            costPrice: sourceBatch.costPrice,
            sellingPrice: sourceBatch.sellingPrice,
            manufacturedDate: sourceBatch.manufacturedDate,
            expiryDate: sourceBatch.expiryDate,
            status: true,
            createdById: req.user.id,
          },
        });
      }

      const generatedReference = `TRF-${Date.now()}-${randomUUID()
        .replaceAll("-", "")
        .slice(0, 8)
        .toUpperCase()}`;
      const finalReference = normalizedReference || generatedReference;

      const duplicateReference = await tx.stockTransfer.findFirst({
        where: { referenceNo: finalReference },
        select: { id: true },
      });
      if (duplicateReference) {
        throw createHttpError("Stock transfer reference already exists", 409);
      }

      const created = await tx.stockTransfer.create({
        data: {
          companyId: req.user.companyId,
          fromWarehouseId: sourceBatch.warehouseId,
          toWarehouseId,
          referenceNo: finalReference,
          date: transferDate,
          createdById: req.user.id,
          items: {
            create: {
              productId,
              productBatchId: sourceBatch.id,
              quantity: normalizedQuantity,
            },
          },
        },
        include: STOCK_TRANSFER_INCLUDE,
      });

      await tx.stockMovement.createMany({
        data: [
          {
            companyId: req.user.companyId,
            productId,
            productBatchId: sourceBatch.id,
            warehouseId: sourceBatch.warehouseId,
            storeId: sourceBatch.storeId,
            type: "TRANSFER_OUT",
            quantity: normalizedQuantity,
            referenceNo: finalReference,
            note: `Stock transfer to ${targetWarehouse.name}`,
            createdById: req.user.id,
            createdAt: transferDate,
          },
          {
            companyId: req.user.companyId,
            productId,
            productBatchId: destinationBatch.id,
            warehouseId: toWarehouseId,
            storeId: destinationBatch.storeId,
            type: "TRANSFER_IN",
            quantity: normalizedQuantity,
            referenceNo: finalReference,
            note: `Stock transfer from ${sourceBatch.warehouse?.name || sourceBatch.warehouseId}`,
            createdById: req.user.id,
            createdAt: transferDate,
          },
        ],
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Stock transferred successfully",
      data: { transfer: serializeStockTransfer(transfer) },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockTransfer = async (_req, res) =>
  res.status(409).json({
    success: false,
    message:
      "Posted stock transfers are immutable. Create a reverse transfer and then post the corrected transfer.",
  });

const deleteStockTransfer = async (_req, res) =>
  res.status(409).json({
    success: false,
    message:
      "Posted stock transfers cannot be deleted because batch and movement history must remain auditable.",
  });

const getStockValuationOptions = async (req, res, next) => {
  try {
    const categories = await getReferenceChoices(prisma, req.user.companyId, "category", 100);
    return res.status(200).json({ success: true, data: { categories } });
  } catch (error) {
    next(error);
  }
};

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
        where,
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

const createStockValuation = async (_req, res) =>
  res.status(405).json({
    success: false,
    message: "Create products from Products or Manage Stock. Stock Valuation is read-only except for cost revaluation.",
  });

const revalueStockValuation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const newCostPrice = Number(req.body?.costPrice);
    const reason = String(req.body?.reason || "").trim();
    const requestId = String(req.body?.requestId || "").trim();

    if (!Number.isFinite(newCostPrice) || newCostPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "New cost price must be a non-negative number",
      });
    }
    if (reason.length < 3) {
      return res.status(400).json({
        success: false,
        message: "A revaluation reason is required",
      });
    }

    const referenceNo = requestId
      ? `REVALUE-${requestId}`
      : `REVALUE-${id}-${Date.now()}`;

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id, companyId: req.user.companyId },
      });
      if (!product) throw createHttpError("Product not found", 404);

      const existingMovement = requestId
        ? await tx.stockMovement.findFirst({
            where: {
              companyId: req.user.companyId,
              productId: id,
              referenceNo,
            },
          })
        : null;
      if (existingMovement) {
        let existingAudit = null;
        try {
          existingAudit = JSON.parse(existingMovement.note || "null");
        } catch (_error) {
          existingAudit = null;
        }

        if (
          !existingAudit ||
          existingAudit.action !== "STOCK_REVALUATION" ||
          Number(existingAudit.newCostPrice) !== newCostPrice ||
          String(existingAudit.reason || "") !== reason
        ) {
          throw createHttpError(
            "This revaluation request ID was already used with a different payload",
            409
          );
        }

        return {
          product: await tx.product.findFirst({
            where: { id, companyId: req.user.companyId },
            include: getProductInclude,
          }),
          oldCostPrice: Number(existingAudit.oldCostPrice || 0),
          newCostPrice: Number(existingAudit.newCostPrice || 0),
          inventoryQuantity: Number(existingAudit.inventoryQuantity || 0),
          duplicate: true,
        };
      }

      const oldCostPrice = Number(product.costPrice || 0);
      const inventoryQuantity = Number(product.quantity || 0);

      await tx.product.update({
        where: { id },
        data: { costPrice: newCostPrice },
      });

      await tx.productBatch.updateMany({
        where: { companyId: req.user.companyId, productId: id, status: true },
        data: { costPrice: newCostPrice },
      });

      await tx.stockMovement.create({
        data: {
          companyId: req.user.companyId,
          productId: id,
          warehouseId: product.warehouseId,
          storeId: product.storeId,
          type: "ADJUSTMENT_IN",
          quantity: 0,
          referenceNo,
          note: JSON.stringify({
            action: "STOCK_REVALUATION",
            oldCostPrice,
            newCostPrice,
            inventoryQuantity,
            oldInventoryValue: oldCostPrice * inventoryQuantity,
            newInventoryValue: newCostPrice * inventoryQuantity,
            reason,
          }),
          createdById: req.user.id,
        },
      });

      return {
        product: await tx.product.findFirst({
          where: { id, companyId: req.user.companyId },
          include: getProductInclude,
        }),
        oldCostPrice,
        newCostPrice,
        inventoryQuantity,
        duplicate: false,
      };
    });

    return res.status(200).json({
      success: true,
      message: result.duplicate
        ? "Stock revaluation request was already processed"
        : "Stock cost revalued successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateStockValuation = revalueStockValuation;
const deleteStockValuation = async (_req, res) =>
  res.status(405).json({
    success: false,
    message: "Products cannot be deleted from Stock Valuation.",
  });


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
      await validateLocation(tx, "warehouse", req.user.companyId, warehouseId || product.warehouseId, "Warehouse");
      await validateLocation(tx, "store", req.user.companyId, storeId || product.storeId, "Store");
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

    if (costPrice !== undefined) {
      const nextCostPrice = Number(costPrice || 0);
      if (!Number.isFinite(nextCostPrice) || nextCostPrice < 0) {
        return res.status(400).json({
          success: false,
          message: "Cost price must be a non-negative number",
        });
      }
      if (
        Number(existing.quantity || 0) > 0 &&
        nextCostPrice !== Number(existing.costPrice || 0)
      ) {
        return res.status(409).json({
          success: false,
          message:
            "Use Stock Valuation revaluation to change the cost of stock on hand.",
        });
      }
    }

    const quantityDelta = nextQuantity - Number(existing.quantity || 0);

    const batch = await prisma.$transaction(async (tx) => {
      if (warehouseId !== undefined) await validateLocation(tx, "warehouse", req.user.companyId, warehouseId, "Warehouse");
      if (storeId !== undefined) await validateLocation(tx, "store", req.user.companyId, storeId, "Store");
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
  getStockIntegrityReport,
  getManageStock,
  getManageStockOptions,
  getStockBatchOptions,
  createManageStock,
  updateManageStock,
  deleteManageStock,
  getStockAdjustmentOptions,
  getStockTransferOptions,
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
  getStockValuation,
  getStockValuationOptions,
  createStockValuation,
  updateStockValuation,
  revalueStockValuation,
  deleteStockValuation,
  getStockBatches,
  createStockBatch,
  updateStockBatch,
  deleteStockBatch,
  getExpiringStockBatches,
};
