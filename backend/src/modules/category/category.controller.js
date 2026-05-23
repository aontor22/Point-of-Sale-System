const prisma = require("../../config/prisma");

const generateSlug = (text) => {
  return text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
};

const getCategories = async (req, res, next) => {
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
          { slug: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: {
              products: true,
              subCategories: true,
            },
          },
        },
      }),
      prisma.category.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Categories fetched successfully",
      data: {
        categories,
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

const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const category = await prisma.category.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        subCategories: true,
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category fetched successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, slug, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required",
      });
    }

    const finalSlug = slug ? generateSlug(slug) : generateSlug(name);

    const existingCategory = await prisma.category.findFirst({
      where: {
        companyId: req.user.companyId,
        slug: finalSlug,
      },
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category slug already exists",
      });
    }

    const category = await prisma.category.create({
      data: {
        companyId: req.user.companyId,
        name,
        slug: finalSlug,
        status: status === undefined ? true : Boolean(status),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, slug, status } = req.body;

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    let finalSlug;

    if (slug !== undefined) {
      finalSlug = generateSlug(slug);
    } else if (name !== undefined) {
      finalSlug = generateSlug(name);
    }

    if (finalSlug && finalSlug !== existingCategory.slug) {
      const duplicateCategory = await prisma.category.findFirst({
        where: {
          companyId: req.user.companyId,
          slug: finalSlug,
          NOT: {
            id,
          },
        },
      });

      if (duplicateCategory) {
        return res.status(409).json({
          success: false,
          message: "Category slug already exists",
        });
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(finalSlug !== undefined && { slug: finalSlug }),
        ...(status !== undefined && { status: Boolean(status) }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: {
            products: true,
            subCategories: true,
          },
        },
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    if (existingCategory._count.products > 0 || existingCategory._count.subCategories > 0) {
      return res.status(400).json({
        success: false,
        message: "This category has related products or sub categories. Remove them before deleting",
      });
    }

    await prisma.category.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};