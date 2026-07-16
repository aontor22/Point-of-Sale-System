const prisma = require("../../config/prisma");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");

const normalizeText = (value) => {
  if (value === undefined || value === null) return undefined;

  const normalized = String(value).trim();
  return normalized || undefined;
};

const normalizeBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;

  return ["true", "1", "yes", "active"].includes(String(value).toLowerCase());
};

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
    const { name, slug, status } = req.body || {};
    const brandName = normalizeText(name);

    if (!brandName) {
      return res.status(400).json({
        success: false,
        message: "Brand name is required",
      });
    }

    const finalSlug = slug ? generateSlug(slug) : generateSlug(brandName);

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
        data: { brand: existingBrand },
      });
    }

    const brand = await persistWithManagedImage({
      file: getUploadedFile(req, [
        "logoFile",
        "brandLogo",
        "imageUpload",
        "imageFile",
        "image",
      ]),
      bodyImage: getBodyImageValue(req.body),
      companyId: req.user.companyId,
      entity: "brands",
      context: { brandSlug: finalSlug, brandName },
      persist: ({ image }) =>
        prisma.brand.create({
          data: {
            companyId: req.user.companyId,
            name: brandName,
            slug: finalSlug,
            image,
            status: normalizeBoolean(status, true),
          },
        }),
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
    const { name, slug, status } = req.body || {};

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
          NOT: { id },
        },
      });

      if (duplicateBrand) {
        return res.status(409).json({
          success: false,
          message: "Brand slug already exists",
          data: { brand: duplicateBrand },
        });
      }
    }

    const brand = await persistWithManagedImage({
      file: getUploadedFile(req, [
        "logoFile",
        "brandLogo",
        "imageUpload",
        "imageFile",
        "image",
      ]),
      bodyImage: getBodyImageValue(req.body),
      existingImage: existingBrand.image,
      companyId: req.user.companyId,
      entity: "brands",
      context: {
        brandId: id,
        brandSlug: finalSlug || existingBrand.slug,
        brandName: name || existingBrand.name,
      },
      persist: ({ image, imageChanged }) =>
        prisma.brand.update({
          where: { id },
          data: {
            ...(name !== undefined && { name: normalizeText(name) }),
            ...(finalSlug !== undefined && { slug: finalSlug }),
            ...(imageChanged && { image }),
            ...(status !== undefined && {
              status: normalizeBoolean(status, existingBrand.status),
            }),
          },
        }),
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
          select: { products: true },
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

    await prisma.brand.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingBrand.image);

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
