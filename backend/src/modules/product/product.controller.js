const prisma = require("../../config/prisma");
const { hasPermission } = require("../../middleware/permission.middleware");
const { getProductReferenceOptions, validateProductReferences } = require("./product-reference-access");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");
const {
  normalizeConfiguredCustomFields,
} = require("../../utils/customFields");
const { getCustomFieldPolicy, mergeSettings, normalizeKey } = require("../../utils/settingsPolicy");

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

const normalizePagination = (page, limit, maxLimit = 100) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(maxLimit, Math.max(1, Number.parseInt(limit, 10) || 10));
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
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

const normalizeProductType = (value) => {
  if (value === "VARIABLE" || value === "variable") return "VARIABLE";
  return "SIMPLE";
};

const normalizeOpeningQuantity = (value) => {
  const quantity = Number(value || 0);
  if (!Number.isInteger(quantity) || quantity < 0) {
    const error = new Error("Opening quantity must be a non-negative whole number");
    error.statusCode = 400;
    throw error;
  }
  return quantity;
};

const makeOpeningBatchNo = (sku) =>
  `OPENING-${String(sku || "PRODUCT").replace(/[^a-z0-9_-]/gi, "-")}-${Date.now()}`;

const validateCompanyLocation = async (tx, model, companyId, id, label) => {
  if (!id) return;
  const record = await tx[model].findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  if (!record) {
    const error = new Error(`${label} was not found in your company`);
    error.statusCode = 400;
    throw error;
  }
};

const createProductWithOpeningStock = async (tx, { data, include }) => {
  const openingQuantity = normalizeOpeningQuantity(data.quantity);
  await validateCompanyLocation(tx, "store", data.companyId, data.storeId, "Store");
  await validateCompanyLocation(
    tx,
    "warehouse",
    data.companyId,
    data.warehouseId,
    "Warehouse"
  );

  const product = await tx.product.create({
    data: { ...data, quantity: openingQuantity },
    include,
  });

  if (openingQuantity > 0) {
    const batch = await tx.productBatch.create({
      data: {
        companyId: data.companyId,
        productId: product.id,
        storeId: data.storeId || null,
        warehouseId: data.warehouseId || null,
        batchNo: makeOpeningBatchNo(data.sku),
        quantity: openingQuantity,
        costPrice: Number(data.costPrice || 0),
        sellingPrice: Number(data.price || 0),
        manufacturedDate: data.manufacturedDate || null,
        expiryDate: data.expiryDate || null,
        status: true,
        createdById: data.createdById || null,
      },
    });

    await tx.stockMovement.create({
      data: {
        companyId: data.companyId,
        productId: product.id,
        productBatchId: batch.id,
        warehouseId: data.warehouseId || null,
        storeId: data.storeId || null,
        type: "ADJUSTMENT_IN",
        quantity: openingQuantity,
        referenceNo: batch.batchNo,
        note: "Opening stock created atomically with product",
        createdById: data.createdById || null,
      },
    });
  }

  return product;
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

    const pagination = normalizePagination(page, limit, 500);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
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
              avatar: true,
              roleType: true,
              role: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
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
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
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
            avatar: true,
            roleType: true,
            role: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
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

const productOptions = (mode) => async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const data = await getProductReferenceOptions(prisma, companyId, mode);
    const policy = await getCustomFieldPolicy(companyId, "product");
    return res.status(200).json({ success: true, data: { ...data, customFieldSettings: {
      enableCustomFields: policy.enabled, productCustomField: policy.label,
    } } });
  } catch (error) { next(error); }
};
const getProductListOptions = productOptions("list");
const getProductCreateOptions = productOptions("create");

const getBarcodeQrOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;

    const [stores, warehouses, barcodeRows] = await Promise.all([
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
      prisma.appSetting.findMany({
        where: { companyId, section: "other", page: "barcode" },
        select: { key: true, value: true },
      }),
    ]);
    const defaults = { barcodeType: "CODE128", barcodePrefix: "SKU", showSkuOnBarcode: true, qrCodeEnabled: true };
    const allowed = new Set(Object.keys(defaults).map(normalizeKey));
    const barcodeSettings = mergeSettings(defaults, barcodeRows.filter(row => allowed.has(normalizeKey(row.key))));

    return res.status(200).json({
      success: true,
      message: "Barcode QR options fetched successfully",
      data: {
        barcodeSettings,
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

    const pagination = normalizePagination(page, limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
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
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const body = req.body || {};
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
      customFields,
      status,
    } = body;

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
        ...(hasPermission(req.user, "products.view") && { data: { product: existingProduct } }),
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

    await validateProductReferences(prisma, req.user.companyId, {
      subCategory: normalizeNullable(subCategoryId), brand: normalizeNullable(brandId),
      unit: normalizeNullable(unitId), warranty: normalizeNullable(warrantyId),
    });
    const finalSlug = slug ? generateSlug(slug) : generateSlug(finalName);
    const customFieldPolicy = await getCustomFieldPolicy(
      req.user.companyId,
      "product"
    );

    const product = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(body, ["imageUrl", "image"]),
      companyId: req.user.companyId,
      entity: "products",
      context: { productSku: sku, productName: finalName },
      persist: ({ image: imageValue }) =>
        prisma.$transaction((tx) =>
          createProductWithOpeningStock(tx, {
            data: {
        companyId: req.user.companyId,
        storeId: normalizeNullable(storeId),
        warehouseId: normalizeNullable(warehouseId),
        name: finalName,
        slug: finalSlug,
        sku,
        sellingType: normalizeNullable(sellingType),
        categoryId,
        subCategoryId: normalizeNullable(subCategoryId),
        brandId: normalizeNullable(brandId),
        unitId: normalizeNullable(unitId),
        itemCode: normalizeNullable(itemCode),
        barcodeSymbology: normalizeNullable(barcodeSymbology),
        description: normalizeNullable(description),
        productType: normalizeProductType(productType),
        quantity: Number(quantity || 0),
        quantityAlert: Number(quantityAlert || 0),
        costPrice: Number(costPrice || 0),
        price: Number(price),
        taxType: normalizeNullable(taxType),
        discountType: normalizeNullable(discountType),
        discountValue:
          discountValue === undefined ||
          discountValue === null ||
          discountValue === ""
            ? null
            : Number(discountValue),
        image: imageValue,
        warrantyId: normalizeNullable(warrantyId),
        manufacturer: normalizeNullable(manufacturer),
        manufacturedDate: manufacturedDate ? new Date(manufacturedDate) : null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        customFields: normalizeConfiguredCustomFields(customFields, {
          ...customFieldPolicy,
          entityName: "product",
        }),
        status: normalizeBoolean(status, true),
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
                  avatar: true,
                  roleType: true,
                  role: {
                    select: { id: true, name: true, slug: true },
                  },
                },
              },
            },
          })
        ),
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
    const body = req.body || {};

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
      customFields,
      status,
    } = body;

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
          ...(hasPermission(req.user, "products.view") && { data: { product: duplicateProduct } }),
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

    const requestedStoreId =
      storeId === undefined ? existingProduct.storeId || null : normalizeNullable(storeId);
    const requestedWarehouseId =
      warehouseId === undefined
        ? existingProduct.warehouseId || null
        : normalizeNullable(warehouseId);
    await validateProductReferences(prisma, req.user.companyId, {
      store: storeId === undefined ? undefined : requestedStoreId,
      warehouse: warehouseId === undefined ? undefined : requestedWarehouseId,
      subCategory: normalizeNullable(subCategoryId), brand: normalizeNullable(brandId),
      unit: normalizeNullable(unitId), warranty: normalizeNullable(warrantyId),
    });
    const locationChanged =
      requestedStoreId !== (existingProduct.storeId || null) ||
      requestedWarehouseId !== (existingProduct.warehouseId || null);

    let activeBatchQuantity = 0;
    if (locationChanged || costPrice !== undefined) {
      const batchStock = await prisma.productBatch.aggregate({
        where: {
          companyId: req.user.companyId,
          productId: id,
          status: true,
        },
        _sum: { quantity: true },
      });
      activeBatchQuantity = Number(batchStock._sum?.quantity || 0);
    }

    if (
      locationChanged &&
      (Number(existingProduct.quantity || 0) > 0 || activeBatchQuantity > 0)
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Product stock location cannot be changed while inventory is on hand. Use Stock Transfer, or reduce stock to zero first.",
      });
    }

    if (quantity !== undefined) {
      const requestedQuantity = normalizeOpeningQuantity(quantity);
      if (requestedQuantity !== Number(existingProduct.quantity || 0)) {
        return res.status(409).json({
          success: false,
          message:
            "Product quantity cannot be overwritten directly. Use Manage Stock or Stock Adjustment so batch and movement history remain consistent.",
        });
      }
    }

    if (costPrice !== undefined) {
      const requestedCost = Number(costPrice || 0);
      if (!Number.isFinite(requestedCost) || requestedCost < 0) {
        return res.status(400).json({
          success: false,
          message: "Cost price must be a non-negative number",
        });
      }
      if (
        (Number(existingProduct.quantity || 0) > 0 || activeBatchQuantity > 0) &&
        requestedCost !== Number(existingProduct.costPrice || 0)
      ) {
        return res.status(409).json({
          success: false,
          message:
            "Use Stock Valuation revaluation to change cost while inventory is on hand.",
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
    const customFieldPolicy = await getCustomFieldPolicy(
      req.user.companyId,
      "product"
    );

    const product = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(body, ["imageUrl", "image"]),
      existingImage: existingProduct.image,
      companyId: req.user.companyId,
      entity: "products",
      context: {
        productId: id,
        productSku: sku || existingProduct.sku,
        productName: finalName || existingProduct.name,
      },
      persist: ({ image: imageValue, imageChanged }) =>
        prisma.product.update({
      where: { id },
      data: {
        ...(storeId !== undefined && { storeId: requestedStoreId }),
        ...(warehouseId !== undefined && { warehouseId: requestedWarehouseId }),
        ...(finalName !== undefined && { name: finalName }),
        ...(finalSlug !== undefined && { slug: finalSlug }),
        ...(sku !== undefined && { sku }),
        ...(sellingType !== undefined && { sellingType: normalizeNullable(sellingType) }),
        ...(categoryId !== undefined && { categoryId }),
        ...(subCategoryId !== undefined && {
          subCategoryId: normalizeNullable(subCategoryId),
        }),
        ...(brandId !== undefined && { brandId: normalizeNullable(brandId) }),
        ...(unitId !== undefined && { unitId: normalizeNullable(unitId) }),
        ...(itemCode !== undefined && { itemCode: normalizeNullable(itemCode) }),
        ...(barcodeSymbology !== undefined && {
          barcodeSymbology: normalizeNullable(barcodeSymbology),
        }),
        ...(description !== undefined && { description: normalizeNullable(description) }),
        ...(productType !== undefined && {
          productType: normalizeProductType(productType),
        }),
        ...(quantityAlert !== undefined && {
          quantityAlert: Number(quantityAlert || 0),
        }),
        ...(costPrice !== undefined && { costPrice: Number(costPrice || 0) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(taxType !== undefined && { taxType: normalizeNullable(taxType) }),
        ...(discountType !== undefined && {
          discountType: normalizeNullable(discountType),
        }),
        ...(discountValue !== undefined && {
          discountValue:
            discountValue === null || discountValue === ""
              ? null
              : Number(discountValue),
        }),
        ...(imageChanged && { image: imageValue }),
        ...(warrantyId !== undefined && { warrantyId: normalizeNullable(warrantyId) }),
        ...(manufacturer !== undefined && {
          manufacturer: normalizeNullable(manufacturer),
        }),
        ...(manufacturedDate !== undefined && {
          manufacturedDate: manufacturedDate ? new Date(manufacturedDate) : null,
        }),
        ...(expiryDate !== undefined && {
          expiryDate: expiryDate ? new Date(expiryDate) : null,
        }),
        ...(customFields !== undefined && {
          customFields: normalizeConfiguredCustomFields(customFields, {
            ...customFieldPolicy,
            entityName: "product",
          }),
        }),
        ...(status !== undefined && { status: normalizeBoolean(status, existingProduct.status) }),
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
            avatar: true,
            roleType: true,
            role: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
        }),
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

    const [batchCount, movementCount, purchaseItemCount, saleItemCount, adjustmentCount] =
      await Promise.all([
        prisma.productBatch.count({ where: { companyId: req.user.companyId, productId: id } }),
        prisma.stockMovement.count({ where: { companyId: req.user.companyId, productId: id } }),
        prisma.purchaseItem.count({ where: { productId: id } }),
        prisma.saleItem.count({ where: { productId: id } }),
        prisma.stockAdjustment.count({ where: { companyId: req.user.companyId, productId: id } }),
      ]);

    if (
      Number(existingProduct.quantity || 0) !== 0 ||
      batchCount ||
      movementCount ||
      purchaseItemCount ||
      saleItemCount ||
      adjustmentCount
    ) {
      return res.status(409).json({
        success: false,
        message:
          "This product has stock or transaction history and cannot be deleted. Set it inactive instead.",
      });
    }

    await prisma.product.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingProduct.image);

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
        ...(endDate && { lte: new Date(Math.min(today.getTime(), new Date(endDate).getTime())) }),
      },
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { itemCode: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const pagination = normalizePagination(page, limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { expiryDate: "asc" },
        ...(hasPermission(req.user, "products.view") ? {
          include: { store: true, warehouse: true, category: true, brand: true, unit: true, warranty: true },
        } : { select: { id: true, name: true, sku: true, image: true, manufacturedDate: true, expiryDate: true } }),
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
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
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

    const pagination = normalizePagination(page, limit);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { quantity: "asc" },
        ...(hasPermission(req.user, "products.view") ? {
          include: { store: true, warehouse: true, category: true, brand: true, unit: true, warranty: true },
        } : { select: { id: true, name: true, sku: true, image: true, storeId: true, warehouseId: true, categoryId: true, quantity: true, quantityAlert: true, store: { select: { name: true } }, warehouse: { select: { name: true } }, category: { select: { name: true } } } }),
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
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Reference choices only; no unrelated product or contact data is returned.
const getLowStockOptions = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const query = { where: { companyId }, orderBy: { name: "asc" }, take: 100, select: { id: true, name: true } };
    const [stores, warehouses, categories] = await Promise.all([
      prisma.store.findMany(query), prisma.warehouse.findMany(query), prisma.category.findMany(query),
    ]);
    return res.status(200).json({ success: true, data: { stores, warehouses, categories } });
  } catch (error) {
    next(error);
  }
};

const XLSX = require("xlsx");

const PRODUCT_IMPORT_COLUMNS = [
  { key: "name", label: "Product Name", required: true, sample: "Demo Product" },
  { key: "sku", label: "SKU", required: true, sample: "SKU-001" },
  { key: "category", label: "Category", required: true, sample: "Groceries" },
  { key: "price", label: "Price", required: true, sample: 100 },
  { key: "quantity", label: "Quantity", required: false, sample: 10 },
  { key: "quantityAlert", label: "Quantity Alert", required: false, sample: 2 },
  { key: "costPrice", label: "Cost Price", required: false, sample: 75 },
  { key: "store", label: "Store", required: false, sample: "Main Store" },
  { key: "warehouse", label: "Warehouse", required: false, sample: "Main Warehouse" },
  { key: "brand", label: "Brand", required: false, sample: "Generic" },
  { key: "unit", label: "Unit", required: false, sample: "Pc" },
  { key: "warranty", label: "Warranty", required: false, sample: "" },
  { key: "itemCode", label: "Item Code", required: false, sample: "ITM-001" },
  { key: "barcodeSymbology", label: "Barcode Symbology", required: false, sample: "CODE128" },
  { key: "sellingType", label: "Selling Type", required: false, sample: "Retail" },
  { key: "productType", label: "Product Type", required: false, sample: "SIMPLE" },
  { key: "taxType", label: "Tax Type", required: false, sample: "" },
  { key: "discountType", label: "Discount Type", required: false, sample: "" },
  { key: "discountValue", label: "Discount Value", required: false, sample: "" },
  { key: "manufacturer", label: "Manufacturer", required: false, sample: "" },
  { key: "manufacturedDate", label: "Manufactured Date", required: false, sample: "2026-01-01" },
  { key: "expiryDate", label: "Expiry Date", required: false, sample: "2027-01-01" },
  { key: "status", label: "Status", required: false, sample: "Active" },
  { key: "description", label: "Description", required: false, sample: "Imported product sample" },
  { key: "image", label: "Image", required: false, sample: "" },
];

const PRODUCT_IMPORT_ALIASES = {
  name: ["name", "Name", "Product Name", "productName", "Product"],
  sku: ["sku", "SKU", "Sku"],
  category: ["category", "Category", "Category Name"],
  price: ["price", "Price", "Selling Price", "Sale Price"],
  quantity: ["quantity", "Quantity", "Qty"],
  quantityAlert: ["quantityAlert", "Quantity Alert", "Low Stock Alert"],
  costPrice: ["costPrice", "Cost Price", "Purchase Price"],
  store: ["store", "Store", "Store Name"],
  warehouse: ["warehouse", "Warehouse", "Warehouse Name"],
  brand: ["brand", "Brand", "Brand Name"],
  unit: ["unit", "Unit", "Unit Name"],
  warranty: ["warranty", "Warranty", "Warranty Name"],
  itemCode: ["itemCode", "Item Code", "Item"],
  barcodeSymbology: ["barcodeSymbology", "Barcode Symbology", "Barcode"],
  sellingType: ["sellingType", "Selling Type"],
  productType: ["productType", "Product Type"],
  taxType: ["taxType", "Tax Type"],
  discountType: ["discountType", "Discount Type"],
  discountValue: ["discountValue", "Discount Value"],
  manufacturer: ["manufacturer", "Manufacturer"],
  manufacturedDate: ["manufacturedDate", "Manufactured Date", "MFG Date"],
  expiryDate: ["expiryDate", "Expiry Date", "EXP Date"],
  status: ["status", "Status"],
  description: ["description", "Description"],
  image: ["image", "Image"],
  slug: ["slug", "Slug"],
};

const normalizeCell = (value) => {
  if (value === undefined || value === null) return "";
  return String(value).trim();
};

const getRowValue = (row = {}, key) => {
  const aliases = PRODUCT_IMPORT_ALIASES[key] || [key];

  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(row, alias)) {
      return row[alias];
    }
  }

  const normalizedAliases = aliases.map((alias) => String(alias).toLowerCase().replace(/[^a-z0-9]/g, ""));
  const matchedKey = Object.keys(row).find((rowKey) =>
    normalizedAliases.includes(String(rowKey).toLowerCase().replace(/[^a-z0-9]/g, ""))
  );

  return matchedKey ? row[matchedKey] : "";
};

const parseBoolean = (value) => {
  if (value === undefined || value === null || value === "") return true;
  const normalized = String(value).trim().toLowerCase();
  return ["true", "1", "yes", "active", "enabled"].includes(normalized);
};

const parseNumber = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") return fallback;
  const number = Number(String(value).replace(/,/g, ""));
  return Number.isNaN(number) ? fallback : number;
};

const isValidNumber = (value) => {
  if (value === undefined || value === null || value === "") return true;
  return !Number.isNaN(Number(String(value).replace(/,/g, "")));
};

const parseDate = (value) => {
  if (!value) return null;

  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const isValidDateValue = (value) => {
  if (!value) return true;
  return Boolean(parseDate(value));
};

const findByName = async (model, companyId, name) => {
  if (!name) return null;

  return prisma[model].findFirst({
    where: {
      companyId,
      name: {
        equals: String(name).trim(),
        mode: "insensitive",
      },
    },
  });
};

const MAX_IMPORT_ROWS = 5000;

const parseImportWorkbook = (file) => {
  const workbook = XLSX.read(file.buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    defval: "",
    raw: false,
  });

  if (rows.length > MAX_IMPORT_ROWS) {
    const error = new Error(`Import files may contain at most ${MAX_IMPORT_ROWS} product rows`);
    error.statusCode = 413;
    throw error;
  }

  return rows;
};

const buildLookup = async (model, companyId) => {
  const items = await prisma[model].findMany({
    where: { companyId },
    select: { id: true, name: true },
  });

  return new Map(items.map((item) => [String(item.name || "").trim().toLowerCase(), item]));
};

const validateProductImportRows = async (rows = [], companyId) => {
  const skuValues = rows
    .map((row) => normalizeCell(getRowValue(row, "sku")))
    .filter(Boolean);

  const existingProducts = skuValues.length
    ? await prisma.product.findMany({
        where: {
          companyId,
          sku: { in: skuValues },
        },
        select: { sku: true },
      })
    : [];

  const existingSkuSet = new Set(existingProducts.map((product) => String(product.sku || "").trim().toLowerCase()));
  const fileSkuSet = new Set();
  const lookups = {
    category: await buildLookup("category", companyId),
    store: await buildLookup("store", companyId),
    warehouse: await buildLookup("warehouse", companyId),
    brand: await buildLookup("brand", companyId),
    unit: await buildLookup("unit", companyId),
    warranty: await buildLookup("warranty", companyId),
  };

  return rows.map((row, index) => {
    const rowNumber = index + 2;
    const name = normalizeCell(getRowValue(row, "name"));
    const sku = normalizeCell(getRowValue(row, "sku"));
    const categoryName = normalizeCell(getRowValue(row, "category"));
    const priceRaw = getRowValue(row, "price");
    const quantityRaw = getRowValue(row, "quantity");
    const quantityAlertRaw = getRowValue(row, "quantityAlert");
    const costPriceRaw = getRowValue(row, "costPrice");
    const discountValueRaw = getRowValue(row, "discountValue");
    const manufacturedDateRaw = getRowValue(row, "manufacturedDate");
    const expiryDateRaw = getRowValue(row, "expiryDate");

    const errors = [];
    const warnings = [];
    const refs = {};

    if (!name) errors.push("Product name is required");
    if (!sku) errors.push("SKU is required");
    if (!categoryName) errors.push("Category is required");
    if (priceRaw === undefined || priceRaw === null || priceRaw === "") errors.push("Price is required");

    if (sku) {
      const normalizedSku = sku.toLowerCase();
      if (fileSkuSet.has(normalizedSku)) errors.push("Duplicate SKU inside uploaded file");
      fileSkuSet.add(normalizedSku);
      if (existingSkuSet.has(normalizedSku)) errors.push("SKU already exists in database");
    }

    ["price", "quantity", "quantityAlert", "costPrice", "discountValue"].forEach((field) => {
      const rawValue = {
        price: priceRaw,
        quantity: quantityRaw,
        quantityAlert: quantityAlertRaw,
        costPrice: costPriceRaw,
        discountValue: discountValueRaw,
      }[field];

      if (!isValidNumber(rawValue)) {
        errors.push(`${PRODUCT_IMPORT_COLUMNS.find((column) => column.key === field)?.label || field} must be a valid number`);
      } else if (rawValue !== undefined && rawValue !== null && rawValue !== "" && Number(String(rawValue).replace(/,/g, "")) < 0) {
        errors.push(`${PRODUCT_IMPORT_COLUMNS.find((column) => column.key === field)?.label || field} cannot be negative`);
      }
    });

    [
      ["manufacturedDate", manufacturedDateRaw],
      ["expiryDate", expiryDateRaw],
    ].forEach(([field, rawValue]) => {
      if (!isValidDateValue(rawValue)) {
        errors.push(`${PRODUCT_IMPORT_COLUMNS.find((column) => column.key === field)?.label || field} is not a valid date`);
      }
    });

    const refFields = [
      ["category", categoryName, true],
      ["store", normalizeCell(getRowValue(row, "store")), false],
      ["warehouse", normalizeCell(getRowValue(row, "warehouse")), false],
      ["brand", normalizeCell(getRowValue(row, "brand")), false],
      ["unit", normalizeCell(getRowValue(row, "unit")), false],
      ["warranty", normalizeCell(getRowValue(row, "warranty")), false],
    ];

    refFields.forEach(([field, value, required]) => {
      if (!value) return;
      const match = lookups[field]?.get(String(value).trim().toLowerCase());
      if (!match && required) errors.push(`${PRODUCT_IMPORT_COLUMNS.find((column) => column.key === field)?.label || field} not found: ${value}`);
      if (!match && !required) warnings.push(`${PRODUCT_IMPORT_COLUMNS.find((column) => column.key === field)?.label || field} not found and will be skipped: ${value}`);
      refs[field] = match || null;
    });

    const productType = normalizeCell(getRowValue(row, "productType"));
    if (productType && !["SIMPLE", "VARIABLE"].includes(productType.toUpperCase())) {
      warnings.push("Product Type should be SIMPLE or VARIABLE. It will default to SIMPLE.");
    }

    return {
      row: rowNumber,
      valid: errors.length === 0,
      errors,
      warnings,
      productName: name,
      sku,
      category: categoryName,
      price: isValidNumber(priceRaw) ? parseNumber(priceRaw, 0) : priceRaw,
      quantity: isValidNumber(quantityRaw) ? parseNumber(quantityRaw, 0) : quantityRaw,
      raw: row,
      refs,
    };
  });
};

const productDataFromImportRow = (validatedRow, req) => {
  const row = validatedRow.raw || {};
  const refs = validatedRow.refs || {};
  const name = validatedRow.productName;
  const sku = validatedRow.sku;
  const price = getRowValue(row, "price");

  return {
    companyId: req.user.companyId,
    storeId: refs.store?.id || null,
    warehouseId: refs.warehouse?.id || null,
    name,
    slug: generateSlug(getRowValue(row, "slug") || name),
    sku,
    sellingType: normalizeNullable(getRowValue(row, "sellingType")),
    categoryId: refs.category.id,
    brandId: refs.brand?.id || null,
    unitId: refs.unit?.id || null,
    itemCode: normalizeNullable(getRowValue(row, "itemCode")),
    barcodeSymbology: normalizeNullable(getRowValue(row, "barcodeSymbology")),
    description: normalizeNullable(getRowValue(row, "description")),
    productType: normalizeProductType(getRowValue(row, "productType")),
    quantity: parseNumber(getRowValue(row, "quantity"), 0),
    quantityAlert: parseNumber(getRowValue(row, "quantityAlert"), 0),
    costPrice: parseNumber(getRowValue(row, "costPrice"), 0),
    price: parseNumber(price, 0),
    taxType: normalizeNullable(getRowValue(row, "taxType")),
    discountType: normalizeNullable(getRowValue(row, "discountType")),
    discountValue:
      getRowValue(row, "discountValue") === undefined ||
      getRowValue(row, "discountValue") === null ||
      getRowValue(row, "discountValue") === ""
        ? null
        : parseNumber(getRowValue(row, "discountValue"), 0),
    image: normalizeNullable(getRowValue(row, "image")),
    warrantyId: refs.warranty?.id || null,
    manufacturer: normalizeNullable(getRowValue(row, "manufacturer")),
    manufacturedDate: parseDate(getRowValue(row, "manufacturedDate")),
    expiryDate: parseDate(getRowValue(row, "expiryDate")),
    status: parseBoolean(getRowValue(row, "status")),
    createdById: req.user.id,
  };
};

const sendWorkbook = (res, workbook, fileName) => {
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  return res.status(200).send(buffer);
};

const getProductImportTemplate = async (_req, res, next) => {
  try {
    const headers = PRODUCT_IMPORT_COLUMNS.map((column) => column.label);
    const sample = PRODUCT_IMPORT_COLUMNS.map((column) => column.sample);
    const required = PRODUCT_IMPORT_COLUMNS.map((column) => (column.required ? "Required" : "Optional"));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, sample]), "Products");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, required]), "Column Guide");

    return sendWorkbook(res, workbook, "product-import-template.xlsx");
  } catch (error) {
    next(error);
  }
};

const previewProductImport = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Excel or CSV file is required",
      });
    }

    const rows = parseImportWorkbook(req.file);

    if (!rows.length) {
      return res.status(400).json({
        success: false,
        message: "Uploaded file is empty",
      });
    }

    const validatedRows = await validateProductImportRows(rows, req.user.companyId);
    const validRows = validatedRows.filter((row) => row.valid);
    const invalidRows = validatedRows.filter((row) => !row.valid);
    const warningRows = validatedRows.filter((row) => row.warnings?.length);

    return res.status(200).json({
      success: true,
      message: "Import preview generated successfully",
      data: {
        totalRows: validatedRows.length,
        validRows: validRows.length,
        invalidRows: invalidRows.length,
        warningRows: warningRows.length,
        rows: validatedRows.map(({ refs: _refs, raw: _raw, ...row }) => row),
      },
    });
  } catch (error) {
    next(error);
  }
};

const downloadProductImportErrors = async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    const failedRows = Array.isArray(req.body?.failedRows) ? req.body.failedRows : [];
    const source = rows.length ? rows : failedRows;

    if (!source.length) {
      return res.status(400).json({
        success: false,
        message: "No failed rows found for error report",
      });
    }

    const reportRows = source.map((item) => ({
      Row: item.row || "",
      SKU: item.sku || "",
      "Product Name": item.productName || item.name || "",
      Status: item.valid === false || item.reason ? "Failed" : "Warning",
      Reason: item.reason || [...(item.errors || []), ...(item.warnings || [])].join("; "),
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(reportRows), "Import Errors");

    return sendWorkbook(res, workbook, "product-import-error-report.xlsx");
  } catch (error) {
    next(error);
  }
};

const importProducts = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Excel or CSV file is required",
      });
    }

    const rows = parseImportWorkbook(req.file);

    if (!rows.length) {
      return res.status(400).json({
        success: false,
        message: "Uploaded file is empty",
      });
    }

    const validatedRows = await validateProductImportRows(rows, req.user.companyId);
    const created = [];
    const failed = validatedRows
      .filter((row) => !row.valid)
      .map((row) => ({
        row: row.row,
        sku: row.sku,
        productName: row.productName,
        reason: row.errors.join("; "),
      }));

    for (const row of validatedRows.filter((item) => item.valid)) {
      try {
        const data = productDataFromImportRow(row, req);
        const product = await prisma.$transaction((tx) =>
          createProductWithOpeningStock(tx, { data })
        );

        created.push(product);
      } catch (error) {
        failed.push({
          row: row.row,
          sku: row.sku,
          productName: row.productName,
          reason: error.message,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Bulk upload processed successfully",
      data: {
        totalRows: validatedRows.length,
        imported: created.length,
        failed: failed.length,
        skipped: failed.length,
        failedRows: failed,
      },
    });
  } catch (error) {
    next(error);
  }
};


module.exports = {
  getProductListOptions,
  getProductCreateOptions,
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
  getLowStockOptions,
  getProductImportTemplate,
  previewProductImport,
  downloadProductImportErrors,
  importProducts,
};
