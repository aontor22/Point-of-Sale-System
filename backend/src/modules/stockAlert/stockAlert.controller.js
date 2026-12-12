const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const { allowedCategory } = require("../topbar/notification-access");
const {
  getSettingsBundle,
  toBoolean,
} = require("../../utils/settingsPolicy");

const { getReferenceChoices } = require("../product/product-reference-access");

const includeProduct = {
  warehouse: true,
  store: true,
  category: true,
  brand: true,
  unit: true,
};

// UserNotification is managed by Prisma migrations.
const ensureNotificationTable = async () => {};

const createNotificationIfMissing = async ({
  companyId,
  userId,
  createdById,
  title,
  message,
  type,
  category,
  actor,
  link,
}) => {
  if (!allowedCategory(actor, category)) return false;
  const existing = await prisma.$queryRawUnsafe(
    `SELECT "id"
     FROM "UserNotification"
     WHERE "companyId" IS NOT DISTINCT FROM $1
       AND "userId" IS NOT DISTINCT FROM $2
       AND "title" = $3
       AND "link" IS NOT DISTINCT FROM $4
       AND "category" = $5
       AND "createdAt" >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
     LIMIT 1`,
    companyId || null,
    userId || null,
    title,
    link || null, category
  );

  if (existing?.length) return false;

  await prisma.$executeRawUnsafe(
    `INSERT INTO "UserNotification"
     ("id", "companyId", "userId", "title", "message", "type", "link", "createdById", "category")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    randomUUID(),
    companyId || null,
    userId || null,
    title,
    message || null,
    String(type || "INFO").toUpperCase(),
    link || null,
    createdById || null, category
  );

  return true;
};

// Same location choices as the former Product Create lookup, without unrelated permissions/data.
const getStockAlertOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const [warehouses, stores] = await Promise.all([
      getReferenceChoices(prisma, companyId, "warehouse", 100),
      getReferenceChoices(prisma, companyId, "store", 100),
    ]);
    return res.status(200).json({ success: true, data: { warehouses, stores } });
  } catch (error) {
    next(error);
  }
};

const getStockAlertSettings = async (req, res, next) => {
  try {
    const {
      search,
      warehouseId,
      storeId,
      alertStatus,
      page = 1,
      limit = 10,
    } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      ...(warehouseId && warehouseId !== "all" && { warehouseId }),
      ...(storeId && storeId !== "all" && { storeId }),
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
      orderBy: { updatedAt: "desc" },
      include: includeProduct,
    });

    const filteredProducts = products.filter((item) => {
      if (alertStatus === "low") {
        return Number(item.quantity || 0) <= Number(item.quantityAlert || 0);
      }

      if (alertStatus === "normal") {
        return Number(item.quantity || 0) > Number(item.quantityAlert || 0);
      }

      return true;
    });

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const paginated = filteredProducts.slice(skip, skip + limitNumber);

    return res.status(200).json({
      success: true,
      message: "Stock alert settings fetched successfully",
      data: {
        settings: paginated,
        summary: {
          totalProducts: filteredProducts.length,
          lowStockProducts: products.filter(
            (item) => Number(item.quantity || 0) <= Number(item.quantityAlert || 0)
          ).length,
          normalProducts: products.filter(
            (item) => Number(item.quantity || 0) > Number(item.quantityAlert || 0)
          ).length,
        },
        pagination: {
          total: filteredProducts.length,
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(filteredProducts.length / limitNumber),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateStockAlertSetting = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { quantityAlert } = req.body;

    if (quantityAlert === undefined || quantityAlert === null) {
      return res.status(400).json({
        success: false,
        message: "Quantity alert is required",
      });
    }

    const product = await prisma.product.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        quantityAlert: Number(quantityAlert || 0),
      },
      include: includeProduct,
    });

    return res.status(200).json({
      success: true,
      message: "Stock alert setting updated successfully",
      data: {
        setting: updatedProduct,
      },
    });
  } catch (error) {
    next(error);
  }
};

const generateStockNotifications = async (req, res, next) => {
  try {
    await ensureNotificationTable();

    const companyId = req.user.companyId;
    const userId = req.user.id;
    const notificationPolicy = await getSettingsBundle({
      companyId,
      pages: [
        {
          name: "general",
          section: "general",
          page: "notifications",
          defaults: { lowStockAlert: true },
        },
        {
          name: "push",
          section: "app",
          page: "push-notifications",
          defaults: { enablePush: true, notifyStock: true },
        },
      ],
    });

    if (
      !toBoolean(notificationPolicy.push.enablePush, true) ||
      !toBoolean(notificationPolicy.push.notifyStock, true)
    ) {
      return res.status(200).json({
        success: true,
        message: "Stock notifications are disabled in settings",
        data: {
          created: 0,
          skipped: 0,
          lowStockProducts: 0,
          expiredBatches: 0,
          expiringSoonBatches: 0,
        },
      });
    }

    const now = new Date();
    const expiringUntil = new Date(now);
    expiringUntil.setDate(expiringUntil.getDate() + 30);

    const [products, batches] = await Promise.all([
      prisma.product.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { quantity: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
          quantityAlert: true,
        },
      }),
      prisma.productBatch.findMany({
        where: {
          companyId,
          status: true,
          quantity: { gt: 0 },
          expiryDate: {
            not: null,
            lte: expiringUntil,
          },
        },
        orderBy: { expiryDate: "asc" },
        take: 100,
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
            },
          },
        },
      }),
    ]);

    const lowStockProducts = toBoolean(
      notificationPolicy.general.lowStockAlert,
      true
    )
      ? products
          .filter(
            (product) =>
              Number(product.quantity || 0) <=
              Number(product.quantityAlert || 0)
          )
          .slice(0, 100)
      : [];

    const expiredBatches = batches.filter((batch) => batch.expiryDate && new Date(batch.expiryDate) < now);
    const expiringSoonBatches = batches.filter((batch) => batch.expiryDate && new Date(batch.expiryDate) >= now);

    let created = 0;
    let skipped = 0;

    for (const product of lowStockProducts) {
      const wasCreated = await createNotificationIfMissing({
        companyId,
        userId,
        createdById: userId,
        title: `Low stock: ${product.name}`,
        message: `${product.sku || "Product"} has ${Number(product.quantity || 0)} unit(s). Alert level: ${Number(product.quantityAlert || 0)}.`,
        type: "WARNING",
        category: "low-stock", actor: req.user,
        link: "/products/low-stock",
      });

      if (wasCreated) created += 1;
      else skipped += 1;
    }

    for (const batch of expiredBatches) {
      const expiryLabel = new Date(batch.expiryDate).toLocaleDateString("en-CA");
      const wasCreated = await createNotificationIfMissing({
        companyId,
        userId,
        createdById: userId,
        title: `Expired batch: ${batch.product?.name || batch.batchNo}`,
        message: `Batch ${batch.batchNo} (${batch.product?.sku || "No SKU"}) expired on ${expiryLabel}. Remaining quantity: ${batch.quantity}.`,
        type: "ERROR",
        category: "expiry", actor: req.user,
        link: "/stock/batches",
      });

      if (wasCreated) created += 1;
      else skipped += 1;
    }

    for (const batch of expiringSoonBatches) {
      const expiryLabel = new Date(batch.expiryDate).toLocaleDateString("en-CA");
      const wasCreated = await createNotificationIfMissing({
        companyId,
        userId,
        createdById: userId,
        title: `Batch expiring soon: ${batch.product?.name || batch.batchNo}`,
        message: `Batch ${batch.batchNo} (${batch.product?.sku || "No SKU"}) expires on ${expiryLabel}. Remaining quantity: ${batch.quantity}.`,
        type: "WARNING",
        category: "expiry", actor: req.user,
        link: "/stock/batches",
      });

      if (wasCreated) created += 1;
      else skipped += 1;
    }

    return res.status(200).json({
      success: true,
      message: "Stock notifications generated successfully",
      data: {
        created,
        skipped,
        lowStockProducts: lowStockProducts.length,
        expiredBatches: expiredBatches.length,
        expiringSoonBatches: expiringSoonBatches.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStockAlertSettings,
  getStockAlertOptions,
  updateStockAlertSetting,
  generateStockNotifications,
};
