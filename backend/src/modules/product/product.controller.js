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

const normalizeProductType = (value) => {
  if (value === "VARIABLE" || value === "variable") return "VARIABLE";
  return "SIMPLE";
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

const getBarcodeQrOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const [stores, warehouses] = await Promise.all([
      prisma.store.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
        },
      }),
      prisma.warehouse.findMany({
        where: {
          companyId,
          status: true,
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
        },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Barcode QR options fetched successfully",
      data: {
        stores,
        warehouses,
        paperSizes: [
          { label: "A4", value: "a4" },
          { label: "A5", value: "a5" },
          { label: "Label Sheet", value: "label" },
        ],
      },
    });
  } catch (error) {
    next(error);
  }
};

const searchBarcodeQrProducts = async (req, res, next) => {
  try {
    const {
      search = "",
      storeId,
      warehouseId,
      page = 1,
      limit = 10,
    } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      ...(storeId && { storeId }),
      ...(warehouseId && { warehouseId }),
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
        select: {
          id: true,
          name: true,
          sku: true,
          itemCode: true,
          barcodeSymbology: true,
          quantity: true,
          price: true,
          image: true,
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          warehouse: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully for barcode QR",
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

const createProduct = async (req, res, next) => {
  try {
    const {
      storeId,
      warehouseId,
      name,
      productName,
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

    const finalName = name || productName;

    if (!finalName || !sku || !categoryId || price === undefined || price === "") {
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

    const finalSlug = slug ? generateSlug(slug) : generateSlug(finalName);

    const product = await prisma.product.create({
      data: {
        companyId: req.user.companyId,
        storeId: storeId || null,
        warehouseId: warehouseId || null,
        name: finalName,
        slug: finalSlug,
        sku,
        sellingType: sellingType || null,
        categoryId,
        subCategoryId: subCategoryId || null,
        brandId: brandId || null,
        unitId: unitId || null,
        itemCode: itemCode || null,
        barcodeSymbology: barcodeSymbology || null,
        description: description || null,
        productType: normalizeProductType(productType),
        quantity: Number(quantity || 0),
        quantityAlert: Number(quantityAlert || 0),
        costPrice: Number(costPrice || 0),
        price: Number(price),
        taxType: taxType || null,
        discountType: discountType || null,
        discountValue:
          discountValue === undefined ||
          discountValue === null ||
          discountValue === ""
            ? null
            : Number(discountValue),
        image: image || null,
        warrantyId: warrantyId || null,
        manufacturer: manufacturer || null,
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
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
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
      productName,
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

    if (categoryId !== undefined && categoryId) {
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

    const finalName = name !== undefined ? name : productName;

    let finalSlug;
    if (slug !== undefined) {
      finalSlug = generateSlug(slug);
    } else if (finalName !== undefined) {
      finalSlug = generateSlug(finalName);
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(storeId !== undefined && { storeId: storeId || null }),
        ...(warehouseId !== undefined && { warehouseId: warehouseId || null }),
        ...(finalName !== undefined && { name: finalName }),
        ...(finalSlug !== undefined && { slug: finalSlug }),
        ...(sku !== undefined && { sku }),
        ...(sellingType !== undefined && { sellingType }),
        ...(categoryId !== undefined && { categoryId }),
        ...(subCategoryId !== undefined && {
          subCategoryId: subCategoryId || null,
        }),
        ...(brandId !== undefined && { brandId: brandId || null }),
        ...(unitId !== undefined && { unitId: unitId || null }),
        ...(itemCode !== undefined && { itemCode: itemCode || null }),
        ...(barcodeSymbology !== undefined && {
          barcodeSymbology: barcodeSymbology || null,
        }),
        ...(description !== undefined && { description: description || null }),
        ...(productType !== undefined && {
          productType: normalizeProductType(productType),
        }),
        ...(quantity !== undefined && { quantity: Number(quantity || 0) }),
        ...(quantityAlert !== undefined && {
          quantityAlert: Number(quantityAlert || 0),
        }),
        ...(costPrice !== undefined && { costPrice: Number(costPrice || 0) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(taxType !== undefined && { taxType: taxType || null }),
        ...(discountType !== undefined && {
          discountType: discountType || null,
        }),
        ...(discountValue !== undefined && {
          discountValue:
            discountValue === null || discountValue === ""
              ? null
              : Number(discountValue),
        }),
        ...(image !== undefined && { image: image || null }),
        ...(warrantyId !== undefined && { warrantyId: warrantyId || null }),
        ...(manufacturer !== undefined && {
          manufacturer: manufacturer || null,
        }),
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
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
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

const generateSku = async (req, res, next) => {
  try {
    let sku;
    let existingProduct = true;

    while (existingProduct) {
      sku = `SKU-${Date.now().toString().slice(-7)}-${Math.floor(
        100 + Math.random() * 900
      )}`;

      existingProduct = await prisma.product.findFirst({
        where: {
          companyId: req.user.companyId,
          sku,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "SKU generated successfully",
      data: { sku },
    });
  } catch (error) {
    next(error);
  }
};

const generateItemCode = async (req, res, next) => {
  try {
    const itemCode = `ITM-${Date.now().toString().slice(-7)}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    return res.status(200).json({
      success: true,
      message: "Item code generated successfully",
      data: { itemCode },
    });
  } catch (error) {
    next(error);
  }
};

const getExpiredProducts = async (req, res, next) => {
  try {
    const {
      search,
      page = 1,
      limit = 10,
      startDate,
      endDate,
    } = req.query;

    const today = new Date();

    const where = {
      companyId: req.user.companyId,
      status: true,
      expiryDate: {
        not: null,
        lte: today,
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      },
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { expiryDate: "asc" },
        include: {
          store: true,
          warehouse: true,
          category: true,
          brand: true,
          unit: true,
          warranty: true,
        },
      }),
      prisma.product.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Expired products fetched successfully",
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

const getLowStockProducts = async (req, res, next) => {
  try {
    const {
      search,
      categoryId,
      storeId,
      warehouseId,
      page = 1,
      limit = 10,
    } = req.query;

    const where = {
      companyId: req.user.companyId,
      status: true,
      quantity: {
        lte: prisma.product.fields.quantityAlert,
      },
      ...(categoryId && { categoryId }),
      ...(storeId && { storeId }),
      ...(warehouseId && { warehouseId }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { quantity: "asc" },
        include: {
          store: true,
          warehouse: true,
          category: true,
          brand: true,
          unit: true,
          warranty: true,
        },
      }),
      prisma.product.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Low stock products fetched successfully",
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

module.exports = {
  getProducts,
  getProductById,
  getBarcodeQrOptions,
  searchBarcodeQrProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  generateSku,
  generateItemCode,
  getExpiredProducts,
  getLowStockProducts,  
};