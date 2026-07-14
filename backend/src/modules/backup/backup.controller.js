const { createHash } = require("crypto");
const prisma = require("../../config/prisma");

const SENSITIVE_KEY_PATTERN = /(password|secret|token|api[-_ ]?key|private[-_ ]?key|credential)/i;

const sanitizeFileName = (value = "company") =>
  String(value || "company")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "company";

const redactSettings = (settings = []) =>
  settings.map((item) => ({
    ...item,
    value: SENSITIVE_KEY_PATTERN.test(String(item.key || "")) ? "[REDACTED]" : item.value,
  }));

const jsonReplacer = (_key, value) => {
  if (typeof value === "bigint") return value.toString();
  return value;
};

const createDataChecksum = (data) =>
  createHash("sha256")
    .update(JSON.stringify(data, jsonReplacer))
    .digest("hex");

const isSuperAdminUser = (user = {}) =>
  String(user.roleType || "").toUpperCase() === "SUPER_ADMIN";

const resolveBackupCompanyId = (req) => {
  const ownCompanyId = req.user?.companyId || "";
  const requestedCompanyId = String(req.query?.companyId || "").trim();

  if (isSuperAdminUser(req.user)) {
    return requestedCompanyId || ownCompanyId;
  }

  if (requestedCompanyId && requestedCompanyId !== ownCompanyId) {
    return null;
  }

  return ownCompanyId;
};

const getBackupCompanies = async (req, res, next) => {
  try {
    const superAdmin = isSuperAdminUser(req.user);

    if (!superAdmin && !req.user?.companyId) {
      return res.status(400).json({
        success: false,
        message: "A company-scoped account is required",
      });
    }

    const companies = await prisma.company.findMany({
      where: superAdmin
        ? {}
        : {
            id: req.user.companyId,
          },
      orderBy: [{ status: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        domain: true,
        status: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Backup companies fetched successfully",
      data: {
        companies,
        selectedCompanyId: req.user?.companyId || "",
        canSelectCompany: superAdmin,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getBackupHistory = async (req, res, next) => {
  try {
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const companyId = resolveBackupCompanyId(req);

    if (requestedCompanyId && !isSuperAdminUser(req.user) && requestedCompanyId !== req.user?.companyId) {
      return res.status(403).json({
        success: false,
        message: "You cannot view backup history for another company",
      });
    }

    if (!companyId) {
      return res.status(200).json({
        success: true,
        message: "Select a company to view backup history",
        data: {
          history: [],
        },
      });
    }

    const history = await prisma.auditLog.findMany({
      where: {
        companyId,
        module: "backup",
        action: "export",
        status: "SUCCESS",
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
      select: {
        id: true,
        userId: true,
        userName: true,
        roleName: true,
        description: true,
        metadata: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Backup history fetched successfully",
      data: {
        history,
      },
    });
  } catch (error) {
    next(error);
  }
};

const exportCompanyBackup = async (req, res, next) => {
  try {
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const companyId = resolveBackupCompanyId(req);

    if (requestedCompanyId && !isSuperAdminUser(req.user) && requestedCompanyId !== req.user?.companyId) {
      return res.status(403).json({
        success: false,
        message: "You cannot create a backup for another company",
      });
    }

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: isSuperAdminUser(req.user)
          ? "Select a company before creating the backup"
          : "A company-scoped account is required to create a backup",
      });
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found",
      });
    }

    const [
      users,
      roles,
      settings,
      stores,
      warehouses,
      categories,
      subCategories,
      brands,
      units,
      warranties,
      variants,
      products,
      productBatches,
      customers,
      billers,
      suppliers,
      sales,
      purchases,
      purchaseOrders,
      purchaseReturns,
      stockMovements,
      stockAdjustments,
      stockTransfers,
      expenseCategories,
      expenses,
      incomeCategories,
      incomes,
      departments,
      positions,
      employees,
      attendance,
      auditLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          companyId: true,
          userNo: true,
          employeeId: true,
          fullName: true,
          email: true,
          phone: true,
          avatar: true,
          roleId: true,
          roleType: true,
          departmentId: true,
          status: true,
          lastLoginAt: true,
          joinedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.role.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      }),
      prisma.appSetting.findMany({
        where: { companyId },
        orderBy: [{ section: "asc" }, { page: "asc" }, { key: "asc" }],
      }),
      prisma.store.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.warehouse.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.category.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.subCategory.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.brand.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.unit.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.warranty.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.variant.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.product.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.productBatch.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.customer.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.biller.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.supplier.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.sale.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: { items: true, payments: true },
      }),
      prisma.purchase.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: { items: true, payments: true },
      }),
      prisma.purchaseOrder.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.purchaseReturn.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.stockMovement.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.stockAdjustment.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.stockTransfer.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: { items: true },
      }),
      prisma.expenseCategory.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.expense.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.incomeCategory.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.income.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.department.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.position.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.employee.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.attendance.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.auditLog.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
    ]);

    const data = {
      company,
      access: {
        users,
        roles,
      },
      settings: redactSettings(settings),
      inventory: {
        stores,
        warehouses,
        categories,
        subCategories,
        brands,
        units,
        warranties,
        variants,
        products,
        productBatches,
      },
      people: {
        customers,
        billers,
        suppliers,
      },
      sales,
      purchases: {
        purchases,
        purchaseOrders,
        purchaseReturns,
      },
      stock: {
        stockMovements,
        stockAdjustments,
        stockTransfers,
      },
      finance: {
        expenseCategories,
        expenses,
        incomeCategories,
        incomes,
      },
      hrm: {
        departments,
        positions,
        employees,
        attendance,
      },
      auditLogs,
    };

    const recordCounts = {
      users: users.length,
      products: products.length,
      productBatches: productBatches.length,
      customers: customers.length,
      suppliers: suppliers.length,
      sales: sales.length,
      purchases: purchases.length,
      stockMovements: stockMovements.length,
      employees: employees.length,
      settings: settings.length,
      auditLogs: auditLogs.length,
    };

    const backup = {
      format: "zensoft-pos-company-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: {
        id: req.user.id,
        fullName: req.user.fullName,
        email: req.user.email,
        roleType: req.user.roleType,
      },
      targetCompany: {
        id: company.id,
        name: company.name,
      },
      security: {
        userPasswordsExcluded: true,
        sensitiveSettingsRedacted: true,
      },
      integrity: {
        algorithm: "SHA-256",
        scope: "data",
        sha256: createDataChecksum(data),
      },
      recordCounts,
      data,
    };

    const date = new Date().toISOString().slice(0, 10);
    const fileName = `${sanitizeFileName(company.name)}-pos-backup-${date}.json`;
    const payload = JSON.stringify(backup, jsonReplacer, 2);

    try {
      await prisma.auditLog.create({
        data: {
          companyId,
          userId: req.user.id,
          userName: req.user.fullName || req.user.email || "User",
          roleName: req.user.role?.name || req.user.roleType || null,
          module: "backup",
          action: "export",
          method: req.method,
          path: req.originalUrl,
          status: "SUCCESS",
          statusCode: 200,
          entityType: "Company",
          entityId: company.id,
          description: `Company backup downloaded for ${company.name}`,
          ipAddress: req.ip || req.socket?.remoteAddress || null,
          userAgent: req.get("user-agent") || null,
          metadata: {
            fileName,
            checksum: backup.integrity.sha256,
            targetCompanyId: company.id,
            targetCompanyName: company.name,
            recordCounts,
          },
        },
      });
    } catch (auditError) {
      console.error("Failed to write backup audit history", auditError);
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Backup-Checksum", backup.integrity.sha256);
    return res.status(200).send(payload);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBackupCompanies,
  getBackupHistory,
  exportCompanyBackup,
};
