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

const getBrands = async (req, res, next) => {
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

    const [brands, total] = await Promise.all([
      prisma.brand.findMany({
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
      prisma.brand.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Brands fetched successfully",
      data: {
        brands,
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

const getBrandById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const brand = await prisma.brand.findFirst({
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

    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Brand fetched successfully",
      data: { brand },
    });
  } catch (error) {
    next(error);
  }
};

const createBrand = async (req, res, next) => {
  try {
    const { name, slug, image, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Brand name is required",
      });
    }

    const finalSlug = slug ? generateSlug(slug) : generateSlug(name);

    const existingBrand = await prisma.brand.findFirst({
      where: {
        companyId: req.user.companyId,
        slug: finalSlug,
      },
    });

    if (existingBrand) {
      return res.status(409).json({
        success: false,
        message: "Brand slug already exists",
        data: {
          brand: existingBrand,
        },
      });
    }

    const brand = await prisma.brand.create({
      data: {
        companyId: req.user.companyId,
        name,
        slug: finalSlug,
        image,
        status: status === undefined ? true : Boolean(status),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Brand created successfully",
      data: { brand },
    });
  } catch (error) {
    next(error);
  }
};

const updateBrand = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, slug, image, status } = req.body;

    const existingBrand = await prisma.brand.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingBrand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found",
      });
    }

    let finalSlug;

    if (slug !== undefined) {
      finalSlug = generateSlug(slug);
    } else if (name !== undefined) {
      finalSlug = generateSlug(name);
    }

    if (finalSlug && finalSlug !== existingBrand.slug) {
      const duplicateBrand = await prisma.brand.findFirst({
        where: {
          companyId: req.user.companyId,
          slug: finalSlug,
          NOT: {
            id,
          },
        },
      });

      if (duplicateBrand) {
        return res.status(409).json({
          success: false,
          message: "Brand slug already exists",
          data: {
            brand: duplicateBrand,
          },
        });
      }
    }

    const brand = await prisma.brand.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(finalSlug !== undefined && { slug: finalSlug }),
        ...(image !== undefined && { image }),
        ...(status !== undefined && { status: Boolean(status) }),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Brand updated successfully",
      data: { brand },
    });
  } catch (error) {
    next(error);
  }
};

const deleteBrand = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingBrand = await prisma.brand.findFirst({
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

    if (!existingBrand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found",
      });
    }

    if (existingBrand._count.products > 0) {
      return res.status(400).json({
        success: false,
        message: "This brand has related products. Remove products before deleting",
      });
    }

    await prisma.brand.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Brand deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
};