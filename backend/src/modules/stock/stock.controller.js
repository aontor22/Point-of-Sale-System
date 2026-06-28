const prisma = require("../../config/prisma");

const getProductInclude = {
  warehouse: true,
  store: true,
  category: true,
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
};
