const { createHash } = require("crypto");
const prisma = require("../../config/prisma");
const {
  createScheduledBackupDownloadUrl,
} = require("./backup.storage");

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

const getBackupTargetCompany = (backup = {}) => ({
  id: backup?.targetCompany?.id || backup?.data?.company?.id || "",
  name: backup?.targetCompany?.name || backup?.data?.company?.name || "",
});

const getActualRecordCounts = (data = {}) => ({
  users: Array.isArray(data?.access?.users) ? data.access.users.length : 0,
  roles: Array.isArray(data?.access?.roles) ? data.access.roles.length : 0,
  stores: Array.isArray(data?.inventory?.stores) ? data.inventory.stores.length : 0,
  warehouses: Array.isArray(data?.inventory?.warehouses) ? data.inventory.warehouses.length : 0,
  categories: Array.isArray(data?.inventory?.categories) ? data.inventory.categories.length : 0,
  subCategories: Array.isArray(data?.inventory?.subCategories) ? data.inventory.subCategories.length : 0,
  brands: Array.isArray(data?.inventory?.brands) ? data.inventory.brands.length : 0,
  units: Array.isArray(data?.inventory?.units) ? data.inventory.units.length : 0,
  warranties: Array.isArray(data?.inventory?.warranties) ? data.inventory.warranties.length : 0,
  variants: Array.isArray(data?.inventory?.variants) ? data.inventory.variants.length : 0,
  products: Array.isArray(data?.inventory?.products) ? data.inventory.products.length : 0,
  productBatches: Array.isArray(data?.inventory?.productBatches) ? data.inventory.productBatches.length : 0,
  customers: Array.isArray(data?.people?.customers) ? data.people.customers.length : 0,
  billers: Array.isArray(data?.people?.billers) ? data.people.billers.length : 0,
  suppliers: Array.isArray(data?.people?.suppliers) ? data.people.suppliers.length : 0,
  sales: Array.isArray(data?.sales) ? data.sales.length : 0,
  saleReturns: Array.isArray(data?.sales)
    ? data.sales.reduce(
        (sum, sale) => sum + (Array.isArray(sale?.returnOperations) ? sale.returnOperations.length : 0),
        0
      )
    : 0,
  purchases: Array.isArray(data?.purchases?.purchases) ? data.purchases.purchases.length : 0,
  purchaseOrders: Array.isArray(data?.purchases?.purchaseOrders) ? data.purchases.purchaseOrders.length : 0,
  purchaseReturns: Array.isArray(data?.purchases?.purchaseReturns) ? data.purchases.purchaseReturns.length : 0,
  landedCosts: Array.isArray(data?.purchases?.landedCosts) ? data.purchases.landedCosts.length : 0,
  landedCostCharges: Array.isArray(data?.purchases?.landedCosts)
    ? data.purchases.landedCosts.reduce(
        (sum, landedCost) => sum + (Array.isArray(landedCost?.charges) ? landedCost.charges.length : 0),
        0
      )
    : 0,
  landedCostAllocations: Array.isArray(data?.purchases?.landedCosts)
    ? data.purchases.landedCosts.reduce(
        (sum, landedCost) => sum + (Array.isArray(landedCost?.allocations) ? landedCost.allocations.length : 0),
        0
      )
    : 0,
  stockMovements: Array.isArray(data?.stock?.stockMovements) ? data.stock.stockMovements.length : 0,
  stockAdjustments: Array.isArray(data?.stock?.stockAdjustments) ? data.stock.stockAdjustments.length : 0,
  stockTransfers: Array.isArray(data?.stock?.stockTransfers) ? data.stock.stockTransfers.length : 0,
  stockCounts: Array.isArray(data?.stock?.stockCounts) ? data.stock.stockCounts.length : 0,
  stockCountItems: Array.isArray(data?.stock?.stockCounts)
    ? data.stock.stockCounts.reduce(
        (sum, stockCount) => sum + (Array.isArray(stockCount?.items) ? stockCount.items.length : 0),
        0
      )
    : 0,
  stockCountEvents: Array.isArray(data?.stock?.stockCounts)
    ? data.stock.stockCounts.reduce(
        (sum, stockCount) => sum + (Array.isArray(stockCount?.events) ? stockCount.events.length : 0),
        0
      )
    : 0,
  expenseCategories: Array.isArray(data?.finance?.expenseCategories) ? data.finance.expenseCategories.length : 0,
  expenses: Array.isArray(data?.finance?.expenses) ? data.finance.expenses.length : 0,
  incomeCategories: Array.isArray(data?.finance?.incomeCategories) ? data.finance.incomeCategories.length : 0,
  incomes: Array.isArray(data?.finance?.incomes) ? data.finance.incomes.length : 0,
  bankAccounts: Array.isArray(data?.finance?.bankAccounts) ? data.finance.bankAccounts.length : 0,
  moneyTransfers: Array.isArray(data?.finance?.moneyTransfers) ? data.finance.moneyTransfers.length : 0,
  partySettlements: Array.isArray(data?.finance?.partySettlements) ? data.finance.partySettlements.length : 0,
  cashRegisters: Array.isArray(data?.finance?.cashRegisters) ? data.finance.cashRegisters.length : 0,
  cashRegisterSessions: Array.isArray(data?.finance?.cashRegisterSessions) ? data.finance.cashRegisterSessions.length : 0,
  cashMovements: Array.isArray(data?.finance?.cashMovements) ? data.finance.cashMovements.length : 0,
  bankTransactions: Array.isArray(data?.finance?.bankTransactions) ? data.finance.bankTransactions.length : 0,
  journalEntries: Array.isArray(data?.finance?.journalEntries) ? data.finance.journalEntries.length : 0,
  dailyClosings: Array.isArray(data?.finance?.dailyClosings) ? data.finance.dailyClosings.length : 0,
  chartOfAccounts: Array.isArray(data?.finance?.chartOfAccounts) ? data.finance.chartOfAccounts.length : 0,
  fiscalPeriods: Array.isArray(data?.finance?.fiscalPeriods) ? data.finance.fiscalPeriods.length : 0,
  taxCodes: Array.isArray(data?.finance?.taxCodes) ? data.finance.taxCodes.length : 0,
  bankReconciliations: Array.isArray(data?.finance?.bankReconciliations) ? data.finance.bankReconciliations.length : 0,
  fixedAssets: Array.isArray(data?.finance?.fixedAssets) ? data.finance.fixedAssets.length : 0,
  depreciationEntries: Array.isArray(data?.finance?.depreciationEntries) ? data.finance.depreciationEntries.length : 0,
  budgets: Array.isArray(data?.finance?.budgets) ? data.finance.budgets.length : 0,
  departments: Array.isArray(data?.hrm?.departments) ? data.hrm.departments.length : 0,
  positions: Array.isArray(data?.hrm?.positions) ? data.hrm.positions.length : 0,
  employees: Array.isArray(data?.hrm?.employees) ? data.hrm.employees.length : 0,
  attendance: Array.isArray(data?.hrm?.attendance) ? data.hrm.attendance.length : 0,
  attendanceOvertimeDecisions: Array.isArray(data?.hrm?.attendanceOvertimeDecisions) ? data.hrm.attendanceOvertimeDecisions.length : 0,
  payrollOvertimeCorrections: Array.isArray(data?.hrm?.payrollOvertimeCorrections) ? data.hrm.payrollOvertimeCorrections.length : 0,
  payrollOvertimeCorrectionEvents: Array.isArray(data?.hrm?.payrollOvertimeCorrectionEvents) ? data.hrm.payrollOvertimeCorrectionEvents.length : 0,
  shifts: Array.isArray(data?.hrm?.shifts) ? data.hrm.shifts.length : 0,
  leaveRequests: Array.isArray(data?.hrm?.leaveRequests) ? data.hrm.leaveRequests.length : 0,
  holidays: Array.isArray(data?.hrm?.holidays) ? data.hrm.holidays.length : 0,
  payroll: Array.isArray(data?.hrm?.payroll) ? data.hrm.payroll.length : 0,
  coupons: Array.isArray(data?.promo?.coupons) ? data.promo.coupons.length : 0,
  giftCards: Array.isArray(data?.promo?.giftCards) ? data.promo.giftCards.length : 0,
  discounts: Array.isArray(data?.promo?.discounts) ? data.promo.discounts.length : 0,
  notifications: Array.isArray(data?.communication?.notifications) ? data.communication.notifications.length : 0,
  ...(Array.isArray(data?.communication?.notificationDismissals) ? { notificationDismissals: data.communication.notificationDismissals.length } : {}),
  messages: Array.isArray(data?.communication?.messages) ? data.communication.messages.length : 0,
  deleteAccountRequests: Array.isArray(data?.account?.deleteAccountRequests)
    ? data.account.deleteAccountRequests.length
    : 0,
  settings: Array.isArray(data?.settings) ? data.settings.length : 0,
  auditLogs: Array.isArray(data?.auditLogs) ? data.auditLogs.length : 0,
});

const getRecordCountMismatches = (declared = {}, actual = {}) =>
  Object.keys(actual).reduce((items, key) => {
    if (declared?.[key] === undefined || declared?.[key] === null) return items;

    if (Number(declared[key] ?? 0) !== Number(actual[key] ?? 0)) {
      items.push({
        key,
        declared: Number(declared[key] || 0),
        actual: Number(actual[key] || 0),
      });
    }

    return items;
  }, []);

const hasPasswordFields = (backup = {}) => {
  const users = backup?.data?.access?.users;
  if (!Array.isArray(users)) return false;

  return users.some((user) =>
    Object.keys(user || {}).some((key) => /password|passwordHash/i.test(key))
  );
};

const validateBackupPayload = ({
  backup = {},
  expectedCompanyId = "",
  allowAnyCompany = false,
} = {}) => {
  const formatValid = backup?.format === "zensoft-pos-company-backup";
  const version = Number(backup?.version || 0);
  const versionSupported = [1, 2].includes(version);
  const hasData = Boolean(backup?.data && typeof backup.data === "object");
  const targetCompany = getBackupTargetCompany(backup);
  const companyMatch =
    allowAnyCompany ||
    !expectedCompanyId ||
    (targetCompany.id && targetCompany.id === expectedCompanyId);

  const expectedChecksum = String(backup?.integrity?.sha256 || "").trim().toLowerCase();
  const actualChecksum = hasData ? createDataChecksum(backup.data) : "";
  const checksumStatus = !expectedChecksum
    ? "missing"
    : expectedChecksum === actualChecksum
      ? "valid"
      : "invalid";

  const actualRecordCounts = getActualRecordCounts(backup?.data || {});
  const declaredRecordCounts = backup?.recordCounts || {};
  const recordCountMismatches = getRecordCountMismatches(
    declaredRecordCounts,
    actualRecordCounts
  );
  const passwordFieldsFound = hasPasswordFields(backup);
  const warnings = [];

  if (!formatValid) warnings.push("Unsupported backup format");
  if (!versionSupported) warnings.push(`Unsupported backup version: ${version || "unknown"}`);
  if (!hasData) warnings.push("Backup data section is missing");
  if (!targetCompany.id) warnings.push("Target company ID is missing");
  if (!companyMatch) warnings.push("This backup belongs to a different company");
  if (checksumStatus === "missing") warnings.push("Integrity checksum is missing; create a fresh backup before restoring");
  if (checksumStatus === "invalid") warnings.push("Integrity checksum does not match; the file may be changed or damaged");
  if (recordCountMismatches.length) warnings.push("Declared record counts do not match the backup data");
  if (passwordFieldsFound) warnings.push("Unexpected password fields were found in the backup");

  const canRestore =
    formatValid &&
    versionSupported &&
    hasData &&
    Boolean(targetCompany.id) &&
    companyMatch &&
    checksumStatus === "valid" &&
    recordCountMismatches.length === 0 &&
    !passwordFieldsFound;

  return {
    canRestore,
    format: backup?.format || "",
    version,
    exportedAt: backup?.exportedAt || null,
    exportedBy: backup?.exportedBy || null,
    targetCompany,
    integrity: {
      algorithm: backup?.integrity?.algorithm || "SHA-256",
      status: checksumStatus,
      expectedChecksum,
      actualChecksum,
    },
    security: {
      userPasswordsExcluded: backup?.security?.userPasswordsExcluded === true,
      sensitiveSettingsRedacted: backup?.security?.sensitiveSettingsRedacted === true,
      passwordFieldsFound,
    },
    recordCounts: {
      declared: declaredRecordCounts,
      actual: actualRecordCounts,
      mismatches: recordCountMismatches,
      total: Object.values(actualRecordCounts).reduce(
        (sum, value) => sum + Number(value || 0),
        0
      ),
    },
    warnings,
  };
};

const previewBackupRestore = async (req, res, next) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({
        success: false,
        message: "Select a JSON backup file",
      });
    }

    let backup;

    try {
      backup = JSON.parse(req.file.buffer.toString("utf8"));
    } catch (_error) {
      return res.status(400).json({
        success: false,
        message: "Backup file contains invalid JSON",
      });
    }

    const validation = validateBackupPayload({
      backup,
      expectedCompanyId: req.user?.companyId || "",
      allowAnyCompany: isSuperAdminUser(req.user) || !req.user?.companyId,
    });

    return res.status(200).json({
      success: true,
      message: validation.canRestore
        ? "Backup passed restore compatibility checks"
        : "Backup preview completed with warnings",
      data: {
        ...validation,
        file: {
          name: req.file.originalname,
          sizeBytes: req.file.size,
        },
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
        action: {
          in: ["export", "scheduled_export"],
        },
        status: "SUCCESS",
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
      select: {
        id: true,
        action: true,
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
        history: history.map((item) => ({
          ...item,
          backupType:
            item.action === "scheduled_export" ? "scheduled" : "manual",
          downloadAvailable:
            item.action === "scheduled_export" &&
            item?.metadata?.storage === "cloudinary-authenticated-raw" &&
            Boolean(item?.metadata?.publicId),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getStoredBackupDownload = async (req, res, next) => {
  try {
    const backupId = String(req.params?.backupId || "").trim();
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const superAdmin = isSuperAdminUser(req.user);

    if (!backupId) {
      return res.status(400).json({
        success: false,
        message: "Backup history ID is required",
      });
    }

    if (
      requestedCompanyId &&
      !superAdmin &&
      requestedCompanyId !== req.user?.companyId
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot download another company's backup",
      });
    }

    if (!superAdmin && !req.user?.companyId) {
      return res.status(400).json({
        success: false,
        message: "A company-scoped account is required",
      });
    }

    const historyItem = await prisma.auditLog.findFirst({
      where: {
        id: backupId,
        module: "backup",
        action: "scheduled_export",
        status: "SUCCESS",
        ...(superAdmin
          ? requestedCompanyId
            ? { companyId: requestedCompanyId }
            : {}
          : { companyId: req.user.companyId }),
      },
      select: {
        id: true,
        companyId: true,
        metadata: true,
        createdAt: true,
      },
    });

    const publicId = historyItem?.metadata?.publicId;
    const storage = historyItem?.metadata?.storage;

    if (
      !historyItem ||
      storage !== "cloudinary-authenticated-raw" ||
      !publicId
    ) {
      return res.status(404).json({
        success: false,
        message: "Stored scheduled backup not found",
      });
    }

    const downloadUrl = createScheduledBackupDownloadUrl({
      publicId,
    });

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      message: "Temporary backup download link created",
      data: {
        backupId: historyItem.id,
        companyId: historyItem.companyId,
        fileName:
          historyItem?.metadata?.fileName ||
          `zensoft-pos-scheduled-backup-${new Date(
            historyItem.createdAt
          )
            .toISOString()
            .slice(0, 10)}.json`,
        downloadUrl,
        expiresInSeconds: Math.min(
          Math.max(
            Number.parseInt(
              process.env.BACKUP_DOWNLOAD_URL_TTL_SECONDS || "300",
              10
            ) || 300,
            1
          ),
          3600
        ),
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
      landedCosts,
      billsOfMaterial,
      manufacturingOrders,
      stockMovements,
      stockAdjustments,
      stockTransfers,
      stockCounts,
      expenseCategories,
      expenses,
      incomeCategories,
      incomes,
      bankAccounts,
      moneyTransfers,
      partySettlements,
      cashRegisters,
      cashRegisterSessions,
      cashMovements,
      bankTransactions,
      journalEntries,
      dailyClosings,
      chartOfAccounts,
      fiscalPeriods,
      taxCodes,
      bankReconciliations,
      fixedAssets,
      depreciationEntries,
      budgets,
      departments,
      positions,
      employees,
      attendance,
      attendanceOvertimeDecisions,
      payrollOvertimeCorrections,
      payrollOvertimeCorrectionEvents,
      shifts,
      leaveRequests,
      holidays,
      payroll,
      coupons,
      giftCards,
      discounts,
      deleteAccountRequests,
      notifications,
      notificationDismissals,
      messages,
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
        include: {
          items: true,
          payments: true,
          returnOperations: {
            include: {
              returnItems: true,
              exchangeItems: true,
              payments: true,
            },
          },
        },
      }),
      prisma.purchase.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: {
          items: true,
          payments: true,
          returnOperations: {
            include: { payments: true },
          },
        },
      }),
      prisma.purchaseOrder.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.purchaseReturn.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.landedCost.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: {
          charges: { orderBy: { createdAt: "asc" } },
          allocations: { orderBy: { createdAt: "asc" } },
        },
      }),
      prisma.billOfMaterial.findMany({
        where: { companyId },
        orderBy: [{ code: "asc" }, { version: "asc" }],
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      }),
      prisma.manufacturingOrder.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: {
          materials: { orderBy: { createdAt: "asc" } },
          output: true,
          completions: {
            orderBy: { sequence: "asc" },
            include: { materials: { orderBy: { createdAt: "asc" } } },
          },
          materialReplans: { orderBy: { sequence: "asc" } },
          events: { orderBy: { createdAt: "asc" } },
        },
      }),
      prisma.stockMovement.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.stockAdjustment.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.stockTransfer.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: { items: true },
      }),
      prisma.stockCount.findMany({
        where: { companyId },
        orderBy: { createdAt: "asc" },
        include: {
          items: { orderBy: { createdAt: "asc" } },
          events: { orderBy: { createdAt: "asc" } },
        },
      }),
      prisma.expenseCategory.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.expense.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.incomeCategory.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.income.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.bankAccount.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.moneyTransfer.findMany({
        where: { companyId },
        orderBy: [{ transferDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.partySettlement.findMany({
        where: { companyId },
        orderBy: [{ effectiveAt: "asc" }, { createdAt: "asc" }],
        include: { allocations: true, payments: true },
      }),
      prisma.cashRegister.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.cashRegisterSession.findMany({ where: { companyId }, orderBy: { openedAt: "asc" } }),
      prisma.cashMovement.findMany({ where: { companyId }, orderBy: { occurredAt: "asc" } }),
      prisma.bankTransaction.findMany({ where: { companyId }, orderBy: { transactionAt: "asc" } }),
      prisma.journalEntry.findMany({ where: { companyId }, orderBy: { entryDate: "asc" }, include: { lines: true } }),
      prisma.dailyClosing.findMany({ where: { companyId }, orderBy: { businessDate: "asc" } }),
      prisma.chartOfAccount.findMany({ where: { companyId }, orderBy: { code: "asc" } }),
      prisma.fiscalPeriod.findMany({ where: { companyId }, orderBy: { startDate: "asc" } }),
      prisma.taxCode.findMany({ where: { companyId }, orderBy: { code: "asc" } }),
      prisma.bankReconciliation.findMany({ where: { companyId }, orderBy: { statementEndDate: "asc" }, include: { lines: true } }),
      prisma.fixedAsset.findMany({ where: { companyId }, orderBy: { createdAt: "asc" }, include: { depreciationEntries: true } }),
      prisma.depreciationEntry.findMany({ where: { companyId }, orderBy: { periodDate: "asc" } }),
      prisma.budget.findMany({ where: { companyId }, orderBy: { createdAt: "asc" }, include: { lines: true } }),
      prisma.department.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.position.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.employee.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.attendance.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.attendanceOvertimeDecision.findMany({ where: { companyId }, orderBy: { decidedAt: "asc" } }),
      prisma.payrollOvertimeCorrection.findMany({ where: { companyId }, orderBy: { requestedAt: "asc" } }),
      prisma.payrollOvertimeCorrectionEvent.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.shift.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.leaveRequest.findMany({
        where: { companyId },
        orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.holiday.findMany({
        where: { companyId },
        orderBy: [{ holidayDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.payroll.findMany({
        where: { companyId },
        orderBy: [{ payrollMonth: "asc" }, { createdAt: "asc" }],
      }),
      prisma.coupon.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.giftCard.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.discount.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.deleteAccountRequest.findMany({
        where: { companyId },
        orderBy: [{ requestedAt: "asc" }, { createdAt: "asc" }],
      }),
      prisma.userNotification.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } }),
      prisma.$queryRawUnsafe(`SELECT d.* FROM "UserNotificationDismissal" d JOIN "User" u ON u."id" = d."userId"
        JOIN "UserNotification" n ON n."id" = d."notificationId" WHERE d."scopeKey" = $1 AND u."companyId" = $1
        AND n."userId" IS NULL AND (n."companyId" = $1 OR n."companyId" IS NULL) ORDER BY d."notificationId", d."userId"`, companyId),
      prisma.userMessage.findMany({ where: { companyId }, orderBy: { sentAt: "asc" } }),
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
        landedCosts,
      },
      manufacturing: {
        billsOfMaterial,
        manufacturingOrders,
      },
      stock: {
        stockMovements,
        stockAdjustments,
        stockTransfers,
        stockCounts,
      },
      finance: {
        expenseCategories,
        expenses,
        incomeCategories,
        incomes,
        bankAccounts,
        moneyTransfers,
        partySettlements,
        cashRegisters,
        cashRegisterSessions,
        cashMovements,
        bankTransactions,
        journalEntries,
        dailyClosings,
        chartOfAccounts,
        fiscalPeriods,
        taxCodes,
        bankReconciliations,
        fixedAssets,
        depreciationEntries,
        budgets,
      },
      hrm: {
        departments,
        positions,
        employees,
        attendance,
        attendanceOvertimeDecisions,
        payrollOvertimeCorrections,
        payrollOvertimeCorrectionEvents,
        shifts,
        leaveRequests,
        holidays,
        payroll,
      },
      promo: {
        coupons,
        giftCards,
        discounts,
      },
      communication: {
        notifications,
        notificationDismissals,
        messages,
      },
      account: {
        deleteAccountRequests,
      },
      auditLogs,
    };

    const recordCounts = getActualRecordCounts(data);

    const backup = {
      format: "zensoft-pos-company-backup",
      version: 2,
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

    if (!req.backupContext?.skipAudit) {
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
  exportCompanyBackup,
  getBackupCompanies,
  getBackupHistory,
  getStoredBackupDownload,
  previewBackupRestore,
  validateBackupPayload,
};
