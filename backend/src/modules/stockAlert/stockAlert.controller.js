const prisma = require("../../config/prisma");

const includeProduct = {
  warehouse: true,
  store: true,
  category: true,
  brand: true,
  unit: true,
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

module.exports = {
  getStockAlertSettings,
  updateStockAlertSetting,
};