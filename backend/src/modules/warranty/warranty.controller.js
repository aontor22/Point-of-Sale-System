const prisma = require("../../config/prisma");

const getWarranties = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE",
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          { duration: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [warranties, total] = await Promise.all([
      prisma.warranty.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: {
              products: true,
            },
          },
        },
      }),
      prisma.warranty.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Warranties fetched successfully",
      data: {
        warranties,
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

const getWarrantyById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const warranty = await prisma.warranty.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!warranty) {
      return res.status(404).json({
        success: false,
        message: "Warranty not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Warranty fetched successfully",
      data: { warranty },
    });
  } catch (error) {
    next(error);
  }
};

const createWarranty = async (req, res, next) => {
  try {
    const { name, description, duration, status } = req.body;

    if (!name || !duration) {
      return res.status(400).json({
        success: false,
        message: "Warranty name and duration are required",
      });
    }

    const existingWarranty = await prisma.warranty.findFirst({
      where: {
        companyId: req.user.companyId,
        name,
      },
    });

    if (existingWarranty) {
      return res.status(409).json({
        success: false,
        message: "Warranty already exists",
        data: {
          warranty: existingWarranty,
        },
      });
    }

    const warranty = await prisma.warranty.create({
      data: {
        companyId: req.user.companyId,
        name,
        description,
        duration,
        status: status === undefined ? true : Boolean(status),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Warranty created successfully",
      data: { warranty },
    });
  } catch (error) {
    next(error);
  }
};

const updateWarranty = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, duration, status } = req.body;

    const existingWarranty = await prisma.warranty.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingWarranty) {
      return res.status(404).json({
        success: false,
        message: "Warranty not found",
      });
    }

    if (name && name !== existingWarranty.name) {
      const duplicateWarranty = await prisma.warranty.findFirst({
        where: {
          companyId: req.user.companyId,
          name,
          NOT: {
            id,
          },
        },
      });

      if (duplicateWarranty) {
        return res.status(409).json({
          success: false,
          message: "Warranty already exists",
          data: {
            warranty: duplicateWarranty,
          },
        });
      }
    }

    const warranty = await prisma.warranty.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(duration !== undefined && { duration }),
        ...(status !== undefined && { status: Boolean(status) }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Warranty updated successfully",
      data: { warranty },
    });
  } catch (error) {
    next(error);
  }
};

const deleteWarranty = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingWarranty = await prisma.warranty.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!existingWarranty) {
      return res.status(404).json({
        success: false,
        message: "Warranty not found",
      });
    }

    if (existingWarranty._count.products > 0) {
      return res.status(400).json({
        success: false,
        message: "This warranty has related products. Remove products before deleting",
      });
    }

    await prisma.warranty.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Warranty deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWarranties,
  getWarrantyById,
  createWarranty,
  updateWarranty,
  deleteWarranty,
};