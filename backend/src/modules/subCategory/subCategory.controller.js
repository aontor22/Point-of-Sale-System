const prisma = require("../../config/prisma");
const { getReferenceChoices } = require("../product/product-reference-access");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");

const normalizeNullable = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "" || value === "null" || value === "undefined") return null;
  return value;
};

const normalizeBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return ["true", "1", "yes", "active"].includes(String(value).toLowerCase());
};

const generateCode = async (companyId) => {
  const count = await prisma.subCategory.count({
    where: { companyId },
  });

  return `CT${String(count + 1).padStart(3, "0")}`;
};

const getSubCategories = async (req, res, next) => {
  try {
    const { search, categoryId, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(categoryId && { categoryId }),
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE",
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { code: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          {
            category: {
              name: { contains: search, mode: "insensitive" },
            },
          },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [subCategories, total] = await Promise.all([
      prisma.subCategory.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              products: true,
            },
          },
        },
      }),
      prisma.subCategory.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Sub categories fetched successfully",
      data: {
        subCategories,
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

const getSubCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const subCategory = await prisma.subCategory.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        category: true,
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!subCategory) {
      return res.status(404).json({
        success: false,
        message: "Sub category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sub category fetched successfully",
      data: { subCategory },
    });
  } catch (error) {
    next(error);
  }
};

const createSubCategory = async (req, res, next) => {
  try {
    const { name, categoryId, code, description, image, status } = req.body || {};

    if (!name || !categoryId) {
      return res.status(400).json({
        success: false,
        message: "Sub category name and category are required",
      });
    }

    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        companyId: req.user.companyId,
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const finalCode = code || (await generateCode(req.user.companyId));

    const existingSubCategory = await prisma.subCategory.findFirst({
      where: {
        companyId: req.user.companyId,
        code: finalCode,
      },
    });

    if (existingSubCategory) {
      return res.status(409).json({
        success: false,
        message: "Sub category code already exists",
        data: { subCategory: existingSubCategory },
      });
    }

    const subCategory = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body, ["imageUrl", "image"]),
      companyId: req.user.companyId,
      entity: "subcategories",
      context: {
        subCategoryCode: finalCode,
        subCategoryName: name,
        categoryId,
      },
      persist: ({ image: imageValue }) =>
        prisma.subCategory.create({
          data: {
            companyId: req.user.companyId,
            categoryId,
            name,
            code: finalCode,
            description: normalizeNullable(description),
            image: imageValue,
            status: normalizeBoolean(status, true),
          },
          include: { category: true },
        }),
    });

    return res.status(201).json({
      success: true,
      message: "Sub category created successfully",
      data: { subCategory },
    });
  } catch (error) {
    next(error);
  }
};

const updateSubCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, categoryId, code, description, image, status } = req.body || {};

    const existingSubCategory = await prisma.subCategory.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingSubCategory) {
      return res.status(404).json({
        success: false,
        message: "Sub category not found",
      });
    }

    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          companyId: req.user.companyId,
        },
      });

      if (!category) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }
    }

    if (code && code !== existingSubCategory.code) {
      const duplicateSubCategory = await prisma.subCategory.findFirst({
        where: {
          companyId: req.user.companyId,
          code,
          NOT: { id },
        },
      });

      if (duplicateSubCategory) {
        return res.status(409).json({
          success: false,
          message: "Sub category code already exists",
          data: { subCategory: duplicateSubCategory },
        });
      }
    }

    const subCategory = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body, ["imageUrl", "image"]),
      existingImage: existingSubCategory.image,
      companyId: req.user.companyId,
      entity: "subcategories",
      context: {
        subCategoryId: id,
        subCategoryCode: code || existingSubCategory.code,
        subCategoryName: name || existingSubCategory.name,
        categoryId: categoryId || existingSubCategory.categoryId,
      },
      persist: ({ image: imageValue, imageChanged }) =>
        prisma.subCategory.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(categoryId !== undefined && { categoryId }),
            ...(code !== undefined && { code }),
            ...(description !== undefined && {
              description: normalizeNullable(description),
            }),
            ...(imageChanged && { image: imageValue }),
            ...(status !== undefined && {
              status: normalizeBoolean(status, existingSubCategory.status),
            }),
          },
          include: { category: true },
        }),
    });

    return res.status(200).json({
      success: true,
      message: "Sub category updated successfully",
      data: { subCategory },
    });
  } catch (error) {
    next(error);
  }
};

const deleteSubCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingSubCategory = await prisma.subCategory.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!existingSubCategory) {
      return res.status(404).json({
        success: false,
        message: "Sub category not found",
      });
    }

    if (existingSubCategory._count.products > 0) {
      return res.status(400).json({
        success: false,
        message: "This sub category has related products. Remove products before deleting",
      });
    }

    await prisma.subCategory.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingSubCategory.image);

    return res.status(200).json({
      success: true,
      message: "Sub category deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const getSubCategoryOptions = async (req, res, next) => {
  try {
    const categories = await getReferenceChoices(prisma, req.user.companyId, "category", 100);
    return res.status(200).json({ success: true, data: { categories } });
  } catch (error) { next(error); }
};
module.exports = {
  getSubCategoryOptions,
  getSubCategories,
  getSubCategoryById,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
};
