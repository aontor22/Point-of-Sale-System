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

const getProducts = async (req, res, next) => {
  try {
    const {
      search,
      categoryId,
      subCategoryId,
      brandId,
      storeId,
      warehouseId,
      status,
      page = 1,
      limit = 10,
    } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(categoryId && { categoryId }),
      ...(subCategoryId && { subCategoryId }),
      ...(brandId && { brandId }),
      ...(storeId && { storeId }),
      ...(warehouseId && { warehouseId }),
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE",
      }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
          { barcodeSymbology: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
        include: {
          store: true,
          warehouse: true,
          category: true,
          subCategory: true,
          brand: true,
          unit: true,
          warranty: true,
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: {
        products,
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

const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        store: true,
        warehouse: true,
        category: true,
        subCategory: true,
        brand: true,
        unit: true,
        warranty: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const {
      storeId,
      warehouseId,
      name,
      slug,
      sku,
      sellingType,
      categoryId,
      subCategoryId,
      brandId,
      unitId,
      itemCode,
      barcodeSymbology,
      description,
      productType,
      quantity,
      quantityAlert,
      costPrice,
      price,
      taxType,
      discountType,
      discountValue,
      image,
      warrantyId,
      manufacturer,
      manufacturedDate,
      expiryDate,
      status,
    } = req.body;

    if (!name || !sku || !categoryId || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Product name, SKU, category, and price are required",
      });
    }

    const existingProduct = await prisma.product.findFirst({
      where: {
        companyId: req.user.companyId,
        sku,
      },
    });

    if (existingProduct) {
      return res.status(409).json({
        success: false,
        message: "Product SKU already exists",
        data: { product: existingProduct },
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

    const finalSlug = slug ? generateSlug(slug) : generateSlug(name);

    const product = await prisma.product.create({
      data: {
        companyId: req.user.companyId,
        storeId: storeId || null,
        warehouseId: warehouseId || null,
        name,
        slug: finalSlug,
        sku,
        sellingType,
        categoryId,
        subCategoryId: subCategoryId || null,
        brandId: brandId || null,
        unitId: unitId || null,
        itemCode,
        barcodeSymbology,
        description,
        productType: productType || "SIMPLE",
        quantity: Number(quantity || 0),
        quantityAlert: Number(quantityAlert || 0),
        costPrice: Number(costPrice || 0),
        price: Number(price),
        taxType,
        discountType,
        discountValue:
          discountValue === undefined || discountValue === null || discountValue === ""
            ? null
            : Number(discountValue),
        image,
        warrantyId: warrantyId || null,
        manufacturer,
        manufacturedDate: manufacturedDate ? new Date(manufacturedDate) : null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        status: status === undefined ? true : Boolean(status),
        createdById: req.user.id,
      },
      include: {
        store: true,
        warehouse: true,
        category: true,
        subCategory: true,
        brand: true,
        unit: true,
        warranty: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingProduct = await prisma.product.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const {
      storeId,
      warehouseId,
      name,
      slug,
      sku,
      sellingType,
      categoryId,
      subCategoryId,
      brandId,
      unitId,
      itemCode,
      barcodeSymbology,
      description,
      productType,
      quantity,
      quantityAlert,
      costPrice,
      price,
      taxType,
      discountType,
      discountValue,
      image,
      warrantyId,
      manufacturer,
      manufacturedDate,
      expiryDate,
      status,
    } = req.body;

    if (sku && sku !== existingProduct.sku) {
      const duplicateProduct = await prisma.product.findFirst({
        where: {
          companyId: req.user.companyId,
          sku,
          NOT: { id },
        },
      });

      if (duplicateProduct) {
        return res.status(409).json({
          success: false,
          message: "Product SKU already exists",
          data: { product: duplicateProduct },
        });
      }
    }

    let finalSlug;
    if (slug !== undefined) {
      finalSlug = generateSlug(slug);
    } else if (name !== undefined) {
      finalSlug = generateSlug(name);
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(storeId !== undefined && { storeId: storeId || null }),
        ...(warehouseId !== undefined && { warehouseId: warehouseId || null }),
        ...(name !== undefined && { name }),
        ...(finalSlug !== undefined && { slug: finalSlug }),
        ...(sku !== undefined && { sku }),
        ...(sellingType !== undefined && { sellingType }),
        ...(categoryId !== undefined && { categoryId }),
        ...(subCategoryId !== undefined && { subCategoryId: subCategoryId || null }),
        ...(brandId !== undefined && { brandId: brandId || null }),
        ...(unitId !== undefined && { unitId: unitId || null }),
        ...(itemCode !== undefined && { itemCode }),
        ...(barcodeSymbology !== undefined && { barcodeSymbology }),
        ...(description !== undefined && { description }),
        ...(productType !== undefined && { productType }),
        ...(quantity !== undefined && { quantity: Number(quantity) }),
        ...(quantityAlert !== undefined && { quantityAlert: Number(quantityAlert) }),
        ...(costPrice !== undefined && { costPrice: Number(costPrice) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(taxType !== undefined && { taxType }),
        ...(discountType !== undefined && { discountType }),
        ...(discountValue !== undefined && {
          discountValue:
            discountValue === null || discountValue === "" ? null : Number(discountValue),
        }),
        ...(image !== undefined && { image }),
        ...(warrantyId !== undefined && { warrantyId: warrantyId || null }),
        ...(manufacturer !== undefined && { manufacturer }),
        ...(manufacturedDate !== undefined && {
          manufacturedDate: manufacturedDate ? new Date(manufacturedDate) : null,
        }),
        ...(expiryDate !== undefined && {
          expiryDate: expiryDate ? new Date(expiryDate) : null,
        }),
        ...(status !== undefined && { status: Boolean(status) }),
      },
      include: {
        store: true,
        warehouse: true,
        category: true,
        subCategory: true,
        brand: true,
        unit: true,
        warranty: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingProduct = await prisma.product.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await prisma.product.delete({
      where: { id },
    });

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};