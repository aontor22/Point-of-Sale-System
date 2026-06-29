const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

let tablesReady = false;

const RESOURCE_CONFIG = {
  packages: {
    table: "SuperAdminPackage",
    label: "Package",
    dataKey: "packages",
    dateField: "createdAt",
    orderBy: '"createdAt" DESC',
    searchFields: ["packageName", "packageCode", "billingCycle", "features", "status"],
    numericFields: ["price"],
    integerFields: ["maxUsers", "maxStores"],
    dateFields: [],
    fields: [
      "packageName",
      "packageCode",
      "price",
      "billingCycle",
      "maxUsers",
      "maxStores",
      "features",
      "description",
      "status",
    ],
    required: ["packageName"],
    defaults: {
      packageCode: "PKG",
      price: 0,
      billingCycle: "Monthly",
      maxUsers: 1,
      maxStores: 1,
      features: "POS, Inventory, Reports",
      description: "",
      status: "Active",
    },
  },
  domains: {
    table: "SuperAdminDomain",
    label: "Domain",
    dataKey: "domains",
    dateField: "createdAt",
    orderBy: '"createdAt" DESC',
    searchFields: ["companyName", "domain", "provider", "plan", "sslStatus", "status"],
    numericFields: [],
    integerFields: [],
    dateFields: ["renewalDate"],
    fields: [
      "companyName",
      "domain",
      "provider",
      "plan",
      "sslStatus",
      "renewalDate",
      "status",
      "note",
    ],
    required: ["companyName", "domain"],
    defaults: {
      provider: "Cloudflare",
      plan: "Business",
      sslStatus: "Active",
      renewalDate: null,
      status: "Connected",
      note: "",
    },
  },
  transactions: {
    table: "SuperAdminPurchaseTransaction",
    label: "Purchase transaction",
    dataKey: "transactions",
    dateField: "purchaseDate",
    orderBy: '"purchaseDate" DESC, "createdAt" DESC',
    searchFields: ["transactionNo", "companyName", "packageName", "paymentMethod", "status", "note"],
    numericFields: ["amount"],
    integerFields: [],
    dateFields: ["purchaseDate", "expiryDate"],
    fields: [
      "transactionNo",
      "companyName",
      "packageName",
      "paymentMethod",
      "amount",
      "currency",
      "status",
      "purchaseDate",
      "expiryDate",
      "note",
    ],
    required: ["companyName", "packageName", "amount"],
    defaults: {
      transactionNo: "",
      paymentMethod: "Card",
      amount: 0,
      currency: "USD",
      status: "Paid",
      purchaseDate: null,
      expiryDate: null,
      note: "",
    },
  },
};

const toNumber = (value) => Number(value || 0);

const toInt = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const normalizeStatus = (value) => String(value || "").trim();

const tableName = (resource) => RESOURCE_CONFIG[resource]?.table;

const ensureSuperAdminTables = async () => {
  if (tablesReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SuperAdminPackage" (
      "id" TEXT PRIMARY KEY,
      "packageName" TEXT NOT NULL,
      "packageCode" TEXT,
      "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
      "billingCycle" TEXT NOT NULL DEFAULT 'Monthly',
      "maxUsers" INTEGER NOT NULL DEFAULT 1,
      "maxStores" INTEGER NOT NULL DEFAULT 1,
      "features" TEXT,
      "description" TEXT,
      "status" TEXT NOT NULL DEFAULT 'Active',
      "updatedById" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SuperAdminDomain" (
      "id" TEXT PRIMARY KEY,
      "companyName" TEXT NOT NULL,
      "domain" TEXT NOT NULL,
      "provider" TEXT,
      "plan" TEXT,
      "sslStatus" TEXT NOT NULL DEFAULT 'Active',
      "renewalDate" TIMESTAMP(3),
      "status" TEXT NOT NULL DEFAULT 'Connected',
      "note" TEXT,
      "updatedById" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SuperAdminPurchaseTransaction" (
      "id" TEXT PRIMARY KEY,
      "transactionNo" TEXT NOT NULL,
      "companyName" TEXT NOT NULL,
      "packageName" TEXT NOT NULL,
      "paymentMethod" TEXT,
      "amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
      "currency" TEXT NOT NULL DEFAULT 'USD',
      "status" TEXT NOT NULL DEFAULT 'Paid',
      "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "expiryDate" TIMESTAMP(3),
      "note" TEXT,
      "updatedById" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SuperAdminActivityLog" (
      "id" TEXT PRIMARY KEY,
      "module" TEXT NOT NULL,
      "action" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "description" TEXT,
      "status" TEXT NOT NULL DEFAULT 'Success',
      "actorName" TEXT,
      "actorRole" TEXT,
      "ipAddress" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminPackage_status_idx" ON "SuperAdminPackage" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminDomain_status_idx" ON "SuperAdminDomain" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_status_idx" ON "SuperAdminPurchaseTransaction" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_createdAt_idx" ON "SuperAdminActivityLog" ("createdAt");`);

  await seedSuperAdminTables();
  tablesReady = true;
};

const rawCount = async (table) => {
  const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "${table}"`);
  return Number(rows?.[0]?.count || 0);
};

const seedSuperAdminTables = async () => {
  const packageCount = await rawCount("SuperAdminPackage");
  if (packageCount === 0) {
    const packages = [
      [randomUUID(), "Starter", "STARTER", 29, "Monthly", 5, 1, "POS, Products, Basic Reports", "Entry package for small stores", "Active"],
      [randomUUID(), "Business", "BUSINESS", 79, "Monthly", 25, 5, "POS, Inventory, Reports, HRM", "Growing business package", "Active"],
      [randomUUID(), "Enterprise", "ENTERPRISE", 199, "Yearly", 100, 25, "Multi store, Advanced Reports, Priority Support", "Enterprise package", "Active"],
    ];

    for (const item of packages) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "SuperAdminPackage" ("id", "packageName", "packageCode", "price", "billingCycle", "maxUsers", "maxStores", "features", "description", "status") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        ...item
      );
    }
  }

  const domainCount = await rawCount("SuperAdminDomain");
  if (domainCount === 0) {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { name: true, domain: true, status: true, createdAt: true },
    });

    const domains = companies.length
      ? companies.map((company, index) => ({
          companyName: company.name,
          domain: company.domain || `${company.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company"}.com`,
          provider: "Cloudflare",
          plan: index % 2 === 0 ? "Business" : "Standard",
          sslStatus: company.status ? "Active" : "Pending",
          renewalDate: new Date(Date.now() + (90 + index * 20) * 24 * 60 * 60 * 1000),
          status: company.status ? "Connected" : "Pending",
          note: "Auto-created from company profile",
        }))
      : [
          { companyName: "Zensoft POS", domain: "zensoftpos.com", provider: "Cloudflare", plan: "Business", sslStatus: "Active", renewalDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000), status: "Connected", note: "Default domain" },
        ];

    for (const item of domains) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "SuperAdminDomain" ("id", "companyName", "domain", "provider", "plan", "sslStatus", "renewalDate", "status", "note") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        randomUUID(),
        item.companyName,
        item.domain,
        item.provider,
        item.plan,
        item.sslStatus,
        item.renewalDate,
        item.status,
        item.note
      );
    }
  }

  const transactionCount = await rawCount("SuperAdminPurchaseTransaction");
  if (transactionCount === 0) {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { name: true, createdAt: true },
    });

    const fallbackCompanies = companies.length ? companies : [{ name: "Zensoft POS", createdAt: new Date() }];

    for (const [index, company] of fallbackCompanies.entries()) {
      const packageName = index % 3 === 0 ? "Enterprise" : index % 2 === 0 ? "Business" : "Starter";
      const amount = packageName === "Enterprise" ? 199 : packageName === "Business" ? 79 : 29;
      const purchaseDate = new Date(company.createdAt || Date.now());
      const expiryDate = new Date(purchaseDate.getTime() + 365 * 24 * 60 * 60 * 1000);

      await prisma.$executeRawUnsafe(
        `INSERT INTO "SuperAdminPurchaseTransaction" ("id", "transactionNo", "companyName", "packageName", "paymentMethod", "amount", "currency", "status", "purchaseDate", "expiryDate", "note") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        randomUUID(),
        `TXN-${String(index + 1).padStart(5, "0")}`,
        company.name,
        packageName,
        index % 2 === 0 ? "Card" : "Bank",
        amount,
        "USD",
        "Paid",
        purchaseDate,
        expiryDate,
        "Auto-created subscription transaction"
      );
    }
  }

  const logCount = await rawCount("SuperAdminActivityLog");
  if (logCount === 0) {
    const logs = [
      [randomUUID(), "Super Admin", "System Ready", "Super admin APIs initialized", "Packages, domains, transactions, overview and activity log are ready", "Success", "System", "System", null],
      [randomUUID(), "Dashboard", "Overview", "System overview generated", "System health and module summaries are available", "Success", "System", "System", null],
    ];

    for (const item of logs) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "SuperAdminActivityLog" ("id", "module", "action", "title", "description", "status", "actorName", "actorRole", "ipAddress") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        ...item
      );
    }
  }
};

const getActor = (req) => ({
  actorName: req.user?.fullName || req.user?.email || "System User",
  actorRole: String(req.user?.roleType || req.user?.role?.name || "User").replace(/_/g, " "),
  ipAddress: req.ip || req.headers["x-forwarded-for"] || null,
});

const createActivityLog = async (req, module, action, title, description, status = "Success") => {
  try {
    await ensureSuperAdminTables();
    const actor = getActor(req);
    await prisma.$executeRawUnsafe(
      `INSERT INTO "SuperAdminActivityLog" ("id", "module", "action", "title", "description", "status", "actorName", "actorRole", "ipAddress") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      randomUUID(),
      module,
      action,
      title,
      description || null,
      status,
      actor.actorName,
      actor.actorRole,
      actor.ipAddress
    );
  } catch (error) {
    console.error("Failed to write super admin activity log", error);
  }
};

const formatRow = (row = {}) => {
  const normalized = { ...row };
  Object.keys(normalized).forEach((key) => {
    if (typeof normalized[key] === "bigint") normalized[key] = Number(normalized[key]);
  });
  return normalized;
};

const buildWhere = (req, config) => {
  const values = [];
  const clauses = [];
  const { search, status, startDate, endDate } = req.query;

  if (search) {
    const searchClauses = config.searchFields.map((field) => `"${field}" ILIKE $${values.length + 1}`);
    values.push(`%${String(search).trim()}%`);
    clauses.push(`(${searchClauses.join(" OR ")})`);
  }

  if (status && status !== "all") {
    values.push(normalizeStatus(status));
    clauses.push(`LOWER("status") = LOWER($${values.length})`);
  }

  if (startDate && config.dateField) {
    values.push(new Date(startDate));
    clauses.push(`"${config.dateField}" >= $${values.length}`);
  }

  if (endDate && config.dateField) {
    const inclusiveEnd = new Date(endDate);
    inclusiveEnd.setHours(23, 59, 59, 999);
    values.push(inclusiveEnd);
    clauses.push(`"${config.dateField}" <= $${values.length}`);
  }

  return {
    values,
    whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
  };
};

const getSummary = async (resource, config) => {
  const table = config.table;

  if (resource === "packages") {
    const rows = await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS total,
        SUM(CASE WHEN LOWER("status") = 'active' THEN 1 ELSE 0 END)::int AS active,
        COALESCE(SUM("price"), 0)::float AS totalValue,
        COALESCE(AVG("price"), 0)::float AS averagePrice
      FROM "${table}"
    `);
    return rows[0] || {};
  }

  if (resource === "domains") {
    const rows = await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS total,
        SUM(CASE WHEN LOWER("status") = 'connected' THEN 1 ELSE 0 END)::int AS connected,
        SUM(CASE WHEN LOWER("sslStatus") = 'active' THEN 1 ELSE 0 END)::int AS activeSsl,
        SUM(CASE WHEN "renewalDate" IS NOT NULL AND "renewalDate" <= NOW() + INTERVAL '30 days' THEN 1 ELSE 0 END)::int AS renewalSoon
      FROM "${table}"
    `);
    return rows[0] || {};
  }

  if (resource === "transactions") {
    const rows = await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS total,
        COALESCE(SUM("amount"), 0)::float AS totalAmount,
        SUM(CASE WHEN LOWER("status") = 'paid' THEN 1 ELSE 0 END)::int AS paid,
        SUM(CASE WHEN LOWER("status") = 'pending' THEN 1 ELSE 0 END)::int AS pending
      FROM "${table}"
    `);
    return rows[0] || {};
  }

  return {};
};

const getResourceList = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.max(Number(req.query.limit || 10), 1);
    const offset = (page - 1) * limit;
    const { values, whereSql } = buildWhere(req, config);

    const countRows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "${table}" ${whereSql}`,
      ...values
    );
    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "${table}" ${whereSql} ORDER BY ${config.orderBy} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      ...values,
      limit,
      offset
    );

    const summary = await getSummary(resource, config);

    res.status(200).json({
      success: true,
      message: `${config.label} list fetched successfully`,
      data: {
        [config.dataKey]: rows.map(formatRow),
        items: rows.map(formatRow),
        summary,
        pagination: {
          total,
          page,
          limit,
          totalPages,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getResourceById = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1 LIMIT 1`, req.params.id);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: `${config.label} not found` });
    }

    res.status(200).json({
      success: true,
      message: `${config.label} fetched successfully`,
      data: { item: formatRow(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const normalizePayload = (resource, payload = {}, isCreate = true) => {
  const config = RESOURCE_CONFIG[resource];
  const result = {};

  config.fields.forEach((field) => {
    const fallback = isCreate ? config.defaults[field] : undefined;
    const rawValue = payload[field] !== undefined ? payload[field] : fallback;

    if (rawValue === undefined) return;

    if (config.numericFields.includes(field)) {
      result[field] = toNumber(rawValue);
    } else if (config.integerFields.includes(field)) {
      result[field] = toInt(rawValue);
    } else if (config.dateFields.includes(field)) {
      result[field] = rawValue ? new Date(rawValue) : null;
    } else {
      result[field] = rawValue === null ? null : String(rawValue).trim();
    }
  });

  if (resource === "transactions" && isCreate && !result.transactionNo) {
    result.transactionNo = `TXN-${Date.now().toString().slice(-8)}`;
  }

  if (resource === "packages" && isCreate && !result.packageCode) {
    result.packageCode = String(result.packageName || "PKG").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "PKG";
  }

  if (resource === "transactions" && isCreate && !result.purchaseDate) {
    result.purchaseDate = new Date();
  }

  return result;
};

const validatePayload = (resource, payload) => {
  const config = RESOURCE_CONFIG[resource];
  const missing = config.required.filter((field) => payload[field] === undefined || payload[field] === null || payload[field] === "");
  return missing;
};

const createResource = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const payload = normalizePayload(resource, req.body || {}, true);
    const missing = validatePayload(resource, payload);

    if (missing.length) {
      return res.status(400).json({ success: false, message: `${missing.join(", ")} required` });
    }

    const id = randomUUID();
    const fields = Object.keys(payload);
    const columns = fields.map((field) => `"${field}"`).join(", ");
    const placeholders = fields.map((_, index) => `$${index + 2}`).join(", ");
    const values = fields.map((field) => payload[field]);

    await prisma.$executeRawUnsafe(
      `INSERT INTO "${table}" ("id", ${columns}, "updatedById") VALUES ($1, ${placeholders}, $${fields.length + 2})`,
      id,
      ...values,
      req.user?.id || null
    );

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1`, id);
    const item = formatRow(rows[0]);

    await createActivityLog(
      req,
      `Super Admin ${config.label}`,
      "Create",
      `${config.label} created`,
      `${config.label} ${item.packageName || item.companyName || item.transactionNo || item.domain || item.id} created successfully`
    );

    res.status(201).json({
      success: true,
      message: `${config.label} created successfully`,
      data: { item, [resource.slice(0, -1)]: item },
    });
  } catch (error) {
    next(error);
  }
};

const updateResource = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const existingRows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1 LIMIT 1`, req.params.id);

    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: `${config.label} not found` });
    }

    const payload = normalizePayload(resource, req.body || {}, false);
    const fields = Object.keys(payload);

    if (!fields.length) {
      return res.status(400).json({ success: false, message: "No update data provided" });
    }

    const setSql = fields.map((field, index) => `"${field}" = $${index + 1}`).join(", ");
    const values = fields.map((field) => payload[field]);

    await prisma.$executeRawUnsafe(
      `UPDATE "${table}" SET ${setSql}, "updatedById" = $${fields.length + 1}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $${fields.length + 2}`,
      ...values,
      req.user?.id || null,
      req.params.id
    );

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1`, req.params.id);
    const item = formatRow(rows[0]);

    await createActivityLog(
      req,
      `Super Admin ${config.label}`,
      "Update",
      `${config.label} updated`,
      `${config.label} ${item.packageName || item.companyName || item.transactionNo || item.domain || item.id} updated successfully`
    );

    res.status(200).json({
      success: true,
      message: `${config.label} updated successfully`,
      data: { item, [resource.slice(0, -1)]: item },
    });
  } catch (error) {
    next(error);
  }
};

const deleteResource = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const existingRows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1 LIMIT 1`, req.params.id);

    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: `${config.label} not found` });
    }

    await prisma.$executeRawUnsafe(`DELETE FROM "${table}" WHERE "id" = $1`, req.params.id);

    const item = formatRow(existingRows[0]);
    await createActivityLog(
      req,
      `Super Admin ${config.label}`,
      "Delete",
      `${config.label} deleted`,
      `${config.label} ${item.packageName || item.companyName || item.transactionNo || item.domain || item.id} deleted successfully`
    );

    res.status(200).json({
      success: true,
      message: `${config.label} deleted successfully`,
    });
  } catch (error) {
    next(error);
  }
};


const shortDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toISOString().slice(0, 10);
};

const getLatestTransactionMap = async () => {
  await ensureSuperAdminTables();
  const rows = await prisma.$queryRawUnsafe(`
    SELECT DISTINCT ON (LOWER("companyName")) *
    FROM "SuperAdminPurchaseTransaction"
    ORDER BY LOWER("companyName"), "purchaseDate" DESC, "createdAt" DESC
  `);

  return rows.reduce((map, row) => {
    map.set(String(row.companyName || "").toLowerCase(), row);
    return map;
  }, new Map());
};

const getSuperAdminDashboard = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [companyCount, activeCompanyCount, salesToday, subscriptions] = await Promise.all([
      prisma.company.count(),
      prisma.company.count({ where: { status: true } }),
      prisma.sale.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total, COALESCE(SUM("amount"), 0)::float AS revenue FROM "SuperAdminPurchaseTransaction"`),
    ]);

    res.status(200).json({
      success: true,
      message: "Super admin dashboard fetched successfully",
      data: {
        summary: {
          companies: companyCount,
          activeCompanies: activeCompanyCount,
          subscriptions: Number(subscriptions?.[0]?.total || 0),
          subscriptionRevenue: Number(subscriptions?.[0]?.revenue || 0),
          salesToday,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCompanies = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const latestTransactions = await getLatestTransactionMap();
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        users: {
          orderBy: { createdAt: "asc" },
          select: { fullName: true, email: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    const rows = [];
    for (const company of companies) {
      const saleAgg = await prisma.sale.aggregate({
        where: { companyId: company.id },
        _sum: { grandTotal: true },
      });
      const latest = latestTransactions.get(String(company.name || "").toLowerCase());
      rows.push({
        id: company.id,
        company: company.name,
        email: company.email || company.users?.[0]?.email || "-",
        owner: company.users?.[0]?.fullName || "Admin User",
        domain: company.domain || "-",
        subscription: latest?.packageName || "Standard",
        status: company.status ? "Active" : "Suspended",
        users: company._count?.users || 0,
        revenue: Number(saleAgg?._sum?.grandTotal || 0),
        registered: shortDate(company.createdAt),
        expiry: shortDate(latest?.expiryDate),
      });
    }

    res.status(200).json({
      success: true,
      message: "Companies fetched successfully",
      data: {
        companies: rows,
        items: rows,
        summary: {
          total: rows.length,
          active: rows.filter((item) => item.status === "Active").length,
          suspended: rows.filter((item) => item.status === "Suspended").length,
          totalRevenue: rows.reduce((sum, item) => sum + Number(item.revenue || 0), 0),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSubscriptions = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const rows = await prisma.$queryRawUnsafe(`
      SELECT * FROM "SuperAdminPurchaseTransaction"
      ORDER BY "purchaseDate" DESC, "createdAt" DESC
    `);

    const subscriptions = rows.map((row) => ({
      id: row.id,
      company: row.companyName,
      subscription: row.packageName,
      price: Number(row.amount || 0),
      billing: row.packageName === "Enterprise" ? "Yearly" : "Monthly",
      status: row.status,
      paymentMethod: row.paymentMethod || "-",
      startDate: shortDate(row.purchaseDate),
      renewalDate: shortDate(row.expiryDate),
      autoRenew: row.status === "Paid" ? "Yes" : "No",
    }));

    res.status(200).json({
      success: true,
      message: "Subscriptions fetched successfully",
      data: {
        subscriptions,
        items: subscriptions,
        summary: {
          total: subscriptions.length,
          active: subscriptions.filter((item) => item.status === "Paid").length,
          revenue: subscriptions.reduce((sum, item) => sum + Number(item.price || 0), 0),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSystemOverview = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();

    const [
      companyCount,
      activeCompanyCount,
      userCount,
      productCount,
      saleCount,
      purchaseCount,
      saleAgg,
      purchaseAgg,
      packageCount,
      domainCount,
      transactionAgg,
      activityCount,
    ] = await Promise.all([
      prisma.company.count(),
      prisma.company.count({ where: { status: true } }),
      prisma.user.count(),
      prisma.product.count(),
      prisma.sale.count(),
      prisma.purchase.count(),
      prisma.sale.aggregate({ _sum: { grandTotal: true, dueAmount: true } }),
      prisma.purchase.aggregate({ _sum: { totalAmount: true, dueAmount: true } }),
      rawCount("SuperAdminPackage"),
      rawCount("SuperAdminDomain"),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total, COALESCE(SUM("amount"), 0)::float AS amount FROM "SuperAdminPurchaseTransaction"`),
      rawCount("SuperAdminActivityLog"),
    ]);

    const totalSales = toNumber(saleAgg?._sum?.grandTotal);
    const totalPurchase = toNumber(purchaseAgg?._sum?.totalAmount);
    const subscriptionRevenue = Number(transactionAgg?.[0]?.amount || 0);

    const cards = [
      { title: "Companies", value: companyCount, subtitle: `${activeCompanyCount} active`, tone: "green" },
      { title: "Users", value: userCount, subtitle: "System users", tone: "blue" },
      { title: "Products", value: productCount, subtitle: "All companies", tone: "purple" },
      { title: "SaaS Revenue", value: subscriptionRevenue, type: "currency", subtitle: `${transactionAgg?.[0]?.total || 0} transactions`, tone: "orange" },
    ];

    const modules = [
      { id: "companies", module: "Companies", total: companyCount, active: activeCompanyCount, status: "Healthy", lastChecked: new Date() },
      { id: "packages", module: "Packages", total: packageCount, active: packageCount, status: "Healthy", lastChecked: new Date() },
      { id: "domains", module: "Domain", total: domainCount, active: domainCount, status: "Healthy", lastChecked: new Date() },
      { id: "transactions", module: "Purchase Transactions", total: Number(transactionAgg?.[0]?.total || 0), active: Number(transactionAgg?.[0]?.total || 0), status: "Healthy", lastChecked: new Date() },
      { id: "sales", module: "Sales", total: saleCount, active: saleCount, amount: totalSales, status: "Healthy", lastChecked: new Date() },
      { id: "purchases", module: "Purchases", total: purchaseCount, active: purchaseCount, amount: totalPurchase, status: "Healthy", lastChecked: new Date() },
      { id: "activity", module: "Activity Log", total: activityCount, active: activityCount, status: "Healthy", lastChecked: new Date() },
    ];

    res.status(200).json({
      success: true,
      message: "System overview fetched successfully",
      data: {
        cards,
        modules,
        summary: {
          companies: companyCount,
          activeCompanies: activeCompanyCount,
          users: userCount,
          products: productCount,
          totalSales,
          totalPurchase,
          subscriptionRevenue,
          saleDue: toNumber(saleAgg?._sum?.dueAmount),
          purchaseDue: toNumber(purchaseAgg?._sum?.dueAmount),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getActivityLog = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.max(Number(req.query.limit || 10), 1);
    const offset = (page - 1) * limit;
    const values = [];
    const clauses = [];
    const { search, status, module, startDate, endDate } = req.query;

    if (search) {
      values.push(`%${String(search).trim()}%`);
      clauses.push(`("module" ILIKE $${values.length} OR "action" ILIKE $${values.length} OR "title" ILIKE $${values.length} OR "description" ILIKE $${values.length} OR "actorName" ILIKE $${values.length})`);
    }

    if (status && status !== "all") {
      values.push(status);
      clauses.push(`LOWER("status") = LOWER($${values.length})`);
    }

    if (module && module !== "all") {
      values.push(module);
      clauses.push(`LOWER("module") = LOWER($${values.length})`);
    }

    if (startDate) {
      values.push(new Date(startDate));
      clauses.push(`"createdAt" >= $${values.length}`);
    }

    if (endDate) {
      const inclusiveEnd = new Date(endDate);
      inclusiveEnd.setHours(23, 59, 59, 999);
      values.push(inclusiveEnd);
      clauses.push(`"createdAt" <= $${values.length}`);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const countRows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "SuperAdminActivityLog" ${whereSql}`, ...values);
    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "SuperAdminActivityLog" ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      ...values,
      limit,
      offset
    );

    const summaryRows = await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS total,
        SUM(CASE WHEN LOWER("status") = 'success' THEN 1 ELSE 0 END)::int AS success,
        SUM(CASE WHEN LOWER("status") = 'failed' THEN 1 ELSE 0 END)::int AS failed,
        SUM(CASE WHEN LOWER("status") = 'warning' THEN 1 ELSE 0 END)::int AS warning
      FROM "SuperAdminActivityLog"
    `);

    res.status(200).json({
      success: true,
      message: "Activity log fetched successfully",
      data: {
        logs: rows.map(formatRow),
        items: rows.map(formatRow),
        summary: summaryRows?.[0] || {},
        pagination: { total, page, limit, totalPages },
      },
    });
  } catch (error) {
    next(error);
  }
};

const deleteActivityLog = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    await prisma.$executeRawUnsafe(`DELETE FROM "SuperAdminActivityLog" WHERE "id" = $1`, req.params.id);
    res.status(200).json({ success: true, message: "Activity log deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSuperAdminDashboard,
  getCompanies,
  getSubscriptions,
  getPackages: getResourceList("packages"),
  getPackageById: getResourceById("packages"),
  createPackage: createResource("packages"),
  updatePackage: updateResource("packages"),
  deletePackage: deleteResource("packages"),

  getDomains: getResourceList("domains"),
  getDomainById: getResourceById("domains"),
  createDomain: createResource("domains"),
  updateDomain: updateResource("domains"),
  deleteDomain: deleteResource("domains"),

  getTransactions: getResourceList("transactions"),
  getTransactionById: getResourceById("transactions"),
  createTransaction: createResource("transactions"),
  updateTransaction: updateResource("transactions"),
  deleteTransaction: deleteResource("transactions"),

  getSystemOverview,
  getActivityLog,
  deleteActivityLog,
};
