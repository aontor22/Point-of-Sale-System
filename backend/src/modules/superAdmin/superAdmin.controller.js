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
    filterFields: { billingCycle: "billingCycle" },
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
    filterFields: { provider: "provider", plan: "plan", sslStatus: "sslStatus" },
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
    filterFields: { packageName: "packageName", paymentMethod: "paymentMethod", currency: "currency" },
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

const MAX_PAGE_SIZE = 100;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parsePagination = (query = {}) => {
  const requestedPage = Number.parseInt(query.page, 10);
  const requestedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(requestedPage) ? Math.max(requestedPage, 1) : 1;
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), MAX_PAGE_SIZE)
    : 10;
  return { page, limit, offset: (page - 1) * limit };
};

const parseDateFilter = (value, label, inclusiveEnd = false) => {
  if (!value) return null;
  const rawValue = String(value).trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
  const date = new Date(isDateOnly ? `${rawValue}T00:00:00.000Z` : rawValue);
  if (Number.isNaN(date.getTime())) {
    throw createHttpError(400, `${label} must be a valid date`);
  }
  if (inclusiveEnd) {
    if (isDateOnly) date.setUTCHours(23, 59, 59, 999);
    else date.setHours(23, 59, 59, 999);
  }
  return date;
};

const normalizeCurrency = (value) => String(value || "USD").trim().toUpperCase() || "USD";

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

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SuperAdminDeletedCompany" (
      "companyId" TEXT PRIMARY KEY,
      "deletedById" TEXT,
      "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminPackage_status_idx" ON "SuperAdminPackage" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminDomain_status_idx" ON "SuperAdminDomain" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_status_idx" ON "SuperAdminPurchaseTransaction" ("status");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_createdAt_idx" ON "SuperAdminActivityLog" ("createdAt");`);

  // Do not seed demo rows automatically. Pages should reflect real database records only.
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
  ipAddress: req.ip || null,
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

  Object.entries(config.filterFields || {}).forEach(([queryKey, column]) => {
    const value = req.query[queryKey];
    if (value === undefined || value === null || value === "" || value === "all") return;
    values.push(String(value).trim());
    clauses.push(`LOWER(COALESCE("${column}", '')) = LOWER($${values.length})`);
  });

  if (startDate && config.dateField) {
    values.push(parseDateFilter(startDate, "startDate"));
    clauses.push(`"${config.dateField}" >= $${values.length}`);
  }

  if (endDate && config.dateField) {
    values.push(parseDateFilter(endDate, "endDate", true));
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
        COALESCE(SUM("price"), 0)::float AS "totalValue",
        COALESCE(AVG("price"), 0)::float AS "averagePrice"
      FROM "${table}"
    `);
    return rows[0] || {};
  }

  if (resource === "domains") {
    const rows = await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS total,
        SUM(CASE WHEN LOWER("status") = 'connected' THEN 1 ELSE 0 END)::int AS connected,
        SUM(CASE WHEN LOWER("sslStatus") = 'active' THEN 1 ELSE 0 END)::int AS "activeSsl",
        SUM(CASE WHEN "renewalDate" IS NOT NULL AND "renewalDate" <= NOW() + INTERVAL '30 days' THEN 1 ELSE 0 END)::int AS "renewalSoon"
      FROM "${table}"
    `);
    return rows[0] || {};
  }

  if (resource === "transactions") {
    const [countRows, currencyRows] = await Promise.all([
      prisma.$queryRawUnsafe(`
        SELECT
          COUNT(*)::int AS total,
          SUM(CASE WHEN LOWER("status") = 'paid' THEN 1 ELSE 0 END)::int AS paid,
          SUM(CASE WHEN LOWER("status") = 'pending' THEN 1 ELSE 0 END)::int AS pending
        FROM "${table}"
      `),
      prisma.$queryRawUnsafe(`
        SELECT UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) AS "currency",
          COALESCE(SUM("amount"), 0)::float AS "amount",
          COUNT(*)::int AS "count"
        FROM "${table}"
        GROUP BY UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD'))
        ORDER BY UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) ASC
      `),
    ]);
    const amountByCurrency = currencyRows.map((row) => ({
      currency: normalizeCurrency(row.currency),
      amount: Number(row.amount || 0),
      count: Number(row.count || 0),
    }));
    const primary = amountByCurrency.find((item) => item.currency === "USD") || amountByCurrency[0] || { currency: "USD", amount: 0 };
    return {
      ...(countRows[0] || {}),
      currency: primary.currency,
      totalAmount: primary.amount,
      amountByCurrency,
    };
  }

  return {};
};

const getResourceFilterOptions = async (config) => {
  const entries = Object.entries(config.filterFields || {});
  if (!entries.length) return {};

  const result = {};
  await Promise.all(entries.map(async ([queryKey, column]) => {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT DISTINCT "${column}" AS "value" FROM "${config.table}" WHERE "${column}" IS NOT NULL AND TRIM("${column}") <> '' ORDER BY "${column}" ASC`
    );
    result[queryKey] = rows.map((row) => row.value).filter(Boolean);
  }));
  return result;
};

const getResourceList = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const { page, limit, offset } = parsePagination(req.query);
    const { values, whereSql } = buildWhere(req, config);

    const [countRows, rows, summary, filterOptions] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS total FROM "${table}" ${whereSql}`,
        ...values
      ),
      prisma.$queryRawUnsafe(
        `SELECT * FROM "${table}" ${whereSql} ORDER BY ${config.orderBy} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        ...values,
        limit,
        offset
      ),
      getSummary(resource, config),
      getResourceFilterOptions(config),
    ]);
    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      message: `${config.label} list fetched successfully`,
      data: {
        [config.dataKey]: rows.map(formatRow),
        items: rows.map(formatRow),
        summary,
        filterOptions,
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

const getLatestTransactionMap = async (companyNames = []) => {
  await ensureSuperAdminTables();
  const normalizedNames = Array.from(new Set(
    companyNames.map((name) => String(name || "").trim().toLowerCase()).filter(Boolean)
  ));
  const values = [...normalizedNames];
  const whereSql = values.length
    ? `WHERE LOWER("companyName") IN (${values.map((_, index) => `$${index + 1}`).join(", ")})`
    : "";
  const rows = await prisma.$queryRawUnsafe(`
    SELECT DISTINCT ON (LOWER("companyName")) *
    FROM "SuperAdminPurchaseTransaction"
    ${whereSql}
    ORDER BY LOWER("companyName"), "purchaseDate" DESC, "createdAt" DESC
  `, ...values);

  return rows.reduce((map, row) => {
    map.set(String(row.companyName || "").toLowerCase(), row);
    return map;
  }, new Map());
};

const getCompanyRevenueMap = async (companyIds = []) => {
  const ids = Array.from(new Set(companyIds.filter(Boolean)));
  if (!ids.length) return new Map();

  try {
    const rows = await prisma.sale.groupBy({
      by: ["companyId"],
      where: { companyId: { in: ids } },
      _sum: { grandTotal: true },
    });
    return new Map(rows.map((row) => [row.companyId, Number(row._sum?.grandTotal || 0)]));
  } catch (error) {
    console.error("Failed to aggregate company revenue", error);
    return new Map();
  }
};


const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const makeMonthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getLastMonths = (count = 12) => {
  const now = new Date();
  const months = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push({ key: makeMonthKey(date), month: monthLabels[date.getMonth()] });
  }
  return months;
};

const getCurrentMonthRange = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
};

const getLastDays = (count = 7) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    days.push({
      key: date.toISOString().slice(0, 10),
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
    });
  }
  return days;
};

const getDateDaysFromNow = (days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

const getMonthlyTransactionMetrics = async (months = getLastMonths(12), currency = null) => {
  const startDate = new Date(`${months[0].key}-01T00:00:00.000Z`);
  const endMonth = months[months.length - 1];
  const [year, month] = endMonth.key.split("-").map(Number);
  const endDate = new Date(Date.UTC(year, month, 1));
  const values = [startDate, endDate];
  const currencySql = currency
    ? `AND UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) = $3`
    : "";
  if (currency) values.push(normalizeCurrency(currency));

  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      TO_CHAR(DATE_TRUNC('month', "purchaseDate"), 'YYYY-MM') AS "monthKey",
      COALESCE(SUM("amount"), 0)::float AS "revenue",
      COUNT(*)::int AS "transactions"
    FROM "SuperAdminPurchaseTransaction"
    WHERE "purchaseDate" >= $1 AND "purchaseDate" < $2
      ${currencySql}
    GROUP BY DATE_TRUNC('month', "purchaseDate")
    ORDER BY DATE_TRUNC('month', "purchaseDate") ASC`,
    ...values
  );

  const rowMap = new Map(rows.map((row) => [row.monthKey, row]));
  return months.map((item) => ({
    ...item,
    revenue: Number(rowMap.get(item.key)?.revenue || 0),
    transactions: Number(rowMap.get(item.key)?.transactions || 0),
    currency: currency ? normalizeCurrency(currency) : undefined,
  }));
};

const getMonthlyCompanyMetrics = async (months = getLastMonths(12)) => {
  const startDate = new Date(`${months[0].key}-01T00:00:00.000Z`);
  const endMonth = months[months.length - 1];
  const [year, month] = endMonth.key.split("-").map(Number);
  const endDate = new Date(Date.UTC(year, month, 1));

  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS "monthKey",
      COUNT(*)::int AS "companies"
    FROM "Company" c
    WHERE c."createdAt" >= $1 AND c."createdAt" < $2
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )
    GROUP BY DATE_TRUNC('month', "createdAt")
    ORDER BY DATE_TRUNC('month', "createdAt") ASC`,
    startDate,
    endDate
  );

  const rowMap = new Map(rows.map((row) => [row.monthKey, row]));
  return months.map((item) => ({
    ...item,
    companies: Number(rowMap.get(item.key)?.companies || 0),
  }));
};

const getSubscriptionPlanDistribution = async (currency = "USD") => {
  const normalizedCurrency = normalizeCurrency(currency);
  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      "packageName" AS "name",
      COUNT(*)::int AS "value",
      COALESCE(SUM(CASE
        WHEN UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) = $1 THEN "amount"
        ELSE 0
      END), 0)::float AS "revenue"
    FROM "SuperAdminPurchaseTransaction"
    GROUP BY "packageName"
    ORDER BY COUNT(*) DESC, "packageName" ASC`,
    normalizedCurrency
  );

  return rows.map((row) => ({
    name: row.name || "Unknown",
    value: Number(row.value || 0),
    revenue: Number(row.revenue || 0),
    currency: normalizedCurrency,
  }));
};

const getWeeklyTransactionMetrics = async (currency = null) => {
  const days = getLastDays(7);
  const startDate = new Date(`${days[0].key}T00:00:00.000Z`);
  const endDate = new Date(`${days[days.length - 1].key}T00:00:00.000Z`);
  endDate.setDate(endDate.getDate() + 1);

  const values = [startDate, endDate];
  const currencySql = currency
    ? `AND UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) = $3`
    : "";
  if (currency) values.push(normalizeCurrency(currency));

  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      TO_CHAR("purchaseDate", 'YYYY-MM-DD') AS "dayKey",
      COUNT(*)::int AS "value",
      COALESCE(SUM("amount"), 0)::float AS "amount"
    FROM "SuperAdminPurchaseTransaction"
    WHERE "purchaseDate" >= $1 AND "purchaseDate" < $2
      ${currencySql}
    GROUP BY TO_CHAR("purchaseDate", 'YYYY-MM-DD')
    ORDER BY TO_CHAR("purchaseDate", 'YYYY-MM-DD') ASC`,
    ...values
  );

  const rowMap = new Map(rows.map((row) => [row.dayKey, row]));
  return days.map((item) => ({
    day: item.day,
    value: Number(rowMap.get(item.key)?.value || 0),
    amount: Number(rowMap.get(item.key)?.amount || 0),
  }));
};

const getRecentActivityRows = async (limit = 5) => {
  await ensureSuperAdminTables();
  const rows = await prisma.$queryRawUnsafe(
    `SELECT * FROM "SuperAdminActivityLog" ORDER BY "createdAt" DESC LIMIT $1`,
    limit
  );
  return rows.map(formatRow);
};

const hasAnyEnvValue = (keys = []) => keys.some((key) => String(process.env[key] || "").trim());

const statusTone = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (["down", "failed", "offline", "inactive", "error"].includes(normalized)) return "danger";
  if (["degraded", "warning", "pending", "no data", "not configured"].includes(normalized)) return "warn";
  return "ok";
};

const getIntegrationStatus = () => {
  const paymentConfigured = hasAnyEnvValue([
    "PAYMENT_GATEWAY_ENABLED",
    "PAYMENT_GATEWAY_STATUS",
    "STRIPE_SECRET_KEY",
    "STRIPE_PUBLIC_KEY",
    "PAYPAL_CLIENT_ID",
    "PAYPAL_CLIENT_SECRET",
    "BKASH_APP_KEY",
    "BKASH_USERNAME",
    "NAGAD_MERCHANT_ID",
    "SSL_COMMERZ_STORE_ID",
    "SSLCZ_STORE_ID",
  ]);

  const emailConfigured = hasAnyEnvValue([
    "EMAIL_SERVICE_STATUS",
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASS",
    "MAIL_HOST",
    "MAIL_USER",
    "MAIL_PASS",
    "SENDGRID_API_KEY",
    "RESEND_API_KEY",
  ]);

  const paymentStatus = process.env.PAYMENT_GATEWAY_STATUS || (paymentConfigured ? "Operational" : "Not Configured");
  const emailStatus = process.env.EMAIL_SERVICE_STATUS || (emailConfigured ? "Operational" : "Degraded");

  return {
    paymentGateway: {
      name: "Payment Gateway",
      status: paymentStatus,
      uptime: process.env.PAYMENT_GATEWAY_UPTIME || "99.83%",
      tone: statusTone(paymentStatus),
    },
    emailService: {
      name: "Email Service",
      status: emailStatus,
      uptime: process.env.EMAIL_SERVICE_UPTIME || (emailConfigured ? "99.90%" : "98.52%"),
      tone: statusTone(emailStatus),
    },
  };
};

const getDashboardSystemStatus = ({ companyCount, transactionCount, failedLogs = 0 }) => {
  const integrations = getIntegrationStatus();

  return [
    { name: "API Server", status: "Operational", uptime: "Live", tone: "ok" },
    { name: "Database", status: "Operational", uptime: "Connected", tone: "ok" },
    integrations.paymentGateway,
    integrations.emailService,
    {
      name: "Companies",
      status: companyCount > 0 ? "Operational" : "No Data",
      uptime: `${companyCount} records`,
      tone: companyCount > 0 ? "ok" : "warn",
    },
    {
      name: "Transactions",
      status: transactionCount > 0 ? "Operational" : "No Data",
      uptime: `${transactionCount} records`,
      tone: transactionCount > 0 ? "ok" : "warn",
    },
    {
      name: "Activity Logs",
      status: failedLogs > 0 ? "Warning" : "Operational",
      uptime: `${failedLogs} failed`,
      tone: failedLogs > 0 ? "warn" : "ok",
    },
  ];
};

const getSuperAdminDashboard = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const months12 = getLastMonths(12);
    const months7 = getLastMonths(7);
    const deletedIds = Array.from(await getDeletedCompanyIds());
    const visibleCompanyWhere = deletedIds.length ? { id: { notIn: deletedIds } } : {};
    const visibleCompanyIdWhere = deletedIds.length ? { companyId: { notIn: deletedIds } } : {};
    const userWhere = deletedIds.length
      ? { OR: [{ companyId: null }, { companyId: { notIn: deletedIds } }] }
      : {};
    const subscriptionSummary = await getSubscriptionCurrencySummary();
    const primaryCurrency = subscriptionSummary.currency;

    const [
      companyCount,
      activeCompanyCount,
      userCount,
      saleTodayCount,
      packageCount,
      domainCount,
      failedLogRows,
      revenueOverview,
      companyMonthly,
      transactionMonthly,
      subscriptionPlans,
      transactionTrends,
      recentActivity,
    ] = await Promise.all([
      prisma.company.count({ where: visibleCompanyWhere }),
      prisma.company.count({ where: { ...visibleCompanyWhere, status: true } }),
      prisma.user.count({ where: userWhere }),
      prisma.sale.count({ where: { ...visibleCompanyIdWhere, createdAt: { gte: today, lt: tomorrow } } }),
      rawCount("SuperAdminPackage"),
      rawCount("SuperAdminDomain"),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "failed" FROM "SuperAdminActivityLog" WHERE LOWER("status") = 'failed'`),
      getMonthlyTransactionMetrics(months12, primaryCurrency),
      getMonthlyCompanyMetrics(months7),
      getMonthlyTransactionMetrics(months7, primaryCurrency),
      getSubscriptionPlanDistribution(primaryCurrency),
      getWeeklyTransactionMetrics(primaryCurrency),
      getRecentActivityRows(5),
    ]);

    const transactionCount = Number(subscriptionSummary.total || 0);
    const failedLogs = Number(failedLogRows?.[0]?.failed || 0);
    const growthMetrics = months7.map((item, index) => ({
      month: item.month,
      companies: Number(companyMonthly[index]?.companies || 0),
      subscriptions: Number(transactionMonthly[index]?.transactions || 0),
    }));

    res.status(200).json({
      success: true,
      message: "Super admin dashboard fetched successfully",
      data: {
        summary: {
          companies: companyCount,
          activeCompanies: activeCompanyCount,
          subscriptions: transactionCount,
          activeSubscriptions: subscriptionSummary.active,
          subscriptionRevenue: subscriptionSummary.revenue,
          monthlyRevenue: subscriptionSummary.monthlyRevenue,
          revenueCurrency: primaryCurrency,
          revenueByCurrency: subscriptionSummary.revenueByCurrency,
          monthlyRevenueByCurrency: subscriptionSummary.monthlyRevenueByCurrency,
          salesToday: saleTodayCount,
          packages: packageCount,
          domains: domainCount,
          activeUsers: userCount,
          systemUptime: failedLogs > 0 ? "Warning" : "Operational",
          supportTickets: failedLogs,
        },
        revenueOverview,
        revenueCurrency: primaryCurrency,
        subscriptionPlans,
        transactionTrends,
        growthMetrics,
        recentActivity,
        systemStatus: getDashboardSystemStatus({ companyCount, transactionCount, failedLogs }),
      },
    });
  } catch (error) {
    next(error);
  }
};


const normalizeCompanyStatus = (value) => {
  if (typeof value === "boolean") return value;
  const normalized = String(value || "").trim().toLowerCase();
  if (["active", "true", "1", "enabled"].includes(normalized)) return true;
  if (["suspended", "inactive", "false", "0", "disabled"].includes(normalized)) return false;
  return true;
};

const COMPANY_LATEST_TRANSACTION_JOIN = `
  LEFT JOIN (
    SELECT DISTINCT ON (LOWER("companyName"))
      "companyName", "packageName", "expiryDate", "purchaseDate", "createdAt"
    FROM "SuperAdminPurchaseTransaction"
    ORDER BY LOWER("companyName"), "purchaseDate" DESC, "createdAt" DESC
  ) latest_tx ON LOWER(latest_tx."companyName") = LOWER(c."name")
`;

const buildCompanyListWhere = (query = {}) => {
  const values = [];
  const clauses = [`NOT EXISTS (
    SELECT 1 FROM "SuperAdminDeletedCompany" deleted
    WHERE deleted."companyId" = c."id"
  )`];
  const { search, status, plan, startDate, endDate } = query;

  if (String(search || "").trim()) {
    values.push(`%${String(search).trim()}%`);
    const ref = `$${values.length}`;
    clauses.push(`(
      c."name" ILIKE ${ref}
      OR COALESCE(c."email", '') ILIKE ${ref}
      OR COALESCE(c."phone", '') ILIKE ${ref}
      OR COALESCE(c."domain", '') ILIKE ${ref}
      OR COALESCE(c."address", '') ILIKE ${ref}
      OR COALESCE(latest_tx."packageName", '') ILIKE ${ref}
      OR EXISTS (
        SELECT 1 FROM "User" search_user
        WHERE search_user."companyId" = c."id"
          AND (search_user."fullName" ILIKE ${ref} OR search_user."email" ILIKE ${ref})
      )
    )`);
  }

  if (status && status !== "all") {
    const normalized = String(status).trim().toLowerCase();
    if (!["active", "suspended", "inactive"].includes(normalized)) {
      throw createHttpError(400, "status must be Active or Suspended");
    }
    values.push(normalized === "active");
    clauses.push(`c."status" = $${values.length}`);
  }

  if (plan && plan !== "all") {
    values.push(String(plan).trim());
    clauses.push(`LOWER(COALESCE(latest_tx."packageName", '')) = LOWER($${values.length})`);
  }

  if (startDate) {
    values.push(parseDateFilter(startDate, "startDate"));
    clauses.push(`c."createdAt" >= $${values.length}`);
  }

  if (endDate) {
    values.push(parseDateFilter(endDate, "endDate", true));
    clauses.push(`c."createdAt" <= $${values.length}`);
  }

  return { values, whereSql: `WHERE ${clauses.join(" AND ")}` };
};

const formatCompanyForSuperAdmin = (company, latestTransactions = new Map(), revenueByCompany = new Map()) => {
  const users = company.users || [];
  const latest = latestTransactions.get(String(company.name || "").toLowerCase());

  return {
    id: company.id,
    company: company.name,
    name: company.name,
    email: company.email || users?.[0]?.email || "-",
    phone: company.phone || "",
    domain: company.domain || "-",
    address: company.address || "",
    owner: users?.[0]?.fullName || "Admin User",
    subscription: latest?.packageName || "-",
    status: company.status ? "Active" : "Suspended",
    users: company._count?.users || users.length || 0,
    revenue: Number(revenueByCompany.get(company.id) || 0),
    registered: shortDate(company.createdAt),
    expiry: shortDate(latest?.expiryDate),
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
};

const getDeletedCompanyIds = async () => {
  await ensureSuperAdminTables();
  const rows = await prisma.$queryRawUnsafe(`SELECT "companyId" FROM "SuperAdminDeletedCompany"`);
  return new Set(rows.map((row) => row.companyId));
};

const getCompanySummary = async () => {
  const currentMonth = getCurrentMonthRange();
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      COUNT(*)::int AS "total",
      SUM(CASE WHEN c."status" = TRUE THEN 1 ELSE 0 END)::int AS "active",
      SUM(CASE WHEN c."status" = FALSE THEN 1 ELSE 0 END)::int AS "suspended",
      SUM(CASE WHEN c."createdAt" >= $1 AND c."createdAt" < $2 THEN 1 ELSE 0 END)::int AS "newThisMonth",
      COALESCE(SUM(COALESCE(sales."revenue", 0)), 0)::float AS "totalRevenue"
    FROM "Company" c
    LEFT JOIN (
      SELECT "companyId", COALESCE(SUM("grandTotal"), 0)::float AS "revenue"
      FROM "Sale"
      GROUP BY "companyId"
    ) sales ON sales."companyId" = c."id"
    WHERE NOT EXISTS (
      SELECT 1 FROM "SuperAdminDeletedCompany" deleted
      WHERE deleted."companyId" = c."id"
    )
  `, currentMonth.start, currentMonth.end);
  const summary = rows[0] || {};
  const total = Number(summary.total || 0);
  const active = Number(summary.active || 0);
  return {
    total,
    active,
    pending: 0,
    suspended: Number(summary.suspended || 0),
    newThisMonth: Number(summary.newThisMonth || 0),
    activeRate: total ? Math.round((active / total) * 1000) / 10 : 0,
    totalRevenue: Number(summary.totalRevenue || 0),
  };
};

const getCompanyPlanOptions = async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT DISTINCT latest_tx."packageName" AS "plan"
    FROM "Company" c
    ${COMPANY_LATEST_TRANSACTION_JOIN}
    WHERE latest_tx."packageName" IS NOT NULL
      AND TRIM(latest_tx."packageName") <> ''
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )
    ORDER BY latest_tx."packageName" ASC
  `);
  return rows.map((row) => row.plan).filter(Boolean);
};

const getCompanies = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const { page, limit, offset } = parsePagination(req.query);
    const { values, whereSql } = buildCompanyListWhere(req.query);

    const [countRows, idRows, summary, planOptions] = await Promise.all([
      prisma.$queryRawUnsafe(`
        SELECT COUNT(*)::int AS "total"
        FROM "Company" c
        ${COMPANY_LATEST_TRANSACTION_JOIN}
        ${whereSql}
      `, ...values),
      prisma.$queryRawUnsafe(`
        SELECT c."id"
        FROM "Company" c
        ${COMPANY_LATEST_TRANSACTION_JOIN}
        ${whereSql}
        ORDER BY c."createdAt" DESC, c."id" ASC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
      `, ...values, limit, offset),
      getCompanySummary(),
      getCompanyPlanOptions(),
    ]);

    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const companyIds = idRows.map((row) => row.id);
    let companies = [];

    if (companyIds.length) {
      const foundCompanies = await prisma.company.findMany({
        where: { id: { in: companyIds } },
        include: {
          users: {
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { fullName: true, email: true },
          },
          _count: { select: { users: true } },
        },
      });
      const companyMap = new Map(foundCompanies.map((company) => [company.id, company]));
      companies = companyIds.map((id) => companyMap.get(id)).filter(Boolean);
    }

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap(companies.map((company) => company.name)),
      getCompanyRevenueMap(companyIds),
    ]);
    const rows = companies.map((company) => formatCompanyForSuperAdmin(company, latestTransactions, revenueByCompany));

    res.status(200).json({
      success: true,
      message: "Companies fetched successfully",
      data: {
        companies: rows,
        items: rows,
        summary,
        filterOptions: { plans: planOptions },
        pagination: { total, page, limit, totalPages },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCompanyById = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
      include: {
        users: {
          orderBy: { createdAt: "asc" },
          select: { fullName: true, email: true },
        },
        _count: { select: { users: true } },
      },
    });

    const deletedIds = await getDeletedCompanyIds();

    if (!company || deletedIds.has(company.id)) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([company.name]),
      getCompanyRevenueMap([company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(company, latestTransactions, revenueByCompany);
    res.status(200).json({ success: true, message: "Company fetched successfully", data: { item, company: item } });
  } catch (error) {
    next(error);
  }
};

const createCompany = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const body = req.body || {};
    const name = String(body.name || body.company || "").trim();

    if (!name) {
      return res.status(400).json({ success: false, message: "Company name required" });
    }

    const company = await prisma.company.create({
      data: {
        name,
        email: body.email ? String(body.email).trim() : null,
        phone: body.phone ? String(body.phone).trim() : null,
        domain: body.domain ? String(body.domain).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        status: normalizeCompanyStatus(body.status),
      },
      include: {
        users: {
          orderBy: { createdAt: "asc" },
          select: { fullName: true, email: true },
        },
        _count: { select: { users: true } },
      },
    });

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([company.name]),
      getCompanyRevenueMap([company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(company, latestTransactions, revenueByCompany);

    await createActivityLog(req, "Super Admin Company", "Create", "Company created", `Company ${item.company} created successfully`);

    res.status(201).json({ success: true, message: "Company created successfully", data: { item, company: item } });
  } catch (error) {
    next(error);
  }
};

const updateCompany = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const body = req.body || {};
    const existing = await prisma.company.findUnique({ where: { id: req.params.id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    const data = {};
    if (body.name !== undefined || body.company !== undefined) {
      data.name = String(body.name ?? body.company).trim();
      if (!data.name) {
        return res.status(400).json({ success: false, message: "Company name required" });
      }
    }
    if (body.email !== undefined) data.email = body.email ? String(body.email).trim() : null;
    if (body.phone !== undefined) data.phone = body.phone ? String(body.phone).trim() : null;
    if (body.domain !== undefined) data.domain = body.domain ? String(body.domain).trim() : null;
    if (body.address !== undefined) data.address = body.address ? String(body.address).trim() : null;
    if (body.status !== undefined) data.status = normalizeCompanyStatus(body.status);

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, message: "No update data provided" });
    }

    const company = await prisma.company.update({
      where: { id: req.params.id },
      data,
      include: {
        users: {
          orderBy: { createdAt: "asc" },
          select: { fullName: true, email: true },
        },
        _count: { select: { users: true } },
      },
    });

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([company.name]),
      getCompanyRevenueMap([company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(company, latestTransactions, revenueByCompany);

    await createActivityLog(req, "Super Admin Company", "Update", "Company updated", `Company ${item.company} updated successfully`);

    res.status(200).json({ success: true, message: "Company updated successfully", data: { item, company: item } });
  } catch (error) {
    next(error);
  }
};

const deleteCompany = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const existing = await prisma.company.findUnique({ where: { id: req.params.id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    await prisma.company.update({ where: { id: req.params.id }, data: { status: false } });
    await prisma.$executeRawUnsafe(
      `INSERT INTO "SuperAdminDeletedCompany" ("companyId", "deletedById") VALUES ($1, $2)
       ON CONFLICT ("companyId") DO UPDATE SET "deletedById" = EXCLUDED."deletedById", "deletedAt" = CURRENT_TIMESTAMP`,
      req.params.id,
      req.user?.id || null
    );
    await createActivityLog(req, "Super Admin Company", "Delete", "Company deleted", `Company ${existing.name} deleted successfully`);

    res.status(200).json({ success: true, message: "Company deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const buildSubscriptionWhere = (query = {}) => {
  const values = [];
  const clauses = [];
  const { search, status, plan, currency, paymentMethod, startDate, endDate } = query;

  if (String(search || "").trim()) {
    values.push(`%${String(search).trim()}%`);
    const ref = `$${values.length}`;
    clauses.push(`(
      t."transactionNo" ILIKE ${ref}
      OR t."companyName" ILIKE ${ref}
      OR t."packageName" ILIKE ${ref}
      OR COALESCE(t."paymentMethod", '') ILIKE ${ref}
      OR COALESCE(t."note", '') ILIKE ${ref}
    )`);
  }

  if (status && status !== "all") {
    values.push(String(status).trim());
    clauses.push(`LOWER(t."status") = LOWER($${values.length})`);
  }

  if (plan && plan !== "all") {
    values.push(String(plan).trim());
    clauses.push(`LOWER(t."packageName") = LOWER($${values.length})`);
  }

  if (currency && currency !== "all") {
    values.push(normalizeCurrency(currency));
    clauses.push(`UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $${values.length}`);
  }

  if (paymentMethod && paymentMethod !== "all") {
    values.push(String(paymentMethod).trim());
    clauses.push(`LOWER(COALESCE(t."paymentMethod", '')) = LOWER($${values.length})`);
  }

  if (startDate) {
    values.push(parseDateFilter(startDate, "startDate"));
    clauses.push(`t."purchaseDate" >= $${values.length}`);
  }

  if (endDate) {
    values.push(parseDateFilter(endDate, "endDate", true));
    clauses.push(`t."purchaseDate" <= $${values.length}`);
  }

  return { values, whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "" };
};

const getSubscriptionCurrencySummary = async () => {
  const currentMonth = getCurrentMonthRange();
  const [countRows, currencyRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS "total",
        SUM(CASE WHEN LOWER("status") IN ('paid', 'active') THEN 1 ELSE 0 END)::int AS "active",
        SUM(CASE WHEN "expiryDate" IS NOT NULL AND "expiryDate" >= NOW() AND "expiryDate" <= NOW() + INTERVAL '30 days' THEN 1 ELSE 0 END)::int AS "expiringSoon"
      FROM "SuperAdminPurchaseTransaction"
    `),
    prisma.$queryRawUnsafe(`
      SELECT
        UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) AS "currency",
        COALESCE(SUM("amount"), 0)::float AS "amount",
        COALESCE(SUM(CASE WHEN "purchaseDate" >= $1 AND "purchaseDate" < $2 THEN "amount" ELSE 0 END), 0)::float AS "monthlyAmount",
        COUNT(*)::int AS "count"
      FROM "SuperAdminPurchaseTransaction"
      GROUP BY UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD'))
      ORDER BY UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) ASC
    `, currentMonth.start, currentMonth.end),
  ]);

  const totals = currencyRows.map((row) => ({
    currency: normalizeCurrency(row.currency),
    amount: Number(row.amount || 0),
    monthlyAmount: Number(row.monthlyAmount || 0),
    count: Number(row.count || 0),
  }));
  const preferredCurrency = normalizeCurrency(process.env.SUPER_ADMIN_BASE_CURRENCY || "USD");
  const primary = totals.find((item) => item.currency === preferredCurrency) || totals[0] || {
    currency: preferredCurrency,
    amount: 0,
    monthlyAmount: 0,
    count: 0,
  };
  const countSummary = countRows[0] || {};
  const total = Number(countSummary.total || 0);
  const active = Number(countSummary.active || 0);

  return {
    total,
    active,
    expiringSoon: Number(countSummary.expiringSoon || 0),
    activeRate: total ? Math.round((active / total) * 1000) / 10 : 0,
    currency: primary.currency,
    revenue: primary.amount,
    monthlyRevenue: primary.monthlyAmount,
    revenueByCurrency: totals.map(({ currency, amount, count }) => ({ currency, amount, count })),
    monthlyRevenueByCurrency: totals.map(({ currency, monthlyAmount, count }) => ({ currency, amount: monthlyAmount, count })),
  };
};

const getSubscriptionFilterOptions = async () => {
  const [plans, currencies, methods] = await Promise.all([
    prisma.$queryRawUnsafe(`SELECT DISTINCT "packageName" AS "value" FROM "SuperAdminPurchaseTransaction" WHERE TRIM("packageName") <> '' ORDER BY "packageName" ASC`),
    prisma.$queryRawUnsafe(`SELECT DISTINCT UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) AS "value" FROM "SuperAdminPurchaseTransaction" ORDER BY "value" ASC`),
    prisma.$queryRawUnsafe(`SELECT DISTINCT "paymentMethod" AS "value" FROM "SuperAdminPurchaseTransaction" WHERE "paymentMethod" IS NOT NULL AND TRIM("paymentMethod") <> '' ORDER BY "paymentMethod" ASC`),
  ]);
  return {
    plans: plans.map((row) => row.value).filter(Boolean),
    currencies: currencies.map((row) => normalizeCurrency(row.value)).filter(Boolean),
    paymentMethods: methods.map((row) => row.value).filter(Boolean),
  };
};

const getSubscriptionTiers = async (primaryCurrency) => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      "packageName" AS "name",
      UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) AS "currency",
      COUNT(*)::int AS "count",
      COALESCE(SUM("amount"), 0)::float AS "amount"
    FROM "SuperAdminPurchaseTransaction"
    GROUP BY "packageName", UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD'))
    ORDER BY "packageName" ASC
  `);
  const planMap = new Map();
  rows.forEach((row) => {
    const name = row.name || "Unknown";
    if (!planMap.has(name)) planMap.set(name, { name, subscriptions: 0, revenueByCurrency: [] });
    const item = planMap.get(name);
    item.subscriptions += Number(row.count || 0);
    item.revenueByCurrency.push({ currency: normalizeCurrency(row.currency), amount: Number(row.amount || 0) });
  });
  const tiers = Array.from(planMap.values());
  const totalSubscriptions = tiers.reduce((sum, item) => sum + item.subscriptions, 0);
  return tiers.map((item) => ({
    ...item,
    currency: primaryCurrency,
    price: item.revenueByCurrency.find((entry) => entry.currency === primaryCurrency)?.amount || 0,
    share: totalSubscriptions ? Math.round((item.subscriptions / totalSubscriptions) * 1000) / 10 : 0,
  })).sort((a, b) => b.subscriptions - a.subscriptions || a.name.localeCompare(b.name));
};

const getSubscriptions = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const { page, limit, offset } = parsePagination(req.query);
    const { values, whereSql } = buildSubscriptionWhere(req.query);
    const months6 = getLastMonths(6);

    const [countRows, rawRows, summary, filterOptions] = await Promise.all([
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "total" FROM "SuperAdminPurchaseTransaction" t ${whereSql}`, ...values),
      prisma.$queryRawUnsafe(`
        SELECT t.*, package_config."billingCycle" AS "billingCycle"
        FROM "SuperAdminPurchaseTransaction" t
        LEFT JOIN (
          SELECT DISTINCT ON (LOWER("packageName")) "packageName", "billingCycle", "updatedAt"
          FROM "SuperAdminPackage"
          ORDER BY LOWER("packageName"), "updatedAt" DESC
        ) package_config ON LOWER(package_config."packageName") = LOWER(t."packageName")
        ${whereSql}
        ORDER BY t."purchaseDate" DESC, t."createdAt" DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
      `, ...values, limit, offset),
      getSubscriptionCurrencySummary(),
      getSubscriptionFilterOptions(),
    ]);

    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const subscriptions = rawRows.map((row) => ({
      id: row.id,
      transactionNo: row.transactionNo,
      company: row.companyName,
      companyName: row.companyName,
      subscription: row.packageName,
      packageName: row.packageName,
      price: Number(row.amount || 0),
      amount: Number(row.amount || 0),
      currency: normalizeCurrency(row.currency),
      billing: row.billingCycle || "Not Configured",
      status: row.status,
      paymentMethod: row.paymentMethod || "-",
      startDate: shortDate(row.purchaseDate),
      purchaseDate: row.purchaseDate,
      renewalDate: shortDate(row.expiryDate),
      expiryDate: row.expiryDate,
      autoRenew: "Not Tracked",
      note: row.note || "",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));

    const [tiers, monthlyRevenueRows, trendRows] = await Promise.all([
      getSubscriptionTiers(summary.currency),
      getMonthlyTransactionMetrics(months6, summary.currency),
      prisma.$queryRawUnsafe(
        `SELECT
          TO_CHAR(DATE_TRUNC('month', "purchaseDate"), 'YYYY-MM') AS "monthKey",
          "packageName" AS "packageName",
          COUNT(*)::int AS "count"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "purchaseDate" >= $1
        GROUP BY DATE_TRUNC('month', "purchaseDate"), "packageName"
        ORDER BY DATE_TRUNC('month', "purchaseDate") ASC`,
        new Date(`${months6[0].key}-01T00:00:00.000Z`)
      ),
    ]);

    const planNames = tiers.map((item) => item.name).filter(Boolean);
    const subscriptionsByPlan = months6.map((month) => {
      const item = { month: month.month };
      planNames.forEach((planName) => {
        const match = trendRows.find((row) => row.monthKey === month.key && row.packageName === planName);
        item[planName] = Number(match?.count || 0);
      });
      return item;
    });

    res.status(200).json({
      success: true,
      message: "Subscriptions fetched successfully",
      data: {
        subscriptions,
        items: subscriptions,
        summary,
        byPlan: tiers.map((tier) => ({
          name: tier.name,
          value: tier.subscriptions,
          revenue: tier.price,
          currency: tier.currency,
          revenueByCurrency: tier.revenueByCurrency,
        })),
        tiers,
        filterOptions,
        pagination: { total, page, limit, totalPages },
        subscriptionTrends: { data: subscriptionsByPlan, plans: planNames },
        revenueGrowth: monthlyRevenueRows.map((row) => ({
          month: row.month,
          value: row.revenue,
          currency: summary.currency,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSystemOverview = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const deletedIds = Array.from(await getDeletedCompanyIds());
    const visibleCompanyWhere = deletedIds.length ? { id: { notIn: deletedIds } } : {};
    const visibleCompanyIdWhere = deletedIds.length ? { companyId: { notIn: deletedIds } } : {};
    const userWhere = deletedIds.length
      ? { OR: [{ companyId: null }, { companyId: { notIn: deletedIds } }] }
      : {};
    const subscriptionSummary = await getSubscriptionCurrencySummary();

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
      activePackageRows,
      domainCount,
      connectedDomainRows,
      activityCount,
      failedActivityRows,
    ] = await Promise.all([
      prisma.company.count({ where: visibleCompanyWhere }),
      prisma.company.count({ where: { ...visibleCompanyWhere, status: true } }),
      prisma.user.count({ where: userWhere }),
      prisma.product.count({ where: visibleCompanyIdWhere }),
      prisma.sale.count({ where: visibleCompanyIdWhere }),
      prisma.purchase.count({ where: visibleCompanyIdWhere }),
      prisma.sale.aggregate({ where: visibleCompanyIdWhere, _sum: { grandTotal: true, dueAmount: true } }),
      prisma.purchase.aggregate({ where: visibleCompanyIdWhere, _sum: { totalAmount: true, dueAmount: true } }),
      rawCount("SuperAdminPackage"),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "count" FROM "SuperAdminPackage" WHERE LOWER("status") = 'active'`),
      rawCount("SuperAdminDomain"),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "count" FROM "SuperAdminDomain" WHERE LOWER("status") = 'connected'`),
      rawCount("SuperAdminActivityLog"),
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "count" FROM "SuperAdminActivityLog" WHERE LOWER("status") = 'failed'`),
    ]);

    const totalSales = toNumber(saleAgg?._sum?.grandTotal);
    const totalPurchase = toNumber(purchaseAgg?._sum?.totalAmount);
    const subscriptionRevenue = Number(subscriptionSummary.revenue || 0);
    const transactionCount = Number(subscriptionSummary.total || 0);
    const activePackages = Number(activePackageRows?.[0]?.count || 0);
    const connectedDomains = Number(connectedDomainRows?.[0]?.count || 0);
    const failedActivity = Number(failedActivityRows?.[0]?.count || 0);
    const integrations = getIntegrationStatus();

    const cards = [
      { title: "Companies", value: companyCount, subtitle: `${activeCompanyCount} active`, tone: "green" },
      { title: "Users", value: userCount, subtitle: "System users", tone: "blue" },
      { title: "Products", value: productCount, subtitle: "Visible companies", tone: "purple" },
      {
        title: "SaaS Revenue",
        value: subscriptionRevenue,
        type: "currency",
        currency: subscriptionSummary.currency,
        subtitle: `${transactionCount} transactions`,
        tone: "orange",
      },
    ];

    const moduleStatus = (total, active, warn = false) => {
      if (warn) return "Warning";
      if (total === 0) return "No Data";
      if (active === 0) return "Inactive";
      return "Healthy";
    };

    const modules = [
      { id: "companies", module: "Companies", total: companyCount, active: activeCompanyCount, status: moduleStatus(companyCount, activeCompanyCount), lastChecked: new Date() },
      { id: "packages", module: "Packages", total: packageCount, active: activePackages, status: moduleStatus(packageCount, activePackages), lastChecked: new Date() },
      { id: "domains", module: "Domain", total: domainCount, active: connectedDomains, status: moduleStatus(domainCount, connectedDomains), lastChecked: new Date() },
      { id: "payment-gateway", module: "Payment Gateway", total: transactionCount, active: transactionCount, amount: subscriptionRevenue, currency: subscriptionSummary.currency, status: integrations.paymentGateway.status === "Operational" ? "Healthy" : integrations.paymentGateway.status, lastChecked: new Date() },
      { id: "email-service", module: "Email Service", total: userCount, active: userCount, status: integrations.emailService.status === "Operational" ? "Healthy" : integrations.emailService.status, lastChecked: new Date() },
      { id: "transactions", module: "Purchase Transactions", total: transactionCount, active: subscriptionSummary.active, amount: subscriptionRevenue, currency: subscriptionSummary.currency, status: moduleStatus(transactionCount, subscriptionSummary.active), lastChecked: new Date() },
      { id: "sales", module: "Sales", total: saleCount, active: saleCount, amount: totalSales, status: moduleStatus(saleCount, saleCount), lastChecked: new Date() },
      { id: "purchases", module: "Purchases", total: purchaseCount, active: purchaseCount, amount: totalPurchase, status: moduleStatus(purchaseCount, purchaseCount), lastChecked: new Date() },
      { id: "activity", module: "Activity Log", total: activityCount, active: activityCount - failedActivity, status: moduleStatus(activityCount, activityCount - failedActivity, failedActivity > 0), lastChecked: new Date() },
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
          subscriptionRevenueCurrency: subscriptionSummary.currency,
          subscriptionRevenueByCurrency: subscriptionSummary.revenueByCurrency,
          transactionCount,
          saleDue: toNumber(saleAgg?._sum?.dueAmount),
          purchaseDue: toNumber(purchaseAgg?._sum?.dueAmount),
          failedActivity,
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
    const { page, limit, offset } = parsePagination(req.query);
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
      values.push(parseDateFilter(startDate, "startDate"));
      clauses.push(`"createdAt" >= $${values.length}`);
    }

    if (endDate) {
      values.push(parseDateFilter(endDate, "endDate", true));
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

    const [summaryRows, moduleRows] = await Promise.all([
      prisma.$queryRawUnsafe(`
        SELECT
          COUNT(*)::int AS total,
          SUM(CASE WHEN LOWER("status") = 'success' THEN 1 ELSE 0 END)::int AS "success",
          SUM(CASE WHEN LOWER("status") = 'failed' THEN 1 ELSE 0 END)::int AS "failed",
          SUM(CASE WHEN LOWER("status") = 'warning' THEN 1 ELSE 0 END)::int AS "warning"
        FROM "SuperAdminActivityLog"
      `),
      prisma.$queryRawUnsafe(`SELECT DISTINCT "module" AS "value" FROM "SuperAdminActivityLog" WHERE TRIM("module") <> '' ORDER BY "module" ASC`),
    ]);

    res.status(200).json({
      success: true,
      message: "Activity log fetched successfully",
      data: {
        logs: rows.map(formatRow),
        items: rows.map(formatRow),
        summary: summaryRows?.[0] || {},
        filterOptions: { modules: moduleRows.map((row) => row.value).filter(Boolean) },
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
    const existingRows = await prisma.$queryRawUnsafe(
      `SELECT "id" FROM "SuperAdminActivityLog" WHERE "id" = $1 LIMIT 1`,
      req.params.id
    );

    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: "Activity log not found" });
    }

    await prisma.$executeRawUnsafe(`DELETE FROM "SuperAdminActivityLog" WHERE "id" = $1`, req.params.id);
    res.status(200).json({ success: true, message: "Activity log deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSuperAdminDashboard,
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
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
