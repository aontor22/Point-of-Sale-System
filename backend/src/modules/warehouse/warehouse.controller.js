const prisma = require("../../config/prisma");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");


const toNumber = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") return fallback;

  const numberValue = Number(value);
  return Number.isNaN(numberValue) ? fallback : numberValue;
};

const toBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "ACTIVE" || value === "Active") return true;
  if (value === "false" || value === "INACTIVE" || value === "Inactive") return false;

  return Boolean(value);
};

const getWarehouses = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE" || status === "Active",
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { contactPerson: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { address: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [warehouses, total] = await Promise.all([
      prisma.warehouse.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
      }),
      prisma.warehouse.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Warehouses fetched successfully",
      data: {
        warehouses,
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

const getWarehouseById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!warehouse) {
      return res.status(404).json({
        success: false,
        message: "Warehouse not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Warehouse fetched successfully",
      data: { warehouse },
    });
  } catch (error) {
    next(error);
  }
};

const createWarehouse = async (req, res, next) => {
  try {
    const {
      name,
      contactPerson,
      phone,
      address,
      status,
      totalProducts,
      stock,
      qty,
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Warehouse name is required",
      });
    }

    const warehouse = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      companyId: req.user.companyId,
      entity: "warehouses",
      context: { warehouseName: name },
      persist: ({ image }) =>
        prisma.warehouse.create({
          data: {
            companyId: req.user.companyId,
            name,
            contactPerson: contactPerson || null,
            phone: phone || null,
            image,
            address: address || null,
            status: toBoolean(status, true),
            totalProducts: toNumber(totalProducts),
            stock: toNumber(stock),
            qty: toNumber(qty),
          },
        }),
    });

    return res.status(201).json({
      success: true,
      message: "Warehouse created successfully",
      data: { warehouse },
    });
  } catch (error) {
    next(error);
  }
};

const updateWarehouse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      name,
      contactPerson,
      phone,
      address,
      status,
      totalProducts,
      stock,
      qty,
    } = req.body;

    const existingWarehouse = await prisma.warehouse.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingWarehouse) {
      return res.status(404).json({
        success: false,
        message: "Warehouse not found",
      });
    }

    const warehouse = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      existingImage: existingWarehouse.image,
      companyId: req.user.companyId,
      entity: "warehouses",
      context: {
        warehouseId: id,
        warehouseName: name || existingWarehouse.name,
      },
      persist: ({ image, imageChanged }) =>
        prisma.warehouse.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(contactPerson !== undefined && { contactPerson }),
            ...(phone !== undefined && { phone }),
            ...(imageChanged && { image }),
            ...(address !== undefined && { address }),
            ...(status !== undefined && { status: toBoolean(status) }),
            ...(totalProducts !== undefined && {
              totalProducts: toNumber(totalProducts),
            }),
            ...(stock !== undefined && { stock: toNumber(stock) }),
            ...(qty !== undefined && { qty: toNumber(qty) }),
          },
        }),
    });

    return res.status(200).json({
      success: true,
      message: "Warehouse updated successfully",
      data: { warehouse },
    });
  } catch (error) {
    next(error);
  }
};

const deleteWarehouse = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingWarehouse = await prisma.warehouse.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingWarehouse) {
      return res.status(404).json({
        success: false,
        message: "Warehouse not found",
      });
    }

    const relatedProducts = await prisma.product.count({
      where: {
        warehouseId: id,
        companyId: req.user.companyId,
      },
    });

    if (relatedProducts > 0) {
      return res.status(400).json({
        success: false,
        message:
          "This warehouse has related products. Remove or transfer products before deleting",
      });
    }

    await prisma.warehouse.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingWarehouse.image);

    return res.status(200).json({
      success: true,
      message: "Warehouse deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWarehouses,
  getWarehouseById,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
};