const prisma = require("../../config/prisma");
const { assertPlanResourceCapacity } = require("../../utils/subscriptionPolicy");

const parseStoreStatus = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return ["true", "1", "yes", "active"].includes(String(value).trim().toLowerCase());
};

const getStores = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && {
        status: parseStoreStatus(status),
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { userName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [stores, total, totalStores, activeStores] = await Promise.all([
      prisma.store.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
      }),
      prisma.store.count({ where }),
      prisma.store.count({ where: { companyId: req.user.companyId } }),
      prisma.store.count({ where: { companyId: req.user.companyId, status: true } }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Stores fetched successfully",
      data: {
        stores,
        summary: { totalStores, activeStores },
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

const getStoreById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const store = await prisma.store.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Store fetched successfully",
      data: { store },
    });
  } catch (error) {
    next(error);
  }
};

const createStore = async (req, res, next) => {
  try {
    const { name, userName, email, phone, address, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Store name is required",
      });
    }

    const normalizedStatus = parseStoreStatus(status, true);
    if (normalizedStatus) {
      await assertPlanResourceCapacity({
        companyId: req.user.companyId,
        subscription: req.subscription,
        resource: "stores",
      });
    }

    const store = await prisma.store.create({
      data: {
        companyId: req.user.companyId,
        name,
        userName,
        email,
        phone,
        address,
        status: normalizedStatus,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Store created successfully",
      data: { store },
    });
  } catch (error) {
    next(error);
  }
};

const updateStore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, userName, email, phone, address, status } = req.body;

    const existingStore = await prisma.store.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingStore) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    const normalizedStatus = status === undefined ? undefined : parseStoreStatus(status);
    if (!existingStore.status && normalizedStatus === true) {
      await assertPlanResourceCapacity({
        companyId: req.user.companyId,
        subscription: req.subscription,
        resource: "stores",
      });
    }

    const store = await prisma.store.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(userName !== undefined && { userName }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address }),
        ...(normalizedStatus !== undefined && { status: normalizedStatus }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Store updated successfully",
      data: { store },
    });
  } catch (error) {
    next(error);
  }
};

const deleteStore = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingStore = await prisma.store.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingStore) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    await prisma.store.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Store deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStores,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
};