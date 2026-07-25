const prisma = require("../../config/prisma");
const { createAuditLog } = require("../../utils/auditLog");
const {
  deleteManagedImageAfterRecordDelete,
  getBodyImageValue,
  getUploadedFile,
  persistWithManagedImage,
} = require("../../utils/cloudinaryEntityImage");


const toMoney = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) / 100 : fallback;
};

const toNonNegativeInt = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};
const toBoolean = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (["true", "active", "1", "yes"].includes(String(value).toLowerCase())) return true;
  if (["false", "inactive", "0", "no"].includes(String(value).toLowerCase())) return false;
  return Boolean(value);
};


const generateSupplierCode = async (companyId) => {
  const count = await prisma.supplier.count({
    where: { companyId },
  });

  return `SU${String(count + 1).padStart(3, "0")}`;
};

const getSuppliers = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && {
        status: status === "true" || status === "ACTIVE",
      }),
      ...(search && {
        OR: [
          { code: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { country: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: "desc" },
      }),
      prisma.supplier.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Suppliers fetched successfully",
      data: {
        suppliers,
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

const getSupplierById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: {
            purchases: true,
            purchaseOrders: true,
            purchaseReturns: true,
            partySettlements: true,
          },
        },
      },
    });

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Supplier fetched successfully",
      data: { supplier },
    });
  } catch (error) {
    next(error);
  }
};

const createSupplier = async (req, res, next) => {
  try {
    const { code, name, email, phone, country, openingBalance, creditLimit, paymentTermsDays, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Supplier name is required",
      });
    }

    const finalCode = code || (await generateSupplierCode(req.user.companyId));

    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        companyId: req.user.companyId,
        code: finalCode,
      },
    });

    if (existingSupplier) {
      return res.status(409).json({
        success: false,
        message: "Supplier code already exists",
        data: { supplier: existingSupplier },
      });
    }

    const supplier = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      companyId: req.user.companyId,
      entity: "suppliers",
      context: { supplierCode: finalCode, supplierName: name },
      persist: ({ image }) =>
        prisma.supplier.create({
          data: {
            companyId: req.user.companyId,
            code: finalCode,
            name,
            email,
            phone,
            country,
            image,
            openingBalance: toMoney(openingBalance, 0),
            creditLimit: creditLimit === undefined || creditLimit === null || creditLimit === "" ? null : Math.max(toMoney(creditLimit, 0), 0),
            paymentTermsDays: toNonNegativeInt(paymentTermsDays, 0),
            status: toBoolean(status, true),
          },
        }),
    });

    await createAuditLog({
      req,
      module: "suppliers",
      action: "SUPPLIER_FINANCIAL_PROFILE_CREATED",
      entityType: "Supplier",
      entityId: supplier.id,
      description: `Supplier ${supplier.code} created with ledger settings`,
      metadata: {
        openingBalance: Number(supplier.openingBalance || 0),
        creditLimit: supplier.creditLimit === null ? null : Number(supplier.creditLimit),
        paymentTermsDays: supplier.paymentTermsDays,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Supplier created successfully",
      data: { supplier },
    });
  } catch (error) {
    next(error);
  }
};

const updateSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { code, name, email, phone, country, openingBalance, creditLimit, paymentTermsDays, status } = req.body;

    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
    });

    if (!existingSupplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    if (code && code !== existingSupplier.code) {
      const duplicateSupplier = await prisma.supplier.findFirst({
        where: {
          companyId: req.user.companyId,
          code,
          NOT: { id },
        },
      });

      if (duplicateSupplier) {
        return res.status(409).json({
          success: false,
          message: "Supplier code already exists",
          data: { supplier: duplicateSupplier },
        });
      }
    }

    if (
      openingBalance !== undefined &&
      toMoney(openingBalance, Number(existingSupplier.openingBalance || 0)) !==
        toMoney(existingSupplier.openingBalance, 0)
    ) {
      const [documentCount, settlementCount] = await Promise.all([
        prisma.purchase.count({ where: { companyId: req.user.companyId, supplierId: id } }),
        prisma.partySettlement.count({ where: { companyId: req.user.companyId, supplierId: id } }),
      ]);
      if (documentCount > 0 || settlementCount > 0) {
        return res.status(409).json({
          success: false,
          message: "Opening balance cannot change after ledger activity. Record a ledger adjustment instead",
        });
      }
    }

    const supplier = await persistWithManagedImage({
      file: getUploadedFile(req, ["image"]),
      bodyImage: getBodyImageValue(req.body),
      existingImage: existingSupplier.image,
      companyId: req.user.companyId,
      entity: "suppliers",
      context: {
        supplierId: id,
        supplierCode: code || existingSupplier.code,
        supplierName: name || existingSupplier.name,
      },
      persist: ({ image, imageChanged }) =>
        prisma.supplier.update({
          where: { id },
          data: {
            ...(code !== undefined && { code }),
            ...(name !== undefined && { name }),
            ...(email !== undefined && { email }),
            ...(phone !== undefined && { phone }),
            ...(country !== undefined && { country }),
            ...(imageChanged && { image }),
            ...(openingBalance !== undefined && { openingBalance: toMoney(openingBalance, Number(existingSupplier.openingBalance || 0)) }),
            ...(creditLimit !== undefined && { creditLimit: creditLimit === null || creditLimit === "" ? null : Math.max(toMoney(creditLimit, 0), 0) }),
            ...(paymentTermsDays !== undefined && { paymentTermsDays: toNonNegativeInt(paymentTermsDays, existingSupplier.paymentTermsDays || 0) }),
            ...(status !== undefined && { status: toBoolean(status) }),
          },
        }),
    });

    if (openingBalance !== undefined || creditLimit !== undefined || paymentTermsDays !== undefined) {
      await createAuditLog({
        req,
        module: "suppliers",
        action: "SUPPLIER_FINANCIAL_PROFILE_UPDATED",
        entityType: "Supplier",
        entityId: supplier.id,
        description: `Supplier ${supplier.code} ledger settings updated`,
        metadata: {
          before: {
            openingBalance: Number(existingSupplier.openingBalance || 0),
            creditLimit: existingSupplier.creditLimit === null ? null : Number(existingSupplier.creditLimit),
            paymentTermsDays: existingSupplier.paymentTermsDays,
          },
          after: {
            openingBalance: Number(supplier.openingBalance || 0),
            creditLimit: supplier.creditLimit === null ? null : Number(supplier.creditLimit),
            paymentTermsDays: supplier.paymentTermsDays,
          },
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Supplier updated successfully",
      data: { supplier },
    });
  } catch (error) {
    next(error);
  }
};

const deleteSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        id,
        companyId: req.user.companyId,
      },
      include: {
        _count: {
          select: {
            purchases: true,
            purchaseOrders: true,
            purchaseReturns: true,
          },
        },
      },
    });

    if (!existingSupplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    const hasRelatedRecords =
      existingSupplier._count.purchases > 0 ||
      existingSupplier._count.purchaseOrders > 0 ||
      existingSupplier._count.purchaseReturns > 0 ||
      existingSupplier._count.partySettlements > 0;

    if (hasRelatedRecords) {
      return res.status(409).json({
        success: false,
        message:
          "This supplier has ledger activity. Deactivate the supplier instead of deleting it",
      });
    }

    await prisma.supplier.delete({ where: { id } });
    await deleteManagedImageAfterRecordDelete(existingSupplier.image);

    return res.status(200).json({
      success: true,
      message: "Supplier deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};