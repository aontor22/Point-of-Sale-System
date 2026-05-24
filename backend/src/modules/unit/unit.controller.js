const prisma = require("../../config/prisma");

const getUnits = async (req, res, next) => {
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
          { shortName: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [units, total] = await Promise.all([
      prisma.unit.findMany({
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
      prisma.unit.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Units fetched successfully",
      data: {
        units,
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

const getUnitById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const unit = await prisma.unit.findFirst({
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

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Unit not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Unit fetched successfully",
      data: { unit },
    });
  } catch (error) {
    next(error);
  }
};

const createUnit = async (req, res, next) => {
  try {
    const { name, shortName, status } = req.body;

    if (!name || !shortName) {
      return res.status(400).json({
        success: false,
        message: "Unit name and short name are required",
      });
    }

    const existingUnit = await prisma.unit.findFirst({
      where: {
        companyId: req.user.companyId,
        OR: [{ name }, { shortName }],
      },
    });

    if (existingUnit) {
      return res.status(409).json({
        success: false,
        message: "Unit name or short name already exists",
        data: {
          unit: existingUnit,
        },
      });
    }

    const unit = await prisma.unit.create({
      data: {
        companyId: req.user.companyId,
        name,
        shortName,
        status: status === undefined ? true : Boolean(status),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Unit created successfully",
      data: { unit },
    });
  } catch (error) {
    next(error);
  }
};

const updateUnit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, shortName, status } = req.body;

    const existingUnit = await prisma.unit.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingUnit) {
      return res.status(404).json({
        success: false,
        message: "Unit not found",
      });
    }

    if (
      (name && name !== existingUnit.name) ||
      (shortName && shortName !== existingUnit.shortName)
    ) {
      const duplicateUnit = await prisma.unit.findFirst({
        where: {
          companyId: req.user.companyId,
          OR: [
            ...(name ? [{ name }] : []),
            ...(shortName ? [{ shortName }] : []),
          ],
          NOT: {
            id,
          },
        },
      });

      if (duplicateUnit) {
        return res.status(409).json({
          success: false,
          message: "Unit name or short name already exists",
          data: {
            unit: duplicateUnit,
          },
        });
      }
    }

    const unit = await prisma.unit.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(shortName !== undefined && { shortName }),
        ...(status !== undefined && { status: Boolean(status) }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Unit updated successfully",
      data: { unit },
    });
  } catch (error) {
    next(error);
  }
};

const deleteUnit = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingUnit = await prisma.unit.findFirst({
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

    if (!existingUnit) {
      return res.status(404).json({
        success: false,
        message: "Unit not found",
      });
    }

    if (existingUnit._count.products > 0) {
      return res.status(400).json({
        success: false,
        message: "This unit has related products. Remove products before deleting",
      });
    }

    await prisma.unit.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Unit deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUnits,
  getUnitById,
  createUnit,
  updateUnit,
  deleteUnit,
};