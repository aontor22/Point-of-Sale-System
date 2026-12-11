const { randomBytes, randomUUID } = require("crypto");
const bcrypt = require("bcryptjs");
const prisma = require("../../config/prisma");
const {
  getSecurityPolicy,
  validatePasswordAgainstPolicy,
} = require("../../utils/settingsPolicy");
const { createAuditLog } = require("../../utils/auditLog");
const {
  addBillingPeriod,
  addDays,
  getCompanySubscriptionAccess,
} = require("../../utils/subscriptionPolicy");
const {
  getSubscriptionLifecycleState,
  reconcileSubscriptionLifecycle,
} = require("../../utils/subscriptionLifecycle");
const {
  getSuperAdminAnalyticsReport,
  getCompanyAnalyticsHistory,
  buildSuperAdminReportCsv,
} = require("./superAdmin.analytics");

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
    integerFields: ["maxUsers", "maxStores", "gracePeriodDays"],
    booleanFields: [],
    dateFields: [],
    fields: [
      "packageName",
      "packageCode",
      "price",
      "billingCycle",
      "maxUsers",
      "maxStores",
      "gracePeriodDays",
      "features",
      "description",
      "status",
    ],
    required: ["packageName"],
    defaults: {
      packageCode: "",
      price: 0,
      billingCycle: "Monthly",
      maxUsers: 1,
      maxStores: 1,
      gracePeriodDays: 7,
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
    booleanFields: [],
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
    booleanFields: ["autoRenew"],
    dateFields: ["purchaseDate", "expiryDate"],
    fields: [
      "transactionNo",
      "companyId",
      "packageId",
      "companyName",
      "packageName",
      "billingCycle",
      "autoRenew",
      "paymentMethod",
      "amount",
      "currency",
      "status",
      "purchaseDate",
      "expiryDate",
      "note",
    ],
    required: ["companyId", "packageId", "amount"],
    defaults: {
      transactionNo: "",
      companyId: null,
      packageId: null,
      billingCycle: "Monthly",
      autoRenew: false,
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

const toNumber = (value) => {
  const parsed = Number(value || 0);
  if (!Number.isFinite(parsed)) throw createHttpError(400, "Numeric value must be valid");
  return parsed;
};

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

const BILLING_CYCLES = new Set(["Monthly", "Yearly", "Lifetime"]);

const normalizePackageCode = (value, packageName = "") => {
  const source = String(value || packageName || "PKG").trim().toUpperCase();
  return source.replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "PKG";
};

const normalizeTransactionNo = (value) => String(value || "").trim().toUpperCase();

const normalizeDomainValue = (value) => {
  let normalized = String(value || "").trim().toLowerCase();
  normalized = normalized.replace(/^https?:\/\//i, "");
  normalized = normalized.split(/[/?#]/, 1)[0].split(":", 1)[0].replace(/^www\./i, "").replace(/\.$/, "");
  if (!normalized || normalized.length > 253) throw createHttpError(400, "Domain must be valid");
  const labels = normalized.split(".");
  if (labels.some((label) => !label || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))) {
    throw createHttpError(400, "Domain must be valid");
  }
  return normalized;
};


const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COMPANY_OWNER_SELECT = {
  id: true,
  companyId: true,
  userNo: true,
  fullName: true,
  email: true,
  phone: true,
  roleId: true,
  roleType: true,
  status: true,
  createdAt: true,
};

const COMPANY_WITH_OWNER_INCLUDE = {
  owner: { select: COMPANY_OWNER_SELECT },
  users: {
    where: { roleType: "ADMIN" },
    orderBy: { createdAt: "asc" },
    take: 1,
    select: COMPANY_OWNER_SELECT,
  },
  _count: { select: { users: true } },
};

const normalizeOptionalText = (value) => {
  const normalized = String(value ?? "").trim();
  return normalized || null;
};

const normalizeEmail = (value, label = "Email", required = false) => {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (!normalized) {
    if (required) throw createHttpError(400, `${label} is required`);
    return null;
  }
  if (!EMAIL_PATTERN.test(normalized) || normalized.length > 254) {
    throw createHttpError(400, `${label} must be valid`);
  }
  return normalized;
};

const normalizeCompanyDomain = (value) => {
  const normalized = String(value ?? "").trim();
  return normalized ? normalizeDomainValue(normalized) : null;
};

const getCompanyOwnerInput = (body = {}, { required = false } = {}) => {
  const fullNameProvided = body.ownerName !== undefined || body.ownerFullName !== undefined;
  const emailProvided = body.ownerEmail !== undefined;
  const phoneProvided = body.ownerPhone !== undefined;
  const passwordProvided = body.ownerPassword !== undefined || body.temporaryPassword !== undefined;
  const fullName = String(body.ownerName ?? body.ownerFullName ?? "").trim();
  const email = normalizeEmail(
    body.ownerEmail ?? "",
    "Owner email",
    required || emailProvided
  );
  const phone = normalizeOptionalText(body.ownerPhone);
  const password = String(body.ownerPassword ?? body.temporaryPassword ?? "");
  const hasInput = fullNameProvided || emailProvided || phoneProvided || passwordProvided;

  if ((required || fullNameProvided) && !fullName) {
    throw createHttpError(400, "Owner full name is required");
  }

  return {
    fullName,
    email,
    phone,
    password,
    hasInput,
    fullNameProvided,
    emailProvided,
    phoneProvided,
    passwordProvided,
  };
};

const generateTemporaryPassword = (minimumLength = 12) => {
  const length = Math.min(Math.max(Number(minimumLength) || 12, 12), 128);
  const characterSets = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%^&*_-+=",
  ];
  const required = characterSets.map((set) => set[randomBytes(1)[0] % set.length]);
  const all = characterSets.join("");
  while (required.length < length) required.push(all[randomBytes(1)[0] % all.length]);
  for (let index = required.length - 1; index > 0; index -= 1) {
    const swapIndex = randomBytes(1)[0] % (index + 1);
    [required[index], required[swapIndex]] = [required[swapIndex], required[index]];
  }
  return required.join("");
};

const ensureCompanyAdminRole = async (tx, companyId) => {
  const role = await tx.role.upsert({
    where: { companyId_slug: { companyId, slug: "admin" } },
    update: {
      name: "Admin",
      description: "Company admin with full company access",
      isSystem: true,
      status: true,
    },
    create: {
      companyId,
      name: "Admin",
      slug: "admin",
      description: "Company admin with full company access",
      isSystem: true,
      status: true,
    },
  });

  await tx.rolePermission.deleteMany({
    where: {
      roleId: role.id,
      permission: {
        OR: [{ key: { startsWith: "superadmin." } }, { key: "*" }],
      },
    },
  });

  const permissions = await tx.permission.findMany({
    where: {
      NOT: [{ key: { startsWith: "superadmin." } }, { key: "*" }],
    },
    select: { id: true },
  });

  if (!permissions.length) {
    throw createHttpError(503, "Permission catalog is not initialized");
  }

  await tx.rolePermission.createMany({
    data: permissions.map((permission) => ({
      roleId: role.id,
      permissionId: permission.id,
    })),
    skipDuplicates: true,
  });

  return role;
};

const ensureOwnerEmailAvailable = async (tx, email, excludeUserId = null) => {
  const existing = await tx.user.findUnique({ where: { email } });
  if (existing && existing.id !== excludeUserId) {
    throw createHttpError(409, "Owner email already belongs to an existing user");
  }
};

const generateCompanyUserNo = async (tx, companyId) => {
  const users = await tx.user.findMany({
    where: { companyId },
    select: { userNo: true },
  });
  const highestSequence = users.reduce((highest, user) => {
    const match = /^USR-(\d+)$/.exec(String(user.userNo || "").trim().toUpperCase());
    return match ? Math.max(highest, Number(match[1]) || 0) : highest;
  }, 0);
  return `USR-${String(highestSequence + 1).padStart(4, "0")}`;
};

const findCompanyOwner = async (tx, companyId, ownerUserId = null) => {
  if (ownerUserId) {
    const designatedOwner = await tx.user.findFirst({
      where: { id: ownerUserId, companyId },
      select: COMPANY_OWNER_SELECT,
    });
    if (designatedOwner) return designatedOwner;
  }

  const fallbackOwner = await tx.user.findFirst({
    where: { companyId, roleType: "ADMIN" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: COMPANY_OWNER_SELECT,
  });

  if (fallbackOwner) {
    await tx.company.update({
      where: { id: companyId },
      data: { ownerUserId: fallbackOwner.id },
    });
  }

  return fallbackOwner;
};

const provisionCompanyOwner = async ({
  tx,
  companyId,
  ownerInput,
  existingOwner = null,
  generatePasswordWhenMissing = false,
}) => {
  const role = await ensureCompanyAdminRole(tx, companyId);
  const fullName = ownerInput.fullNameProvided || !existingOwner
    ? ownerInput.fullName
    : existingOwner.fullName;
  const email = ownerInput.emailProvided || !existingOwner
    ? ownerInput.email
    : existingOwner.email;

  if (!fullName || !email) {
    throw createHttpError(400, "Owner full name and email are required to provision an admin account");
  }

  await ensureOwnerEmailAvailable(tx, email, existingOwner?.id || null);

  let plainPassword = ownerInput.password;
  let passwordGenerated = false;
  if (!plainPassword && !existingOwner && generatePasswordWhenMissing) {
    const policy = await getSecurityPolicy(companyId, tx);
    plainPassword = generateTemporaryPassword(policy.minimumPasswordLength);
    passwordGenerated = true;
  }

  let hashedPassword;
  if (plainPassword) {
    const policy = await getSecurityPolicy(companyId, tx);
    const passwordError = validatePasswordAgainstPolicy(plainPassword, policy);
    if (passwordError) throw createHttpError(400, passwordError);
    hashedPassword = await bcrypt.hash(plainPassword, 10);
  }

  if (!existingOwner && !hashedPassword) {
    throw createHttpError(400, "Owner password is required");
  }

  const sessionContextChanged = Boolean(
    existingOwner && (
      hashedPassword
      || email !== existingOwner.email
      || existingOwner.roleId !== role.id
      || existingOwner.roleType !== "ADMIN"
    )
  );

  const owner = existingOwner
    ? await tx.user.update({
        where: { id: existingOwner.id },
        data: {
          fullName,
          email,
          phone: ownerInput.phoneProvided ? ownerInput.phone : existingOwner.phone,
          roleId: role.id,
          roleType: "ADMIN",
          status: existingOwner.status,
          ...(hashedPassword ? { password: hashedPassword } : {}),
          ...(sessionContextChanged ? { authVersion: { increment: 1 } } : {}),
        },
        select: COMPANY_OWNER_SELECT,
      })
    : await tx.user.create({
        data: {
          companyId,
          userNo: await generateCompanyUserNo(tx, companyId),
          fullName,
          email,
          phone: ownerInput.phone,
          password: hashedPassword,
          roleId: role.id,
          roleType: "ADMIN",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
        select: COMPANY_OWNER_SELECT,
      });

  await tx.company.update({
    where: { id: companyId },
    data: { ownerUserId: owner.id },
  });

  return {
    owner,
    temporaryPassword: passwordGenerated ? plainPassword : null,
    passwordGenerated,
    passwordChanged: Boolean(hashedPassword),
    sessionRevoked: sessionContextChanged,
  };
};

const mapCompanyProvisioningError = (error) => {
  if (error?.statusCode) return error;
  if (error?.code !== "P2002") return error;
  const target = Array.isArray(error?.meta?.target)
    ? error.meta.target.join(",")
    : String(error?.meta?.target || "");
  if (target.includes("email")) return createHttpError(409, "Owner email already belongs to an existing user");
  return createHttpError(409, "Company provisioning conflicts with an existing record");
};

const parseBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = String(value || "").trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off", ""].includes(normalized)) return false;
  throw createHttpError(400, "autoRenew must be true or false");
};

const normalizeBillingCycle = (value, fallback = "Monthly") => {
  const candidate = String(value || fallback || "Monthly").trim();
  const matched = Array.from(BILLING_CYCLES).find((item) => item.toLowerCase() === candidate.toLowerCase());
  if (!matched) throw createHttpError(400, "billingCycle must be Monthly, Yearly or Lifetime");
  return matched;
};

const uniqueConflictMessage = (resource) => ({
  packages: "Package code already exists",
  domains: "Domain already exists",
  transactions: "Transaction number already exists",
}[resource] || "Record already exists");

const isUniqueConstraintError = (error) => error?.code === "23505" || error?.code === "P2002";
const isReferenceConstraintError = (error) => error?.code === "23503" || error?.code === "P2003";

const tableName = (resource) => RESOURCE_CONFIG[resource]?.table;

const SUPER_ADMIN_TABLES = new Set([
  "SuperAdminPackage",
  "SuperAdminDomain",
  "SuperAdminPurchaseTransaction",
  "SuperAdminActivityLog",
]);

const rawCount = async (table) => {
  if (!SUPER_ADMIN_TABLES.has(table)) throw createHttpError(400, "Unsupported Super Admin table");
  const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "${table}"`);
  return Number(rows?.[0]?.count || 0);
};

const getDatabaseErrorCode = (error) => String(error?.meta?.code || error?.code || "");

const ensureSuperAdminTables = async () => {
  if (tablesReady) return;

  try {
    await prisma.$queryRawUnsafe(`
      SELECT
        p."packageCode",
        d."normalizedDomain",
        t."companyId",
        t."packageId",
        t."billingCycle",
        t."autoRenew",
        t."subscriptionStatus",
        t."maxUsersSnapshot",
        t."maxStoresSnapshot",
        p."gracePeriodDays",
        c."ownerUserId",
        c."currentSubscriptionId",
        c."subscriptionTrialEndsAt",
        u."authVersion"
      FROM "SuperAdminPackage" p
      CROSS JOIN "SuperAdminDomain" d
      CROSS JOIN "SuperAdminPurchaseTransaction" t
      CROSS JOIN "Company" c
      CROSS JOIN "User" u
      LIMIT 0
    `);
    tablesReady = true;
  } catch (error) {
    if (!["42P01", "42703"].includes(getDatabaseErrorCode(error))) throw error;
    const migrationError = createHttpError(
      503,
      "Database schema is out of date. Deploy the pending Prisma migrations and restart the backend."
    );
    migrationError.code = "DATABASE_SCHEMA_OUTDATED";
    migrationError.expose = true;
    migrationError.data = {
      action: "Run npm run migrate:deploy, npm run prisma:generate, then restart the backend service.",
      requiredMigrations: [
        "20260805213000_company_lifecycle_owner_security",
        "20260806130000_subscription_lifecycle_plan_enforcement",
      ],
    };
    migrationError.cause = error;
    throw migrationError;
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

const getTransactionReferenceOptions = async () => {
  const [companies, packages] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT c."id", c."name", c."email", c."status"
      FROM "Company" c
      LEFT JOIN "SuperAdminDeletedCompany" d ON d."companyId" = c."id"
      WHERE d."companyId" IS NULL
      ORDER BY c."name" ASC, c."id" ASC
    `),
    prisma.$queryRawUnsafe(`
      SELECT "id", "packageName", "packageCode", "price", "billingCycle", "maxUsers", "maxStores", "gracePeriodDays", "features", "status"
      FROM "SuperAdminPackage"
      ORDER BY CASE WHEN LOWER("status") = 'active' THEN 0 ELSE 1 END, "packageName" ASC, "id" ASC
    `),
  ]);

  return {
    companies: companies.map((company) => ({
      id: company.id,
      name: company.name,
      email: company.email || "",
      status: Boolean(company.status),
    })),
    packages: packages.map((item) => ({
      id: item.id,
      name: item.packageName,
      code: item.packageCode,
      price: Number(item.price || 0),
      billingCycle: item.billingCycle || "Monthly",
      maxUsers: Number(item.maxUsers || 1),
      maxStores: Number(item.maxStores || 1),
      gracePeriodDays: Number(item.gracePeriodDays || 0),
      features: item.features || "",
      status: item.status,
    })),
  };
};

const getResourceList = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    const { page, limit, offset } = parsePagination(req.query);
    const { values, whereSql } = buildWhere(req, config);

    const [countRows, rows, summary, filterOptions, referenceOptions] = await Promise.all([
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
      resource === "transactions" ? getTransactionReferenceOptions() : Promise.resolve({}),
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
        referenceOptions,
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
    } else if (config.booleanFields.includes(field)) {
      result[field] = parseBoolean(rawValue);
    } else if (config.dateFields.includes(field)) {
      const date = rawValue ? new Date(rawValue) : null;
      if (date && Number.isNaN(date.getTime())) throw createHttpError(400, `${field} must be a valid date`);
      result[field] = date;
    } else {
      result[field] = rawValue === null ? null : String(rawValue).trim();
    }
  });

  if (resource === "packages") {
    if (isCreate || result.packageCode !== undefined) {
      result.packageCode = normalizePackageCode(result.packageCode, result.packageName);
    }
    if (result.billingCycle !== undefined) result.billingCycle = normalizeBillingCycle(result.billingCycle);
  }

  if (resource === "domains" && result.domain !== undefined) {
    result.normalizedDomain = normalizeDomainValue(result.domain);
    result.domain = result.normalizedDomain;
  }

  if (resource === "transactions") {
    if (isCreate || result.transactionNo !== undefined) {
      result.transactionNo = normalizeTransactionNo(result.transactionNo);
      if (isCreate && !result.transactionNo) {
        result.transactionNo = `TXN-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;
      } else if (!isCreate && !result.transactionNo) {
        throw createHttpError(400, "transactionNo cannot be empty");
      }
    }
    if (result.billingCycle !== undefined) result.billingCycle = normalizeBillingCycle(result.billingCycle);
  }

  if (resource === "transactions" && isCreate && !result.purchaseDate) {
    result.purchaseDate = new Date();
  }

  if (resource === "packages") {
    if (result.price !== undefined && result.price < 0) throw createHttpError(400, "price cannot be negative");
    if (result.maxUsers !== undefined && result.maxUsers < 1) throw createHttpError(400, "maxUsers must be at least 1");
    if (result.maxStores !== undefined && result.maxStores < 1) throw createHttpError(400, "maxStores must be at least 1");
    if (result.gracePeriodDays !== undefined && (result.gracePeriodDays < 0 || result.gracePeriodDays > 90)) {
      throw createHttpError(400, "gracePeriodDays must be between 0 and 90");
    }
  }
  if (resource === "transactions" && result.amount !== undefined && result.amount < 0) {
    throw createHttpError(400, "amount cannot be negative");
  }

  return result;
};

const resolveTransactionReferences = async (payload, existing = {}) => {
  const companyId = payload.companyId ?? existing.companyId ?? null;
  const packageId = payload.packageId ?? existing.packageId ?? null;
  const companyName = String(payload.companyName ?? existing.companyName ?? "").trim();
  const packageName = String(payload.packageName ?? existing.packageName ?? "").trim();

  let company = null;
  if (companyId) {
    company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true, name: true } });
  } else if (companyName) {
    const matches = await prisma.company.findMany({
      where: { name: { equals: companyName, mode: "insensitive" } },
      select: { id: true, name: true },
      take: 2,
    });
    if (matches.length > 1) throw createHttpError(409, "Company name is ambiguous; select a company ID");
    company = matches[0] || null;
  }
  if (!company) throw createHttpError(400, "A valid company is required");

  const deleted = await prisma.$queryRawUnsafe(
    `SELECT "companyId" FROM "SuperAdminDeletedCompany" WHERE "companyId" = $1 LIMIT 1`,
    company.id
  );
  if (deleted.length) throw createHttpError(400, "Deleted company cannot be used for a subscription");

  let packageItem = null;
  if (packageId) {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT "id", "packageName", "packageCode", "price", "billingCycle", "maxUsers", "maxStores", "gracePeriodDays", "features", "status" FROM "SuperAdminPackage" WHERE "id" = $1 LIMIT 1`,
      packageId
    );
    packageItem = rows[0] || null;
  } else if (packageName) {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT "id", "packageName", "packageCode", "price", "billingCycle", "maxUsers", "maxStores", "gracePeriodDays", "features", "status"
       FROM "SuperAdminPackage"
       WHERE LOWER("packageName") = LOWER($1) OR UPPER("packageCode") = UPPER($1)
       ORDER BY "updatedAt" DESC, "id" ASC
       LIMIT 2`,
      packageName
    );
    if (rows.length > 1) throw createHttpError(409, "Package name is ambiguous; select a package ID");
    packageItem = rows[0] || null;
  }
  if (!packageItem) throw createHttpError(400, "A valid package is required");

  if (String(packageItem.status || "Active").trim().toLowerCase() !== "active" && packageItem.id !== existing.packageId) {
    throw createHttpError(400, "Only an active package can be assigned to a subscription");
  }

  const billingCycle = normalizeBillingCycle(payload.billingCycle, existing.billingCycle || packageItem.billingCycle);
  const purchaseDate = payload.purchaseDate || existing.purchaseDate || new Date();
  const expiryDate = payload.expiryDate !== undefined
    ? payload.expiryDate
    : existing.expiryDate || addBillingPeriod(purchaseDate, billingCycle);
  const gracePeriodDays = Math.max(0, Math.min(90, Number(packageItem.gracePeriodDays || 0)));
  const packageChanged = Boolean(existing.id && existing.packageId && packageItem.id !== existing.packageId);
  const sameInstant = (left, right) => {
    if (!left && !right) return true;
    const leftDate = left ? new Date(left) : null;
    const rightDate = right ? new Date(right) : null;
    return Boolean(leftDate && rightDate)
      && !Number.isNaN(leftDate.getTime())
      && !Number.isNaN(rightDate.getTime())
      && leftDate.getTime() === rightDate.getTime();
  };
  const lifecycleTermsChanged = !existing.id
    || packageChanged
    || normalizeBillingCycle(existing.billingCycle, packageItem.billingCycle) !== billingCycle
    || !sameInstant(existing.expiryDate, expiryDate);

  return {
    ...payload,
    companyId: company.id,
    companyName: company.name,
    packageId: packageItem.id,
    packageName: packageItem.packageName,
    billingCycle,
    autoRenew: payload.autoRenew === undefined ? Boolean(existing.autoRenew) : parseBoolean(payload.autoRenew),
    purchaseDate,
    expiryDate,
    subscriptionStatus: existing.subscriptionStatus || "Pending",
    maxUsersSnapshot: packageChanged || !existing.id
      ? Math.max(1, Number(packageItem.maxUsers || 1))
      : Math.max(1, Number(existing.maxUsersSnapshot || packageItem.maxUsers || 1)),
    maxStoresSnapshot: packageChanged || !existing.id
      ? Math.max(1, Number(packageItem.maxStores || 1))
      : Math.max(1, Number(existing.maxStoresSnapshot || packageItem.maxStores || 1)),
    featuresSnapshot: packageChanged || !existing.id
      ? packageItem.features || null
      : existing.featuresSnapshot ?? packageItem.features ?? null,
    graceEndsAt: lifecycleTermsChanged
      ? (expiryDate ? addDays(expiryDate, gracePeriodDays) : null)
      : existing.graceEndsAt || null,
  };
};

const assertTransactionUpdateIntegrity = async (requestBody, existing) => {
  if (!existing?.companyId) return;
  const company = await prisma.company.findUnique({
    where: { id: existing.companyId },
    select: { currentSubscriptionId: true },
  });
  const linkedRows = await prisma.$queryRawUnsafe(`
    SELECT "id"
    FROM "SuperAdminPurchaseTransaction"
    WHERE "renewedFromId" = $1
    LIMIT 1
  `, existing.id);
  const isCurrent = company?.currentSubscriptionId === existing.id;
  const isLinkedHistory = Boolean(existing.renewedFromId || linkedRows.length);

  const changed = (field, normalizer = (value) => String(value ?? "")) =>
    Object.prototype.hasOwnProperty.call(requestBody, field)
    && normalizer(requestBody[field]) !== normalizer(existing[field]);
  const dateValue = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : String(date.getTime());
  };

  if ((isCurrent || isLinkedHistory) && changed("companyId")) {
    throw createHttpError(409, "A current or renewal-linked subscription cannot be moved to another company");
  }
  if ((isCurrent || isLinkedHistory) && changed("packageId")) {
    throw createHttpError(409, "Create and activate a new subscription to change a linked plan");
  }
  if (isCurrent && changed("status", (value) => String(value || "").trim().toLowerCase())) {
    throw createHttpError(409, "The payment status of the current subscription cannot be edited");
  }
  if (isCurrent && changed("billingCycle", (value) => normalizeBillingCycle(value).toLowerCase())) {
    throw createHttpError(409, "Renew or create a new subscription to change the billing cycle");
  }
  if (isCurrent && changed("purchaseDate", dateValue)) {
    throw createHttpError(409, "The activation date of the current subscription cannot be edited");
  }
};

const validatePayload = (resource, payload) => {
  const config = RESOURCE_CONFIG[resource];
  const missing = config.required.filter((field) => payload[field] === undefined || payload[field] === null || payload[field] === "");
  return missing;
};

const fetchSubscriptionRecord = async (client, subscriptionId) => {
  const rows = await client.$queryRawUnsafe(`
    SELECT
      transaction_row.*,
      company_row."status" AS "companyStatus",
      company_row."currentSubscriptionId",
      EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = transaction_row."companyId"
      ) AS "companyArchived",
      package_row."packageName" AS "resolvedPackageName",
      package_row."status" AS "packageStatus",
      package_row."billingCycle" AS "packageBillingCycle",
      package_row."maxUsers" AS "packageMaxUsers",
      package_row."maxStores" AS "packageMaxStores",
      package_row."features" AS "packageFeatures",
      package_row."gracePeriodDays" AS "packageGracePeriodDays"
    FROM "SuperAdminPurchaseTransaction" transaction_row
    LEFT JOIN "Company" company_row ON company_row."id" = transaction_row."companyId"
    LEFT JOIN "SuperAdminPackage" package_row ON package_row."id" = transaction_row."packageId"
    WHERE transaction_row."id" = $1
    LIMIT 1
  `, subscriptionId);
  return rows[0] || null;
};

const isLatestExpiredSubscription = async (client, source) => {
  if (!source?.companyId || getSubscriptionLifecycleState(source) !== "Expired") return false;
  const rows = await client.$queryRawUnsafe(`
    SELECT latest."id"
    FROM "SuperAdminPurchaseTransaction" latest
    WHERE latest."companyId" = $1
      AND ${subscriptionLifecycleSql("latest")} = 'Expired'
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = latest."companyId"
      )
    ORDER BY COALESCE(latest."expiryDate", latest."purchaseDate", latest."createdAt") DESC,
             latest."createdAt" DESC,
             latest."id" ASC
    LIMIT 1
  `, source.companyId);
  return rows[0]?.id === source.id;
};

const activateSubscriptionRecord = async (tx, subscriptionId, options = {}) => {
  const referenceRows = await tx.$queryRawUnsafe(`
    SELECT "companyId"
    FROM "SuperAdminPurchaseTransaction"
    WHERE "id" = $1
    LIMIT 1
  `, subscriptionId);
  if (!referenceRows.length) throw createHttpError(404, "Subscription not found");

  await tx.$queryRawUnsafe(`
    SELECT "id"
    FROM "Company"
    WHERE "id" = $1
    LIMIT 1
    FOR UPDATE
  `, referenceRows[0].companyId);
  await tx.$queryRawUnsafe(`
    SELECT "id"
    FROM "SuperAdminPurchaseTransaction"
    WHERE "id" = $1
    LIMIT 1
    FOR UPDATE
  `, subscriptionId);

  const row = await fetchSubscriptionRecord(tx, subscriptionId);
  if (!row) throw createHttpError(404, "Subscription not found");
  if (!row.companyId || row.companyStatus === null || row.companyStatus === undefined) {
    throw createHttpError(400, "Subscription company is unavailable");
  }
  if (row.companyArchived) {
    throw createHttpError(409, "Archived companies cannot activate subscriptions");
  }
  if (!row.packageId || !row.resolvedPackageName) {
    throw createHttpError(400, "Subscription package is unavailable");
  }
  if (String(row.packageStatus || "").toLowerCase() !== "active") {
    throw createHttpError(400, "Only an active package can be activated");
  }
  if (!["paid", "active"].includes(String(row.status || "").trim().toLowerCase())) {
    throw createHttpError(400, "Subscription payment must be Paid before activation");
  }

  const lifecycleStatus = getSubscriptionLifecycleState(row);
  if (!["Pending", "Renewal Due", "Expired"].includes(lifecycleStatus)) {
    throw createHttpError(409, `A ${lifecycleStatus} subscription cannot be activated`);
  }
  if (lifecycleStatus === "Expired") {
    if (row.currentSubscriptionId && row.currentSubscriptionId !== row.id) {
      throw createHttpError(409, "A historical expired subscription cannot replace the current company plan");
    }
    if (!row.currentSubscriptionId && !(await isLatestExpiredSubscription(tx, row))) {
      throw createHttpError(409, "Only the latest expired company subscription can be activated");
    }
  }

  const periodStart = options.periodStart ? new Date(options.periodStart) : new Date();
  if (Number.isNaN(periodStart.getTime())) throw createHttpError(400, "periodStart must be a valid date");
  const billingCycle = normalizeBillingCycle(row.billingCycle, row.packageBillingCycle);
  let expiryDate = options.expiryDate ? new Date(options.expiryDate) : row.expiryDate ? new Date(row.expiryDate) : null;
  if (expiryDate && Number.isNaN(expiryDate.getTime())) throw createHttpError(400, "expiryDate must be a valid date");
  if (billingCycle === "Lifetime") {
    expiryDate = null;
  } else if (!expiryDate || expiryDate <= periodStart) {
    expiryDate = addBillingPeriod(periodStart, billingCycle);
  }
  const gracePeriodDays = Math.max(0, Math.min(90, Number(row.packageGracePeriodDays || 0)));
  const graceEndsAt = expiryDate ? addDays(expiryDate, gracePeriodDays) : null;

  if (row.currentSubscriptionId && row.currentSubscriptionId !== row.id) {
    await tx.$executeRawUnsafe(
      `UPDATE "SuperAdminPurchaseTransaction"
       SET "subscriptionStatus" = CASE
         WHEN LOWER("subscriptionStatus") IN ('cancelled', 'expired') THEN "subscriptionStatus"
         ELSE 'Superseded'
       END,
       "updatedAt" = CURRENT_TIMESTAMP
       WHERE "id" = $1`,
      row.currentSubscriptionId
    );
  }

  await tx.$executeRawUnsafe(`
    UPDATE "SuperAdminPurchaseTransaction"
    SET
      "subscriptionStatus" = 'Active',
      "activatedAt" = $1,
      "expiryDate" = $2,
      "graceEndsAt" = $3,
      "cancelAtPeriodEnd" = FALSE,
      "cancelledAt" = NULL,
      "maxUsersSnapshot" = $4,
      "maxStoresSnapshot" = $5,
      "featuresSnapshot" = $6,
      "packageName" = $7,
      "billingCycle" = $8,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = $9
  `,
    periodStart,
    expiryDate,
    graceEndsAt,
    Math.max(1, Number(row.packageMaxUsers || 1)),
    Math.max(1, Number(row.packageMaxStores || 1)),
    row.packageFeatures || null,
    row.resolvedPackageName,
    billingCycle,
    row.id
  );

  await tx.company.update({
    where: { id: row.companyId },
    data: {
      currentSubscriptionId: row.id,
      subscriptionTrialEndsAt: null,
    },
  });

  return fetchSubscriptionRecord(tx, row.id);
};

const writeSubscriptionSecurityAudit = async ({
  req,
  companyId,
  subscriptionId,
  action,
  title,
  description,
  metadata = {},
  statusCode = 200,
}) => {
  await Promise.all([
    createActivityLog(req, "Super Admin Subscription", action, title, description),
    createAuditLog({
      req,
      companyId,
      module: "Super Admin Subscription",
      action,
      status: "SUCCESS",
      statusCode,
      entityType: "subscription",
      entityId: subscriptionId,
      description,
      metadata,
      trackingKind: "data",
      requiredForSecurity: true,
    }),
  ]);
};

const createResource = (resource) => async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const config = RESOURCE_CONFIG[resource];
    const table = tableName(resource);
    let payload = normalizePayload(resource, req.body || {}, true);
    if (resource === "transactions") payload = await resolveTransactionReferences(payload);
    const missing = validatePayload(resource, payload);

    if (missing.length) {
      return res.status(400).json({ success: false, message: `${missing.join(", ")} required` });
    }

    const id = randomUUID();
    const fields = Object.keys(payload);
    const columns = fields.map((field) => `"${field}"`).join(", ");
    const placeholders = fields.map((_, index) => `$${index + 2}`).join(", ");
    const values = fields.map((field) => payload[field]);

    const shouldActivate = resource === "transactions"
      && ["paid", "active"].includes(String(payload.status || "").trim().toLowerCase())
      && (req.body?.activateNow === undefined || parseBoolean(req.body.activateNow));

    const runInsert = async (client) => {
      await client.$executeRawUnsafe(
        `INSERT INTO "${table}" ("id", ${columns}, "updatedById") VALUES ($1, ${placeholders}, $${fields.length + 2})`,
        id,
        ...values,
        req.user?.id || null
      );
      if (shouldActivate) {
        await activateSubscriptionRecord(client, id, {
          periodStart: payload.purchaseDate || new Date(),
          expiryDate: payload.expiryDate || null,
        });
      }
    };

    if (shouldActivate) {
      await prisma.$transaction(async (tx) => runInsert(tx));
    } else {
      await runInsert(prisma);
    }

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1`, id);
    const item = formatRow(rows[0]);
    if (resource === "transactions") item.lifecycleStatus = getSubscriptionLifecycleState(item);

    await createActivityLog(
      req,
      `Super Admin ${config.label}`,
      "Create",
      `${config.label} created`,
      `${config.label} ${item.packageName || item.companyName || item.transactionNo || item.domain || item.id} created successfully`
    );

    if (resource === "transactions" && shouldActivate) {
      await writeSubscriptionSecurityAudit({
        req,
        companyId: item.companyId,
        subscriptionId: item.id,
        action: "Activate",
        title: "Subscription activated",
        description: `Subscription ${item.transactionNo} for ${item.companyName} was activated`,
        statusCode: 201,
        metadata: {
          packageId: item.packageId,
          packageName: item.packageName,
          expiryDate: item.expiryDate,
          autoRenew: Boolean(item.autoRenew),
        },
      });
    }

    res.status(201).json({
      success: true,
      message: `${config.label} created successfully`,
      data: { item, [resource.slice(0, -1)]: item },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({ success: false, message: uniqueConflictMessage(resource) });
    }
    if (resource === "transactions" && isReferenceConstraintError(error)) {
      return res.status(409).json({ success: false, message: "Referenced company or package no longer exists" });
    }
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

    const requestBody = { ...(req.body || {}) };
    if (
      resource === "domains"
      && existingRows[0].normalizedDomain === null
      && Object.prototype.hasOwnProperty.call(requestBody, "domain")
      && String(requestBody.domain || "").trim() === String(existingRows[0].domain || "").trim()
    ) {
      // Legacy duplicate/invalid domains intentionally keep a NULL canonical key until
      // the operator changes the domain. Unrelated edits must remain possible.
      delete requestBody.domain;
    }

    if (resource === "transactions") {
      await assertTransactionUpdateIntegrity(requestBody, existingRows[0]);
    }

    let payload = normalizePayload(resource, requestBody, false);
    if (resource === "packages" && Object.prototype.hasOwnProperty.call(requestBody, "packageCode")) {
      payload.packageCode = normalizePackageCode(requestBody.packageCode, payload.packageName || existingRows[0].packageName);
    }
    if (resource === "transactions") payload = await resolveTransactionReferences(payload, existingRows[0]);
    const fields = Object.keys(payload);

    if (!fields.length) {
      return res.status(400).json({ success: false, message: "No update data provided" });
    }

    const setSql = fields.map((field, index) => `"${field}" = $${index + 1}`).join(", ");
    const values = fields.map((field) => payload[field]);

    const runUpdate = async (client) => {
      await client.$executeRawUnsafe(
        `UPDATE "${table}" SET ${setSql}, "updatedById" = $${fields.length + 1}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $${fields.length + 2}`,
        ...values,
        req.user?.id || null,
        req.params.id
      );
      if (resource === "packages" && payload.packageName && payload.packageName !== existingRows[0].packageName) {
        await client.$executeRawUnsafe(
          `UPDATE "SuperAdminPurchaseTransaction" SET "packageName" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "packageId" = $2`,
          payload.packageName,
          req.params.id
        );
      }
    };

    const shouldActivate = resource === "transactions"
      && req.body?.activateNow !== undefined
      && parseBoolean(req.body.activateNow);
    const needsTransaction = shouldActivate
      || (resource === "packages" && payload.packageName && payload.packageName !== existingRows[0].packageName);

    if (needsTransaction) {
      await prisma.$transaction(async (tx) => {
        await runUpdate(tx);
        if (shouldActivate) {
          await activateSubscriptionRecord(tx, req.params.id, {
            periodStart: payload.purchaseDate || existingRows[0].purchaseDate || new Date(),
            expiryDate: payload.expiryDate ?? existingRows[0].expiryDate ?? null,
          });
        }
      });
    } else {
      await runUpdate(prisma);
    }

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}" WHERE "id" = $1`, req.params.id);
    const item = formatRow(rows[0]);
    if (resource === "transactions") item.lifecycleStatus = getSubscriptionLifecycleState(item);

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
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({ success: false, message: uniqueConflictMessage(resource) });
    }
    if (resource === "transactions" && isReferenceConstraintError(error)) {
      return res.status(409).json({ success: false, message: "Referenced company or package no longer exists" });
    }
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

    if (resource === "transactions" && existingRows[0].companyId) {
      const company = await prisma.company.findUnique({
        where: { id: existingRows[0].companyId },
        select: { currentSubscriptionId: true },
      });
      if (company?.currentSubscriptionId === req.params.id) {
        throw createHttpError(409, "Active subscription cannot be deleted. Cancel it first to preserve billing history.");
      }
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

const getLatestTransactionMap = async (companies = []) => {
  await ensureSuperAdminTables();
  const companyRows = companies.filter((company) => company?.id);
  if (!companyRows.length) return new Map();

  const nameCounts = companyRows.reduce((map, company) => {
    const name = String(company.name || "").trim().toLowerCase();
    map.set(name, (map.get(name) || 0) + 1);
    return map;
  }, new Map());
  const values = [];
  const requestedRows = companyRows.map((company) => {
    const normalizedName = String(company.name || "").trim().toLowerCase();
    values.push(company.id, normalizedName, nameCounts.get(normalizedName) === 1, company.currentSubscriptionId || null);
    const offset = values.length - 3;
    return `($${offset}::text, $${offset + 1}::text, $${offset + 2}::boolean, $${offset + 3}::text)`;
  });

  const rows = await prisma.$queryRawUnsafe(`
    WITH requested("companyId", "normalizedName", "allowLegacy", "currentSubscriptionId") AS (
      VALUES ${requestedRows.join(", ")}
    )
    SELECT DISTINCT ON (requested."companyId")
      transaction_row.*,
      requested."companyId" AS "resolvedCompanyId"
    FROM requested
    JOIN "SuperAdminPurchaseTransaction" transaction_row
      ON transaction_row."companyId" = requested."companyId"
      OR (
        requested."allowLegacy" = TRUE
        AND transaction_row."companyId" IS NULL
        AND LOWER(TRIM(transaction_row."companyName")) = requested."normalizedName"
      )
    ORDER BY requested."companyId",
      CASE WHEN transaction_row."id" = requested."currentSubscriptionId" THEN 0 ELSE 1 END,
      transaction_row."purchaseDate" DESC,
      transaction_row."createdAt" DESC
  `, ...values);

  return new Map(rows.map((row) => [row.resolvedCompanyId, row]));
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
    ? `AND UPPER(COALESCE(NULLIF(TRIM(transaction_row."currency"), ''), 'USD')) = $3`
    : "";
  if (currency) values.push(normalizeCurrency(currency));

  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      TO_CHAR(DATE_TRUNC('month', transaction_row."purchaseDate"), 'YYYY-MM') AS "monthKey",
      COALESCE(SUM(CASE WHEN LOWER(transaction_row."status") IN ('paid', 'active') THEN transaction_row."amount" ELSE 0 END), 0)::float AS "revenue",
      COUNT(*)::int AS "transactions"
    FROM "SuperAdminPurchaseTransaction" transaction_row
    WHERE transaction_row."purchaseDate" >= $1 AND transaction_row."purchaseDate" < $2
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = transaction_row."companyId"
      )
      ${currencySql}
    GROUP BY DATE_TRUNC('month', transaction_row."purchaseDate")
    ORDER BY DATE_TRUNC('month', transaction_row."purchaseDate") ASC`,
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
      transaction_row."packageName" AS "name",
      COUNT(*)::int AS "value",
      COALESCE(SUM(CASE
        WHEN LOWER(transaction_row."status") IN ('paid', 'active')
          AND UPPER(COALESCE(NULLIF(TRIM(transaction_row."currency"), ''), 'USD')) = $1
        THEN transaction_row."amount"
        ELSE 0
      END), 0)::float AS "revenue"
    FROM "SuperAdminPurchaseTransaction" transaction_row
    WHERE NOT EXISTS (
      SELECT 1 FROM "SuperAdminDeletedCompany" deleted
      WHERE deleted."companyId" = transaction_row."companyId"
    )
    GROUP BY transaction_row."packageName"
    ORDER BY COUNT(*) DESC, transaction_row."packageName" ASC`,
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
    ? `AND UPPER(COALESCE(NULLIF(TRIM(transaction_row."currency"), ''), 'USD')) = $3`
    : "";
  if (currency) values.push(normalizeCurrency(currency));

  const rows = await prisma.$queryRawUnsafe(
    `SELECT
      TO_CHAR(transaction_row."purchaseDate", 'YYYY-MM-DD') AS "dayKey",
      COUNT(*)::int AS "value",
      COALESCE(SUM(CASE WHEN LOWER(transaction_row."status") IN ('paid', 'active') THEN transaction_row."amount" ELSE 0 END), 0)::float AS "amount"
    FROM "SuperAdminPurchaseTransaction" transaction_row
    WHERE transaction_row."purchaseDate" >= $1 AND transaction_row."purchaseDate" < $2
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = transaction_row."companyId"
      )
      ${currencySql}
    GROUP BY TO_CHAR(transaction_row."purchaseDate", 'YYYY-MM-DD')
    ORDER BY TO_CHAR(transaction_row."purchaseDate", 'YYYY-MM-DD') ASC`,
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

    const transactionCount = Number(subscriptionSummary.transactionTotal || 0);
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
  LEFT JOIN LATERAL (
    SELECT
      COALESCE(package_ref."packageName", transaction_row."packageName") AS "packageName",
      transaction_row."expiryDate",
      transaction_row."purchaseDate",
      transaction_row."createdAt"
    FROM "SuperAdminPurchaseTransaction" transaction_row
    LEFT JOIN "SuperAdminPackage" package_ref ON package_ref."id" = transaction_row."packageId"
    WHERE transaction_row."id" = c."currentSubscriptionId"
       OR transaction_row."companyId" = c."id"
       OR (
         transaction_row."companyId" IS NULL
         AND LOWER(TRIM(transaction_row."companyName")) = LOWER(TRIM(c."name"))
         AND 1 = (
           SELECT COUNT(*)
           FROM "Company" company_name_match
           WHERE LOWER(TRIM(company_name_match."name")) = LOWER(TRIM(c."name"))
         )
       )
    ORDER BY
      CASE WHEN transaction_row."id" = c."currentSubscriptionId" THEN 0 ELSE 1 END,
      transaction_row."purchaseDate" DESC,
      transaction_row."createdAt" DESC
    LIMIT 1
  ) latest_tx ON TRUE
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
  const owner = company.owner || users[0] || null;
  const latest = latestTransactions.get(company.id);

  const lifecycleStatus = latest
    ? getSubscriptionLifecycleState(latest)
    : (company.subscriptionTrialEndsAt && new Date(company.subscriptionTrialEndsAt) >= new Date() ? "Trial" : "Required");

  return {
    id: company.id,
    company: company.name,
    name: company.name,
    email: company.email || owner?.email || "-",
    companyEmail: company.email || "",
    phone: company.phone || "",
    domain: company.domain || "-",
    address: company.address || "",
    owner: owner?.fullName || "Not provisioned",
    ownerId: owner?.id || null,
    ownerEmail: owner?.email || "",
    ownerPhone: owner?.phone || "",
    ownerUserNo: owner?.userNo || "",
    ownerRoleType: owner?.roleType || "",
    ownerStatus: owner?.status || "",
    ownerProvisioned: Boolean(owner?.id),
    subscription: latest?.packageName || (lifecycleStatus === "Trial" ? "Trial" : "-"),
    subscriptionId: company.currentSubscriptionId || latest?.id || null,
    subscriptionStatus: lifecycleStatus,
    subscriptionTrialEndsAt: company.subscriptionTrialEndsAt || null,
    subscriptionAutoRenew: Boolean(latest?.autoRenew),
    subscriptionMaxUsers: Number(latest?.maxUsersSnapshot || 0) || null,
    subscriptionMaxStores: Number(latest?.maxStoresSnapshot || 0) || null,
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

const getCompaniesReadCapabilities = async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminDeletedCompany'
      ) AS "hasDeletedCompanyTable",
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction'
      ) AS "hasTransactionTable",
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'Sale'
      ) AS "hasSaleTable",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'Company' AND column_name = 'ownerUserId'
      ) AS "hasOwnerUserId",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'Company' AND column_name = 'currentSubscriptionId'
      ) AS "hasCurrentSubscriptionId",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'Company' AND column_name = 'subscriptionTrialEndsAt'
      ) AS "hasSubscriptionTrialEndsAt",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'companyId'
      ) AS "hasTransactionCompanyId",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'subscriptionStatus'
      ) AS "hasSubscriptionStatus",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'autoRenew'
      ) AS "hasAutoRenew",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'graceEndsAt'
      ) AS "hasGraceEndsAt",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'cancelAtPeriodEnd'
      ) AS "hasCancelAtPeriodEnd",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'maxUsersSnapshot'
      ) AS "hasMaxUsersSnapshot",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'SuperAdminPurchaseTransaction' AND column_name = 'maxStoresSnapshot'
      ) AS "hasMaxStoresSnapshot"
  `);
  return rows[0] || {};
};

const buildCompatibilityCompanyJoin = (capabilities = {}) => {
  if (!capabilities.hasTransactionTable) {
    return `LEFT JOIN LATERAL (
      SELECT
        NULL::text AS "id",
        NULL::text AS "packageName",
        NULL::text AS "status",
        NULL::text AS "subscriptionStatus",
        NULL::timestamp AS "expiryDate",
        NULL::timestamp AS "graceEndsAt",
        FALSE AS "cancelAtPeriodEnd",
        FALSE AS "autoRenew",
        NULL::int AS "maxUsersSnapshot",
        NULL::int AS "maxStoresSnapshot"
    ) latest_tx ON TRUE`;
  }

  const companyMatch = capabilities.hasTransactionCompanyId
    ? `(transaction_row."companyId" = c."id" OR (
        transaction_row."companyId" IS NULL
        AND LOWER(TRIM(transaction_row."companyName")) = LOWER(TRIM(c."name"))
        AND 1 = (
          SELECT COUNT(*) FROM "Company" company_name_match
          WHERE LOWER(TRIM(company_name_match."name")) = LOWER(TRIM(c."name"))
        )
      ))`
    : `(LOWER(TRIM(transaction_row."companyName")) = LOWER(TRIM(c."name"))
      AND 1 = (
        SELECT COUNT(*) FROM "Company" company_name_match
        WHERE LOWER(TRIM(company_name_match."name")) = LOWER(TRIM(c."name"))
      ))`;

  const currentSubscriptionOrder = capabilities.hasCurrentSubscriptionId
    ? `CASE WHEN transaction_row."id" = c."currentSubscriptionId" THEN 0 ELSE 1 END,`
    : "";

  return `LEFT JOIN LATERAL (
    SELECT
      transaction_row."id",
      transaction_row."packageName",
      transaction_row."status",
      ${capabilities.hasSubscriptionStatus ? 'transaction_row."subscriptionStatus"' : 'NULL::text AS "subscriptionStatus"'},
      transaction_row."expiryDate",
      ${capabilities.hasGraceEndsAt ? 'transaction_row."graceEndsAt"' : 'NULL::timestamp AS "graceEndsAt"'},
      ${capabilities.hasCancelAtPeriodEnd ? 'transaction_row."cancelAtPeriodEnd"' : 'FALSE AS "cancelAtPeriodEnd"'},
      ${capabilities.hasAutoRenew ? 'transaction_row."autoRenew"' : 'FALSE AS "autoRenew"'},
      ${capabilities.hasMaxUsersSnapshot ? 'transaction_row."maxUsersSnapshot"' : 'NULL::int AS "maxUsersSnapshot"'},
      ${capabilities.hasMaxStoresSnapshot ? 'transaction_row."maxStoresSnapshot"' : 'NULL::int AS "maxStoresSnapshot"'}
    FROM "SuperAdminPurchaseTransaction" transaction_row
    WHERE ${companyMatch}
    ORDER BY
      ${currentSubscriptionOrder}
      transaction_row."purchaseDate" DESC,
      transaction_row."createdAt" DESC,
      transaction_row."id" ASC
    LIMIT 1
  ) latest_tx ON TRUE`;
};

const buildCompatibilityCompanyWhere = (query = {}, capabilities = {}) => {
  const values = [];
  const clauses = [];
  const { search, status, plan, startDate, endDate } = query;

  if (capabilities.hasDeletedCompanyTable) {
    clauses.push(`NOT EXISTS (
      SELECT 1 FROM "SuperAdminDeletedCompany" deleted
      WHERE deleted."companyId" = c."id"
    )`);
  }

  if (String(search || "").trim()) {
    values.push(`%${String(search).trim()}%`);
    const ref = `$${values.length}`;
    clauses.push(`(
      c."name" ILIKE ${ref}
      OR COALESCE(c."email", '') ILIKE ${ref}
      OR COALESCE(c."phone", '') ILIKE ${ref}
      OR COALESCE(c."domain", '') ILIKE ${ref}
      OR COALESCE(c."address", '') ILIKE ${ref}
      OR COALESCE(owner_user."fullName", '') ILIKE ${ref}
      OR COALESCE(owner_user."email", '') ILIKE ${ref}
      OR COALESCE(latest_tx."packageName", '') ILIKE ${ref}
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

  return {
    values,
    whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
  };
};

const formatCompatibilityCompany = (row = {}) => {
  const latest = row.latestTransactionId
    ? {
        id: row.latestTransactionId,
        packageName: row.packageName,
        status: row.transactionStatus,
        subscriptionStatus: row.subscriptionStatus,
        expiryDate: row.expiryDate,
        graceEndsAt: row.graceEndsAt,
        cancelAtPeriodEnd: row.cancelAtPeriodEnd,
        autoRenew: row.autoRenew,
        maxUsersSnapshot: row.maxUsersSnapshot,
        maxStoresSnapshot: row.maxStoresSnapshot,
      }
    : null;
  const lifecycleStatus = latest
    ? getSubscriptionLifecycleState(latest)
    : (row.subscriptionTrialEndsAt && new Date(row.subscriptionTrialEndsAt) >= new Date() ? "Trial" : "Required");

  return {
    id: row.id,
    company: row.name,
    name: row.name,
    email: row.companyEmail || row.ownerEmail || "-",
    companyEmail: row.companyEmail || "",
    phone: row.phone || "",
    domain: row.domain || "-",
    address: row.address || "",
    owner: row.ownerName || "Not provisioned",
    ownerId: row.ownerId || null,
    ownerEmail: row.ownerEmail || "",
    ownerPhone: row.ownerPhone || "",
    ownerUserNo: row.ownerUserNo || "",
    ownerRoleType: row.ownerRoleType || "",
    ownerStatus: row.ownerStatus || "",
    ownerProvisioned: Boolean(row.ownerId),
    subscription: row.packageName || (lifecycleStatus === "Trial" ? "Trial" : "-"),
    subscriptionId: row.currentSubscriptionId || row.latestTransactionId || null,
    subscriptionStatus: lifecycleStatus,
    subscriptionTrialEndsAt: row.subscriptionTrialEndsAt || null,
    subscriptionAutoRenew: Boolean(row.autoRenew),
    subscriptionMaxUsers: Number(row.maxUsersSnapshot || 0) || null,
    subscriptionMaxStores: Number(row.maxStoresSnapshot || 0) || null,
    status: row.status ? "Active" : "Suspended",
    users: Number(row.users || 0),
    revenue: Number(row.revenue || 0),
    registered: shortDate(row.createdAt),
    expiry: shortDate(row.expiryDate),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

const getCompaniesCompatibilityData = async (req) => {
  const capabilities = await getCompaniesReadCapabilities();
  const { page, limit, offset } = parsePagination(req.query);
  const ownerOrder = capabilities.hasOwnerUserId
    ? `CASE WHEN owner_candidate."id" = c."ownerUserId" THEN 0 ELSE 1 END,`
    : "";
  const ownerJoin = `LEFT JOIN LATERAL (
    SELECT
      owner_candidate."id",
      owner_candidate."fullName",
      owner_candidate."email",
      owner_candidate."phone",
      owner_candidate."userNo",
      owner_candidate."roleType",
      owner_candidate."status"
    FROM "User" owner_candidate
    WHERE owner_candidate."companyId" = c."id"
    ORDER BY
      ${ownerOrder}
      CASE WHEN owner_candidate."roleType" = 'ADMIN' THEN 0 ELSE 1 END,
      owner_candidate."createdAt" ASC,
      owner_candidate."id" ASC
    LIMIT 1
  ) owner_user ON TRUE`;
  const transactionJoin = buildCompatibilityCompanyJoin(capabilities);
  const deletedFilter = capabilities.hasDeletedCompanyTable
    ? `WHERE NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )`
    : "";
  const saleJoin = capabilities.hasSaleTable
    ? `LEFT JOIN (
        SELECT "companyId", COALESCE(SUM("grandTotal"), 0)::float AS "revenue"
        FROM "Sale"
        GROUP BY "companyId"
      ) sales ON sales."companyId" = c."id"`
    : `LEFT JOIN LATERAL (SELECT 0::float AS "revenue") sales ON TRUE`;
  const { values, whereSql } = buildCompatibilityCompanyWhere(req.query, capabilities);

  const [countRows, companyRows, summaryRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS "total"
      FROM "Company" c
      ${ownerJoin}
      ${transactionJoin}
      ${whereSql}
    `, ...values),
    prisma.$queryRawUnsafe(`
      SELECT
        c."id",
        c."name",
        c."email" AS "companyEmail",
        c."phone",
        c."domain",
        c."address",
        c."status",
        c."createdAt",
        c."updatedAt",
        ${capabilities.hasCurrentSubscriptionId ? 'c."currentSubscriptionId"' : 'NULL::text AS "currentSubscriptionId"'},
        ${capabilities.hasSubscriptionTrialEndsAt ? 'c."subscriptionTrialEndsAt"' : 'NULL::timestamp AS "subscriptionTrialEndsAt"'},
        owner_user."id" AS "ownerId",
        owner_user."fullName" AS "ownerName",
        owner_user."email" AS "ownerEmail",
        owner_user."phone" AS "ownerPhone",
        owner_user."userNo" AS "ownerUserNo",
        owner_user."roleType"::text AS "ownerRoleType",
        owner_user."status"::text AS "ownerStatus",
        (SELECT COUNT(*)::int FROM "User" count_user WHERE count_user."companyId" = c."id") AS "users",
        COALESCE(sales."revenue", 0)::float AS "revenue",
        latest_tx."id" AS "latestTransactionId",
        latest_tx."packageName",
        latest_tx."status" AS "transactionStatus",
        latest_tx."subscriptionStatus",
        latest_tx."expiryDate",
        latest_tx."graceEndsAt",
        latest_tx."cancelAtPeriodEnd",
        latest_tx."autoRenew",
        latest_tx."maxUsersSnapshot",
        latest_tx."maxStoresSnapshot"
      FROM "Company" c
      ${ownerJoin}
      ${transactionJoin}
      ${saleJoin}
      ${whereSql}
      ORDER BY c."createdAt" DESC, c."id" ASC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `, ...values, limit, offset),
    prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS "total",
        SUM(CASE WHEN c."status" = TRUE THEN 1 ELSE 0 END)::int AS "active",
        SUM(CASE WHEN c."status" = FALSE THEN 1 ELSE 0 END)::int AS "suspended",
        SUM(CASE WHEN DATE_TRUNC('month', c."createdAt") = DATE_TRUNC('month', CURRENT_TIMESTAMP) THEN 1 ELSE 0 END)::int AS "newThisMonth",
        COALESCE(SUM(COALESCE(sales."revenue", 0)), 0)::float AS "totalRevenue"
      FROM "Company" c
      ${saleJoin}
      ${deletedFilter}
    `),
  ]);

  let planOptions = [];
  if (capabilities.hasTransactionTable) {
    try {
      const optionRows = await prisma.$queryRawUnsafe(`
        SELECT DISTINCT "packageName" AS "plan"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "packageName" IS NOT NULL AND TRIM("packageName") <> ''
        ORDER BY "packageName" ASC
      `);
      planOptions = optionRows.map((row) => row.plan).filter(Boolean);
    } catch (error) {
      console.error("[super-admin/companies] Compatibility plan options failed", {
        code: getDatabaseErrorCode(error) || null,
      });
    }
  }

  const total = Number(countRows?.[0]?.total || 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const summaryRow = summaryRows?.[0] || {};
  const active = Number(summaryRow.active || 0);
  const summaryTotal = Number(summaryRow.total || 0);
  const rows = companyRows.map(formatCompatibilityCompany);

  return {
    companies: rows,
    items: rows,
    summary: {
      total: summaryTotal,
      active,
      pending: 0,
      suspended: Number(summaryRow.suspended || 0),
      newThisMonth: Number(summaryRow.newThisMonth || 0),
      activeRate: summaryTotal ? Math.round((active / summaryTotal) * 1000) / 10 : 0,
      totalRevenue: Number(summaryRow.totalRevenue || 0),
    },
    filterOptions: { plans: planOptions },
    pagination: { total, page, limit, totalPages },
    compatibilityMode: true,
    warning: "Advanced company analytics are temporarily running in compatibility mode.",
  };
};

const getCompaniesEnhancedData = async (req) => {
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
      include: COMPANY_WITH_OWNER_INCLUDE,
    });
    const companyMap = new Map(foundCompanies.map((company) => [company.id, company]));
    companies = companyIds.map((id) => companyMap.get(id)).filter(Boolean);
  }

  const [latestTransactions, revenueByCompany] = await Promise.all([
    getLatestTransactionMap(companies),
    getCompanyRevenueMap(companyIds),
  ]);
  const rows = companies.map((company) => formatCompanyForSuperAdmin(company, latestTransactions, revenueByCompany));

  return {
    companies: rows,
    items: rows,
    summary,
    filterOptions: { plans: planOptions },
    pagination: { total, page, limit, totalPages },
    compatibilityMode: false,
  };
};

const getCompanies = async (req, res, next) => {
  try {
    const data = await getCompaniesEnhancedData(req);
    return res.status(200).json({
      success: true,
      message: "Companies fetched successfully",
      data,
    });
  } catch (primaryError) {
    if (primaryError?.statusCode && primaryError.statusCode < 500) {
      return next(primaryError);
    }

    console.error("[super-admin/companies] Enhanced read failed; trying compatibility mode", {
      code: getDatabaseErrorCode(primaryError) || null,
      name: primaryError?.name || null,
    });

    try {
      const data = await getCompaniesCompatibilityData(req);
      res.setHeader("X-Zensoft-Data-Mode", "compatibility");
      return res.status(200).json({
        success: true,
        message: "Companies fetched successfully in compatibility mode",
        data,
      });
    } catch (fallbackError) {
      console.error("[super-admin/companies] Compatibility read failed", {
        primaryCode: getDatabaseErrorCode(primaryError) || null,
        fallbackCode: getDatabaseErrorCode(fallbackError) || null,
        fallbackName: fallbackError?.name || null,
      });

      const diagnosticError = createHttpError(
        503,
        "Companies data is temporarily unavailable. Verify the production database migrations and restart the backend service."
      );
      diagnosticError.code = "COMPANIES_QUERY_FAILED";
      diagnosticError.expose = true;
      diagnosticError.data = {
        primaryCode: getDatabaseErrorCode(primaryError) || "UNKNOWN",
        fallbackCode: getDatabaseErrorCode(fallbackError) || "UNKNOWN",
        action: "Run npm run migrate:deploy, npm run prisma:generate, npm run verify:migrations, then restart the backend.",
      };
      diagnosticError.cause = fallbackError;
      return next(diagnosticError);
    }
  }
};

const getCompanyById = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
      include: COMPANY_WITH_OWNER_INCLUDE,
    });

    const deletedIds = await getDeletedCompanyIds();

    if (!company || deletedIds.has(company.id)) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([company]),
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
    if (!name) throw createHttpError(400, "Company name required");

    const ownerInput = getCompanyOwnerInput(body, { required: true });
    const companyEmail = normalizeEmail(body.email, "Company email");
    const companyDomain = normalizeCompanyDomain(body.domain);

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name,
          email: companyEmail,
          phone: normalizeOptionalText(body.phone),
          domain: companyDomain,
          address: normalizeOptionalText(body.address),
          status: normalizeCompanyStatus(body.status),
          subscriptionTrialEndsAt: addDays(
            new Date(),
            Math.max(0, Number(process.env.SUBSCRIPTION_TRIAL_DAYS || 14))
          ),
        },
      });

      const provisioning = await provisionCompanyOwner({
        tx,
        companyId: company.id,
        ownerInput,
        generatePasswordWhenMissing: true,
      });

      const companyWithOwner = await tx.company.findUnique({
        where: { id: company.id },
        include: COMPANY_WITH_OWNER_INCLUDE,
      });

      return { company: companyWithOwner, provisioning };
    }, { timeout: 15_000 });

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([result.company]),
      getCompanyRevenueMap([result.company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(result.company, latestTransactions, revenueByCompany);
    const provisioning = {
      owner: {
        id: result.provisioning.owner.id,
        fullName: result.provisioning.owner.fullName,
        email: result.provisioning.owner.email,
        phone: result.provisioning.owner.phone,
        userNo: result.provisioning.owner.userNo,
        roleType: result.provisioning.owner.roleType,
        status: result.provisioning.owner.status,
      },
      temporaryPassword: result.provisioning.temporaryPassword,
      passwordGenerated: result.provisioning.passwordGenerated,
      passwordChanged: result.provisioning.passwordChanged,
    };

    await writeCompanySecurityAudit({
      req,
      companyId: item.id,
      action: "Create",
      title: "Company and owner created",
      description: `Company ${item.company} and tenant admin ${provisioning.owner.email} created successfully`,
      statusCode: 201,
      metadata: {
        ownerId: provisioning.owner.id,
        ownerEmail: provisioning.owner.email,
        companyStatus: item.status,
      },
    });

    res.status(201).json({
      success: true,
      message: "Company and owner admin created successfully",
      data: { item, company: item, provisioning },
    });
  } catch (error) {
    next(mapCompanyProvisioningError(error));
  }
};

const getManagedCompany = async (client, companyId) => {
  const company = await client.company.findUnique({ where: { id: companyId } });
  const deletedRows = await client.$queryRawUnsafe(
    `SELECT "companyId" FROM "SuperAdminDeletedCompany" WHERE "companyId" = $1 LIMIT 1`,
    companyId
  );

  if (!company || deletedRows.length) {
    throw createHttpError(404, "Company not found");
  }

  return company;
};

const revokeCompanySessions = async (tx, companyId) => {
  return tx.user.updateMany({
    where: { companyId },
    data: { authVersion: { increment: 1 } },
  });
};

const writeCompanySecurityAudit = async ({
  req,
  companyId,
  action,
  title,
  description,
  metadata = {},
  statusCode = 200,
}) => {
  await Promise.all([
    createActivityLog(
      req,
      "Super Admin Company",
      action,
      title,
      description
    ),
    createAuditLog({
      req,
      companyId,
      module: "Super Admin Company",
      action,
      status: "SUCCESS",
      statusCode,
      entityType: "company",
      entityId: companyId,
      description,
      metadata,
      trackingKind: "data",
      requiredForSecurity: true,
    }),
  ]);
};

const formatOwnerProvisioning = (provisioning) => provisioning
  ? {
      owner: {
        id: provisioning.owner.id,
        fullName: provisioning.owner.fullName,
        email: provisioning.owner.email,
        phone: provisioning.owner.phone,
        userNo: provisioning.owner.userNo,
        roleType: provisioning.owner.roleType,
        status: provisioning.owner.status,
      },
      temporaryPassword: provisioning.temporaryPassword,
      passwordGenerated: provisioning.passwordGenerated,
      passwordChanged: provisioning.passwordChanged,
      sessionRevoked: Boolean(provisioning.sessionRevoked),
    }
  : null;

const updateCompany = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const body = req.body || {};
    const existing = await getManagedCompany(prisma, req.params.id);

    const data = {};
    if (body.name !== undefined || body.company !== undefined) {
      data.name = String(body.name ?? body.company).trim();
      if (!data.name) throw createHttpError(400, "Company name required");
    }
    if (body.email !== undefined) data.email = normalizeEmail(body.email, "Company email");
    if (body.phone !== undefined) data.phone = normalizeOptionalText(body.phone);
    if (body.domain !== undefined) data.domain = normalizeCompanyDomain(body.domain);
    if (body.address !== undefined) data.address = normalizeOptionalText(body.address);
    if (body.status !== undefined) data.status = normalizeCompanyStatus(body.status);

    const ownerInput = getCompanyOwnerInput(body);
    if (Object.keys(data).length === 0 && !ownerInput.hasInput) {
      throw createHttpError(400, "No update data provided");
    }

    const result = await prisma.$transaction(async (tx) => {
      let existingOwner = await findCompanyOwner(
        tx,
        req.params.id,
        existing.ownerUserId
      );

      let provisioning = null;
      if (ownerInput.hasInput) {
        if (!existingOwner && (!ownerInput.fullName || !ownerInput.email)) {
          throw createHttpError(
            400,
            "Owner full name and email are required because this company has no admin account"
          );
        }
        provisioning = await provisionCompanyOwner({
          tx,
          companyId: req.params.id,
          ownerInput,
          existingOwner,
          generatePasswordWhenMissing: !existingOwner,
        });
        existingOwner = provisioning.owner;
      }

      const lifecycleChanged =
        data.status !== undefined && data.status !== existing.status;

      if (Object.keys(data).length) {
        await tx.company.update({
          where: { id: req.params.id },
          data,
        });
      }

      if (lifecycleChanged) {
        await revokeCompanySessions(tx, req.params.id);
      }

      if (data.name && data.name !== existing.name) {
        await tx.$executeRawUnsafe(
          `UPDATE "SuperAdminPurchaseTransaction" SET "companyName" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "companyId" = $2`,
          data.name,
          req.params.id
        );
      }

      const company = await tx.company.findUnique({
        where: { id: req.params.id },
        include: COMPANY_WITH_OWNER_INCLUDE,
      });
      return { company, provisioning, lifecycleChanged };
    }, { timeout: 15_000 });

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([result.company]),
      getCompanyRevenueMap([result.company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(result.company, latestTransactions, revenueByCompany);
    const provisioning = formatOwnerProvisioning(result.provisioning);

    if (result.lifecycleChanged) {
      await writeCompanySecurityAudit({
        req,
        companyId: item.id,
        action: item.status === "Active" ? "Reactivate" : "Suspend",
        title: `Company ${item.status.toLowerCase()}`,
        description: `Company ${item.company} was ${item.status.toLowerCase()} and all existing tenant sessions were revoked`,
        metadata: { status: item.status, sessionsRevoked: true },
      });
    }

    if (provisioning) {
      await writeCompanySecurityAudit({
        req,
        companyId: item.id,
        action: "Owner Update",
        title: "Company owner updated",
        description: `Designated owner details for ${item.company} were updated`,
        metadata: {
          ownerId: provisioning.owner.id,
          ownerEmail: provisioning.owner.email,
          passwordChanged: Boolean(provisioning.passwordChanged),
          sessionsRevoked: Boolean(provisioning.sessionRevoked),
        },
      });
    }

    if (!result.lifecycleChanged && !provisioning) {
      await createActivityLog(
        req,
        "Super Admin Company",
        "Update",
        "Company updated",
        `Company ${item.company} updated successfully`
      );
    }

    res.status(200).json({
      success: true,
      message: provisioning
        ? "Company and owner admin updated successfully"
        : "Company updated successfully",
      data: { item, company: item, provisioning },
    });
  } catch (error) {
    next(mapCompanyProvisioningError(error));
  }
};

const updateCompanyLifecycle = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const action = String(req.body?.action || req.body?.status || "")
      .trim()
      .toLowerCase();
    if (!["suspend", "suspended", "inactive", "reactivate", "active"].includes(action)) {
      throw createHttpError(400, "action must be suspend or reactivate");
    }
    const desiredStatus = ["reactivate", "active"].includes(action);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await getManagedCompany(tx, req.params.id);
      if (existing.status === desiredStatus) {
        const company = await tx.company.findUnique({
          where: { id: req.params.id },
          include: COMPANY_WITH_OWNER_INCLUDE,
        });
        return { company, changed: false };
      }

      await tx.company.update({
        where: { id: req.params.id },
        data: { status: desiredStatus },
      });
      await revokeCompanySessions(tx, req.params.id);

      const company = await tx.company.findUnique({
        where: { id: req.params.id },
        include: COMPANY_WITH_OWNER_INCLUDE,
      });
      return { company, changed: true };
    }, { timeout: 15_000 });

    const [latestTransactions, revenueByCompany] = await Promise.all([
      getLatestTransactionMap([result.company]),
      getCompanyRevenueMap([result.company.id]),
    ]);
    const item = formatCompanyForSuperAdmin(result.company, latestTransactions, revenueByCompany);

    if (result.changed) {
      await writeCompanySecurityAudit({
        req,
        companyId: item.id,
        action: desiredStatus ? "Reactivate" : "Suspend",
        title: desiredStatus ? "Company reactivated" : "Company suspended",
        description: `Company ${item.company} was ${desiredStatus ? "reactivated" : "suspended"}; all previous tenant sessions were revoked`,
        metadata: { status: item.status, sessionsRevoked: true },
      });
    }

    res.status(200).json({
      success: true,
      message: result.changed
        ? `Company ${desiredStatus ? "reactivated" : "suspended"} successfully`
        : `Company is already ${desiredStatus ? "active" : "suspended"}`,
      data: { item, company: item, changed: result.changed },
    });
  } catch (error) {
    next(error);
  }
};

const resetCompanyOwnerPassword = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const requestedPassword = String(
      req.body?.password ?? req.body?.ownerPassword ?? ""
    );

    const result = await prisma.$transaction(async (tx) => {
      const company = await getManagedCompany(tx, req.params.id);
      const owner = await findCompanyOwner(
        tx,
        req.params.id,
        company.ownerUserId
      );
      if (!owner) throw createHttpError(404, "Company owner account not found");

      const policy = await getSecurityPolicy(req.params.id, tx);
      const plainPassword = requestedPassword || generateTemporaryPassword(policy.minimumPasswordLength);
      const passwordError = validatePasswordAgainstPolicy(plainPassword, policy);
      if (passwordError) throw createHttpError(400, passwordError);
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      const updatedOwner = await tx.user.update({
        where: { id: owner.id },
        data: {
          password: hashedPassword,
          authVersion: { increment: 1 },
        },
        select: COMPANY_OWNER_SELECT,
      });

      return {
        company,
        owner: updatedOwner,
        temporaryPassword: plainPassword,
        passwordGenerated: !requestedPassword,
      };
    }, { timeout: 15_000 });

    await writeCompanySecurityAudit({
      req,
      companyId: result.company.id,
      action: "Owner Password Reset",
      title: "Owner password reset",
      description: `Owner password for ${result.company.name} was reset and all owner sessions were revoked`,
      metadata: { ownerId: result.owner.id, ownerEmail: result.owner.email, sessionsRevoked: true },
    });

    res.status(200).json({
      success: true,
      message: "Owner password reset successfully",
      data: {
        provisioning: {
          owner: result.owner,
          temporaryPassword: result.temporaryPassword,
          passwordGenerated: result.passwordGenerated,
          passwordChanged: true,
          sessionRevoked: true,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const transferCompanyOwnership = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const body = req.body || {};
    const targetUserId = normalizeOptionalText(body.targetUserId);
    const requestedEmail = normalizeEmail(
      body.newOwnerEmail ?? body.ownerEmail ?? "",
      "New owner email",
      !targetUserId
    );

    const result = await prisma.$transaction(async (tx) => {
      const company = await getManagedCompany(tx, req.params.id);
      const currentOwner = await findCompanyOwner(
        tx,
        req.params.id,
        company.ownerUserId
      );

      let targetUser = null;
      if (targetUserId) {
        targetUser = await tx.user.findUnique({
          where: { id: targetUserId },
          select: COMPANY_OWNER_SELECT,
        });
        if (!targetUser || targetUser.companyId !== req.params.id) {
          throw createHttpError(404, "Target user was not found in this company");
        }
      } else if (requestedEmail) {
        targetUser = await tx.user.findUnique({
          where: { email: requestedEmail },
          select: COMPANY_OWNER_SELECT,
        });
        if (targetUser && targetUser.companyId !== req.params.id) {
          throw createHttpError(409, "New owner email belongs to another company");
        }
      }

      if (targetUser?.id === currentOwner?.id) {
        throw createHttpError(400, "This user is already the company owner");
      }
      if (targetUser && targetUser.status !== "ACTIVE") {
        throw createHttpError(409, "The new owner account must be active");
      }

      const transferBody = {
        ownerEmail: targetUser?.email || requestedEmail,
      };
      const transferName = normalizeOptionalText(body.newOwnerName ?? body.ownerName);
      const transferPhone = normalizeOptionalText(body.newOwnerPhone ?? body.ownerPhone);
      const transferPassword = String(body.newOwnerPassword ?? body.ownerPassword ?? "");
      if (transferName) transferBody.ownerName = transferName;
      if (transferPhone) transferBody.ownerPhone = transferPhone;
      if (transferPassword) transferBody.ownerPassword = transferPassword;

      const transferInput = getCompanyOwnerInput(transferBody, { required: !targetUser });

      const provisioning = await provisionCompanyOwner({
        tx,
        companyId: req.params.id,
        ownerInput: transferInput,
        existingOwner: targetUser,
        generatePasswordWhenMissing: !targetUser,
      });

      const sessionIds = [currentOwner?.id, provisioning.owner.id].filter(Boolean);
      if (sessionIds.length) {
        await tx.user.updateMany({
          where: { id: { in: sessionIds } },
          data: { authVersion: { increment: 1 } },
        });
      }

      return {
        company,
        previousOwner: currentOwner,
        provisioning: {
          ...provisioning,
          sessionRevoked: true,
        },
      };
    }, { timeout: 15_000 });

    const provisioning = formatOwnerProvisioning(result.provisioning);
    await writeCompanySecurityAudit({
      req,
      companyId: result.company.id,
      action: "Transfer Ownership",
      title: "Company ownership transferred",
      description: `Ownership of ${result.company.name} was transferred from ${result.previousOwner?.email || "unassigned"} to ${provisioning.owner.email}`,
      metadata: {
        previousOwnerId: result.previousOwner?.id || null,
        newOwnerId: provisioning.owner.id,
        sessionsRevoked: true,
      },
    });

    res.status(200).json({
      success: true,
      message: "Company ownership transferred successfully",
      data: { provisioning },
    });
  } catch (error) {
    next(mapCompanyProvisioningError(error));
  }
};

const deleteCompany = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();

    const existing = await prisma.$transaction(async (tx) => {
      const company = await getManagedCompany(tx, req.params.id);
      await tx.company.update({
        where: { id: req.params.id },
        data: { status: false },
      });
      await revokeCompanySessions(tx, req.params.id);
      await tx.$executeRawUnsafe(
        `INSERT INTO "SuperAdminDeletedCompany" ("companyId", "deletedById") VALUES ($1, $2)
         ON CONFLICT ("companyId") DO UPDATE SET "deletedById" = EXCLUDED."deletedById", "deletedAt" = CURRENT_TIMESTAMP`,
        req.params.id,
        req.user?.id || null
      );
      return company;
    }, { timeout: 15_000 });

    await writeCompanySecurityAudit({
      req,
      companyId: existing.id,
      action: "Archive",
      title: "Company archived",
      description: `Company ${existing.name} was archived; tenant data was preserved and all sessions were revoked`,
      metadata: { archived: true, sessionsRevoked: true, dataPreserved: true },
    });

    res.status(200).json({
      success: true,
      message: "Company archived successfully",
    });
  } catch (error) {
    next(error);
  }
};

const subscriptionLifecycleSql = (alias = "t") => `CASE
  WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) IN ('cancelled', 'canceled') THEN 'Cancelled'
  WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) = 'superseded' THEN 'Superseded'
  WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) = 'renewed' THEN 'Renewed'
  WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) IN ('pending', 'renewal due', 'failed', 'refunded')
    THEN CASE
      WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) = 'renewal due' THEN 'Renewal Due'
      ELSE INITCAP(LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')))
    END
  WHEN ${alias}."expiryDate" IS NULL THEN 'Active'
  WHEN ${alias}."expiryDate" >= CURRENT_TIMESTAMP THEN 'Active'
  WHEN ${alias}."cancelAtPeriodEnd" = FALSE
    AND COALESCE(${alias}."graceEndsAt", ${alias}."expiryDate") >= CURRENT_TIMESTAMP THEN 'Grace'
  WHEN ${alias}."cancelAtPeriodEnd" = TRUE THEN 'Cancelled'
  ELSE 'Expired'
END`;

const buildSubscriptionWhere = (query = {}) => {
  const values = [];
  const clauses = [`NOT EXISTS (
    SELECT 1 FROM "SuperAdminDeletedCompany" deleted
    WHERE deleted."companyId" = t."companyId"
  )`];
  const { search, status, lifecycleStatus, plan, currency, paymentMethod, startDate, endDate } = query;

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

  if (lifecycleStatus && lifecycleStatus !== "all") {
    values.push(String(lifecycleStatus).trim());
    clauses.push(`LOWER(${subscriptionLifecycleSql("t")}) = LOWER($${values.length})`);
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
  const lifecycleExpression = subscriptionLifecycleSql("t");
  const [currentRows, historicalRows, currencyRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS "total",
        SUM(CASE WHEN lifecycle."state" = 'Active' THEN 1 ELSE 0 END)::int AS "active",
        SUM(CASE WHEN lifecycle."state" = 'Grace' THEN 1 ELSE 0 END)::int AS "grace",
        SUM(CASE
          WHEN lifecycle."state" = 'Active'
            AND lifecycle."expiryDate" IS NOT NULL
            AND lifecycle."expiryDate" <= NOW() + INTERVAL '30 days'
          THEN 1 ELSE 0
        END)::int AS "expiringSoon"
      FROM (
        SELECT t."expiryDate", ${lifecycleExpression} AS "state"
        FROM "Company" company_row
        JOIN "SuperAdminPurchaseTransaction" t
          ON t."id" = company_row."currentSubscriptionId"
        LEFT JOIN "SuperAdminDeletedCompany" deleted
          ON deleted."companyId" = company_row."id"
        WHERE deleted."companyId" IS NULL
      ) lifecycle
    `),
    prisma.$queryRawUnsafe(`
      SELECT
        SUM(CASE WHEN lifecycle."state" = 'Expired' THEN 1 ELSE 0 END)::int AS "expired",
        SUM(CASE WHEN lifecycle."state" = 'Renewal Due' THEN 1 ELSE 0 END)::int AS "renewalDue"
      FROM (
        SELECT ${lifecycleExpression} AS "state"
        FROM "SuperAdminPurchaseTransaction" t
        WHERE NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      ) lifecycle
    `),
    prisma.$queryRawUnsafe(`
      SELECT
        UPPER(COALESCE(NULLIF(TRIM("currency"), ''), 'USD')) AS "currency",
        COALESCE(SUM(CASE WHEN LOWER("status") IN ('paid', 'active') THEN "amount" ELSE 0 END), 0)::float AS "amount",
        COALESCE(SUM(CASE WHEN LOWER("status") IN ('paid', 'active') AND "purchaseDate" >= $1 AND "purchaseDate" < $2 THEN "amount" ELSE 0 END), 0)::float AS "monthlyAmount",
        COUNT(*)::int AS "count"
      FROM "SuperAdminPurchaseTransaction" t
      WHERE NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = t."companyId"
      )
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
  const currentSummary = currentRows[0] || {};
  const historicalSummary = historicalRows[0] || {};
  const total = Number(currentSummary.total || 0);
  const active = Number(currentSummary.active || 0);
  const grace = Number(currentSummary.grace || 0);
  const transactionTotal = totals.reduce((sum, item) => sum + item.count, 0);

  return {
    total,
    transactionTotal,
    active,
    grace,
    expired: Number(historicalSummary.expired || 0),
    renewalDue: Number(historicalSummary.renewalDue || 0),
    expiringSoon: Number(currentSummary.expiringSoon || 0),
    activeRate: total ? Math.round(((active + grace) / total) * 1000) / 10 : 0,
    currency: primary.currency,
    revenue: primary.amount,
    monthlyRevenue: primary.monthlyAmount,
    revenueByCurrency: totals.map(({ currency, amount, count }) => ({ currency, amount, count })),
    monthlyRevenueByCurrency: totals.map(({ currency, monthlyAmount, count }) => ({ currency, amount: monthlyAmount, count })),
  };
};

const getSubscriptionFilterOptions = async () => {
  const [plans, currencies, methods] = await Promise.all([
    prisma.$queryRawUnsafe(`SELECT DISTINCT t."packageName" AS "value" FROM "SuperAdminPurchaseTransaction" t WHERE TRIM(t."packageName") <> '' AND NOT EXISTS (SELECT 1 FROM "SuperAdminDeletedCompany" deleted WHERE deleted."companyId" = t."companyId") ORDER BY t."packageName" ASC`),
    prisma.$queryRawUnsafe(`SELECT DISTINCT UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) AS "value" FROM "SuperAdminPurchaseTransaction" t WHERE NOT EXISTS (SELECT 1 FROM "SuperAdminDeletedCompany" deleted WHERE deleted."companyId" = t."companyId") ORDER BY "value" ASC`),
    prisma.$queryRawUnsafe(`SELECT DISTINCT t."paymentMethod" AS "value" FROM "SuperAdminPurchaseTransaction" t WHERE t."paymentMethod" IS NOT NULL AND TRIM(t."paymentMethod") <> '' AND NOT EXISTS (SELECT 1 FROM "SuperAdminDeletedCompany" deleted WHERE deleted."companyId" = t."companyId") ORDER BY t."paymentMethod" ASC`),
  ]);
  return {
    plans: plans.map((row) => row.value).filter(Boolean),
    currencies: currencies.map((row) => normalizeCurrency(row.value)).filter(Boolean),
    paymentMethods: methods.map((row) => row.value).filter(Boolean),
    lifecycleStatuses: ["Active", "Grace", "Expired", "Pending", "Renewal Due", "Cancelled", "Renewed", "Superseded"],
  };
};

const getSubscriptionTiers = async (primaryCurrency) => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      t."packageName" AS "name",
      UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) AS "currency",
      COUNT(*)::int AS "count",
      COALESCE(SUM(CASE WHEN LOWER(t."status") IN ('paid', 'active') THEN t."amount" ELSE 0 END), 0)::float AS "amount"
    FROM "Company" company_row
    JOIN "SuperAdminPurchaseTransaction" t
      ON t."id" = company_row."currentSubscriptionId"
    LEFT JOIN "SuperAdminDeletedCompany" deleted
      ON deleted."companyId" = company_row."id"
    WHERE deleted."companyId" IS NULL
    GROUP BY t."packageName", UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD'))
    ORDER BY t."packageName" ASC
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
    const lifecycleExpression = subscriptionLifecycleSql("t");
    const expiredEligibilityExpression = `(
      company_config."currentSubscriptionId" = t."id"
      OR (
        company_config."currentSubscriptionId" IS NULL
        AND t."id" = (
          SELECT latest."id"
          FROM "SuperAdminPurchaseTransaction" latest
          WHERE latest."companyId" = t."companyId"
            AND ${subscriptionLifecycleSql("latest")} = 'Expired'
            AND NOT EXISTS (
              SELECT 1 FROM "SuperAdminDeletedCompany" latest_deleted
              WHERE latest_deleted."companyId" = latest."companyId"
            )
          ORDER BY COALESCE(latest."expiryDate", latest."purchaseDate", latest."createdAt") DESC,
                   latest."createdAt" DESC,
                   latest."id" ASC
          LIMIT 1
        )
      )
    )`;

    const [countRows, rawRows, summary, filterOptions, referenceOptions] = await Promise.all([
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "total" FROM "SuperAdminPurchaseTransaction" t ${whereSql}`, ...values),
      prisma.$queryRawUnsafe(`
        SELECT
          t.*,
          COALESCE(company_config."name", t."companyName") AS "resolvedCompanyName",
          COALESCE(package_config."packageName", t."packageName") AS "resolvedPackageName",
          COALESCE(NULLIF(TRIM(t."billingCycle"), ''), package_config."billingCycle", 'Monthly') AS "resolvedBillingCycle",
          (company_config."currentSubscriptionId" = t."id") AS "isCurrent",
          (
            (
              company_config."currentSubscriptionId" = t."id"
              AND ${lifecycleExpression} IN ('Active', 'Grace')
            )
            OR (
              ${lifecycleExpression} = 'Expired'
              AND ${expiredEligibilityExpression}
            )
          ) AS "canRenew",
          (
            LOWER(COALESCE(t."status", '')) IN ('paid', 'active')
            AND (
              ${lifecycleExpression} IN ('Pending', 'Renewal Due')
              OR (
                ${lifecycleExpression} = 'Expired'
                AND ${expiredEligibilityExpression}
              )
            )
          ) AS "canActivate"
        FROM "SuperAdminPurchaseTransaction" t
        LEFT JOIN "Company" company_config ON company_config."id" = t."companyId"
        LEFT JOIN "SuperAdminPackage" package_config ON package_config."id" = t."packageId"
        ${whereSql}
        ORDER BY t."purchaseDate" DESC, t."createdAt" DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
      `, ...values, limit, offset),
      getSubscriptionCurrencySummary(),
      getSubscriptionFilterOptions(),
      getTransactionReferenceOptions(),
    ]);

    const total = Number(countRows?.[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const subscriptions = rawRows.map((row) => ({
      id: row.id,
      transactionNo: row.transactionNo,
      companyId: row.companyId,
      packageId: row.packageId,
      company: row.resolvedCompanyName || row.companyName,
      companyName: row.resolvedCompanyName || row.companyName,
      subscription: row.resolvedPackageName || row.packageName,
      packageName: row.resolvedPackageName || row.packageName,
      price: Number(row.amount || 0),
      amount: Number(row.amount || 0),
      currency: normalizeCurrency(row.currency),
      billing: row.resolvedBillingCycle || row.billingCycle || "Monthly",
      billingCycle: row.resolvedBillingCycle || row.billingCycle || "Monthly",
      status: row.status,
      lifecycleStatus: getSubscriptionLifecycleState(row),
      subscriptionStatus: row.subscriptionStatus,
      isCurrent: Boolean(row.isCurrent),
      canRenew: Boolean(row.canRenew),
      canActivate: Boolean(row.canActivate),
      paymentMethod: row.paymentMethod || "-",
      startDate: shortDate(row.purchaseDate),
      purchaseDate: row.purchaseDate,
      renewalDate: shortDate(row.expiryDate),
      expiryDate: row.expiryDate,
      autoRenew: row.autoRenew ? "Yes" : "No",
      autoRenewEnabled: Boolean(row.autoRenew),
      cancelAtPeriodEnd: Boolean(row.cancelAtPeriodEnd),
      activatedAt: row.activatedAt,
      graceEndsAt: row.graceEndsAt,
      cancelledAt: row.cancelledAt,
      renewedFromId: row.renewedFromId,
      maxUsers: Number(row.maxUsersSnapshot || 1),
      maxStores: Number(row.maxStoresSnapshot || 1),
      features: row.featuresSnapshot || "",
      note: row.note || "",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));

    const [tiers, monthlyRevenueRows, trendRows] = await Promise.all([
      getSubscriptionTiers(summary.currency),
      getMonthlyTransactionMetrics(months6, summary.currency),
      prisma.$queryRawUnsafe(
        `SELECT
          TO_CHAR(DATE_TRUNC('month', transaction_row."purchaseDate"), 'YYYY-MM') AS "monthKey",
          COALESCE(package_ref."packageName", transaction_row."packageName") AS "packageName",
          COUNT(*)::int AS "count"
        FROM "SuperAdminPurchaseTransaction" transaction_row
        LEFT JOIN "SuperAdminPackage" package_ref ON package_ref."id" = transaction_row."packageId"
        WHERE transaction_row."purchaseDate" >= $1
          AND NOT EXISTS (
            SELECT 1 FROM "SuperAdminDeletedCompany" deleted
            WHERE deleted."companyId" = transaction_row."companyId"
          )
        GROUP BY DATE_TRUNC('month', transaction_row."purchaseDate"), COALESCE(package_ref."packageName", transaction_row."packageName")
        ORDER BY DATE_TRUNC('month', transaction_row."purchaseDate") ASC`,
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
        referenceOptions,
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

const activateSubscription = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const activated = await prisma.$transaction(async (tx) =>
      activateSubscriptionRecord(tx, req.params.id, {
        periodStart: req.body?.periodStart || new Date(),
        expiryDate: req.body?.expiryDate || null,
      })
    );

    const access = await getCompanySubscriptionAccess(activated.companyId);
    await writeSubscriptionSecurityAudit({
      req,
      companyId: activated.companyId,
      subscriptionId: activated.id,
      action: "Activate",
      title: "Subscription activated",
      description: `Subscription ${activated.transactionNo} for ${activated.companyName} was activated`,
      metadata: {
        packageId: activated.packageId,
        expiryDate: activated.expiryDate,
        autoRenew: Boolean(activated.autoRenew),
      },
    });

    res.status(200).json({
      success: true,
      message: "Subscription activated successfully",
      data: {
        item: {
          ...formatRow(activated),
          lifecycleStatus: getSubscriptionLifecycleState(activated),
        },
        access,
      },
    });
  } catch (error) {
    next(error);
  }
};

const assertSubscriptionCanRenew = async (client, source, now = new Date()) => {
  if (!source?.companyId || !source?.packageId) {
    throw createHttpError(400, "Subscription company and package relations are required for renewal");
  }
  if (source.companyArchived) {
    throw createHttpError(409, "Archived companies cannot renew subscriptions");
  }

  const lifecycleStatus = getSubscriptionLifecycleState(source, now);
  if (source.currentSubscriptionId) {
    if (source.currentSubscriptionId !== source.id) {
      throw createHttpError(409, "Only the current company subscription can be renewed");
    }
    if (!["Active", "Grace", "Expired"].includes(lifecycleStatus)) {
      throw createHttpError(409, `A ${lifecycleStatus} subscription cannot be renewed`);
    }
    return lifecycleStatus;
  }

  if (lifecycleStatus !== "Expired") {
    throw createHttpError(409, "Only the latest expired subscription can be renewed when no current plan exists");
  }

  if (!(await isLatestExpiredSubscription(client, source))) {
    throw createHttpError(409, "Only the latest expired company subscription can be renewed");
  }
  return lifecycleStatus;
};

const renewSubscription = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const paymentStatus = String(req.body?.status || "Paid").trim();
    if (!["paid", "active"].includes(paymentStatus.toLowerCase())) {
      throw createHttpError(400, "Renewal payment status must be Paid");
    }

    const requestedTransactionNo = normalizeTransactionNo(req.body?.transactionNo);
    const renewalResult = await prisma.$transaction(async (tx) => {
      const referenceRows = await tx.$queryRawUnsafe(`
        SELECT "companyId"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "id" = $1
        LIMIT 1
      `, req.params.id);
      if (!referenceRows.length) throw createHttpError(404, "Subscription not found");

      await tx.$queryRawUnsafe(`
        SELECT "id"
        FROM "Company"
        WHERE "id" = $1
        LIMIT 1
        FOR UPDATE
      `, referenceRows[0].companyId);
      await tx.$queryRawUnsafe(`
        SELECT "id"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "id" = $1
        LIMIT 1
        FOR UPDATE
      `, req.params.id);

      const source = await fetchSubscriptionRecord(tx, req.params.id);
      if (!source) throw createHttpError(404, "Subscription not found");
      const now = new Date();
      await assertSubscriptionCanRenew(tx, source, now);

      const previousExpiry = source.expiryDate ? new Date(source.expiryDate) : null;
      const periodStart = previousExpiry && !Number.isNaN(previousExpiry.getTime()) && previousExpiry > now
        ? previousExpiry
        : now;
      const billingCycle = normalizeBillingCycle(req.body?.billingCycle, source.billingCycle || source.packageBillingCycle);
      const expiryDate = req.body?.expiryDate
        ? new Date(req.body.expiryDate)
        : addBillingPeriod(periodStart, billingCycle);
      if (expiryDate && Number.isNaN(expiryDate.getTime())) {
        throw createHttpError(400, "expiryDate must be a valid date");
      }
      const gracePeriodDays = Math.max(0, Math.min(90, Number(source.packageGracePeriodDays || 0)));
      const graceEndsAt = expiryDate ? addDays(expiryDate, gracePeriodDays) : null;
      const amount = req.body?.amount === undefined ? Number(source.amount || 0) : toNumber(req.body.amount);
      if (amount < 0) throw createHttpError(400, "amount cannot be negative");
      const autoRenew = req.body?.autoRenew === undefined
        ? Boolean(source.autoRenew)
        : parseBoolean(req.body.autoRenew);

      const openRenewals = await tx.$queryRawUnsafe(
        `SELECT *
         FROM "SuperAdminPurchaseTransaction"
         WHERE "renewedFromId" = $1
           AND LOWER("subscriptionStatus") IN ('renewal due', 'pending', 'active')
         ORDER BY "createdAt" DESC, "id" ASC
         LIMIT 1
         FOR UPDATE`,
        source.id
      );
      const openRenewal = openRenewals[0] || null;
      if (openRenewal && String(openRenewal.subscriptionStatus || "").toLowerCase() === "active") {
        throw createHttpError(409, "This subscription has already been renewed");
      }

      const id = openRenewal?.id || randomUUID();
      const transactionNo = requestedTransactionNo
        || openRenewal?.transactionNo
        || `TXN-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const note = normalizeOptionalText(req.body?.note) || `Renewal of ${source.transactionNo}`;
      const maxUsersSnapshot = Math.max(1, Number(source.packageMaxUsers || source.maxUsersSnapshot || 1));
      const maxStoresSnapshot = Math.max(1, Number(source.packageMaxStores || source.maxStoresSnapshot || 1));
      const featuresSnapshot = source.packageFeatures || source.featuresSnapshot || null;
      const paymentMethod = req.body?.paymentMethod || source.paymentMethod || "Card";
      const currency = normalizeCurrency(req.body?.currency || source.currency);

      if (openRenewal) {
        await tx.$executeRawUnsafe(`
          UPDATE "SuperAdminPurchaseTransaction"
          SET "transactionNo" = $1, "companyId" = $2, "packageId" = $3,
              "companyName" = $4, "packageName" = $5, "billingCycle" = $6,
              "autoRenew" = $7, "subscriptionStatus" = 'Pending', "activatedAt" = NULL,
              "cancelAtPeriodEnd" = FALSE, "cancelledAt" = NULL, "graceEndsAt" = $8,
              "maxUsersSnapshot" = $9, "maxStoresSnapshot" = $10, "featuresSnapshot" = $11,
              "paymentMethod" = $12, "amount" = $13, "currency" = $14, "status" = $15,
              "purchaseDate" = $16, "expiryDate" = $17, "note" = $18,
              "updatedById" = $19, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = $20
        `,
          transactionNo,
          source.companyId,
          source.packageId,
          source.companyName,
          source.resolvedPackageName || source.packageName,
          billingCycle,
          autoRenew,
          graceEndsAt,
          maxUsersSnapshot,
          maxStoresSnapshot,
          featuresSnapshot,
          paymentMethod,
          amount,
          currency,
          paymentStatus,
          periodStart,
          expiryDate,
          note,
          req.user?.id || null,
          id
        );
      } else {
        await tx.$executeRawUnsafe(`
          INSERT INTO "SuperAdminPurchaseTransaction" (
            "id", "transactionNo", "companyId", "packageId", "companyName", "packageName",
            "billingCycle", "autoRenew", "subscriptionStatus", "activatedAt", "cancelAtPeriodEnd",
            "graceEndsAt", "maxUsersSnapshot", "maxStoresSnapshot", "featuresSnapshot", "renewedFromId",
            "paymentMethod", "amount", "currency", "status", "purchaseDate", "expiryDate", "note", "updatedById"
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,'Pending',NULL,FALSE,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21
          )
        `,
          id,
          transactionNo,
          source.companyId,
          source.packageId,
          source.companyName,
          source.resolvedPackageName || source.packageName,
          billingCycle,
          autoRenew,
          graceEndsAt,
          maxUsersSnapshot,
          maxStoresSnapshot,
          featuresSnapshot,
          source.id,
          paymentMethod,
          amount,
          currency,
          paymentStatus,
          periodStart,
          expiryDate,
          note,
          req.user?.id || null
        );
      }

      await activateSubscriptionRecord(tx, id, { periodStart, expiryDate });
      await tx.$executeRawUnsafe(
        `UPDATE "SuperAdminPurchaseTransaction"
         SET "subscriptionStatus" = 'Renewed', "updatedAt" = CURRENT_TIMESTAMP
         WHERE "id" = $1`,
        source.id
      );

      return {
        source,
        renewed: await fetchSubscriptionRecord(tx, id),
        amount,
      };
    }, { timeout: 15_000 });

    const { source, renewed, amount } = renewalResult;
    const access = await getCompanySubscriptionAccess(renewed.companyId);
    await writeSubscriptionSecurityAudit({
      req,
      companyId: renewed.companyId,
      subscriptionId: renewed.id,
      action: "Renew",
      title: "Subscription renewed",
      description: `Subscription ${source.transactionNo} was renewed as ${renewed.transactionNo}`,
      statusCode: 201,
      metadata: {
        renewedFromId: source.id,
        packageId: renewed.packageId,
        expiryDate: renewed.expiryDate,
        amount,
        currency: normalizeCurrency(renewed.currency),
      },
    });

    res.status(201).json({
      success: true,
      message: "Subscription renewed successfully",
      data: {
        item: {
          ...formatRow(renewed),
          lifecycleStatus: getSubscriptionLifecycleState(renewed),
        },
        access,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({ success: false, message: "Transaction number or open renewal already exists" });
    }
    next(error);
  }
};

const cancelSubscription = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const immediate = req.body?.immediate === undefined ? false : parseBoolean(req.body.immediate);

    const cancellation = await prisma.$transaction(async (tx) => {
      const referenceRows = await tx.$queryRawUnsafe(`
        SELECT "companyId"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "id" = $1
        LIMIT 1
      `, req.params.id);
      if (!referenceRows.length) throw createHttpError(404, "Subscription not found");

      await tx.$queryRawUnsafe(`
        SELECT "id"
        FROM "Company"
        WHERE "id" = $1
        LIMIT 1
        FOR UPDATE
      `, referenceRows[0].companyId);
      await tx.$queryRawUnsafe(`
        SELECT "id"
        FROM "SuperAdminPurchaseTransaction"
        WHERE "id" = $1
        LIMIT 1
        FOR UPDATE
      `, req.params.id);

      const existing = await fetchSubscriptionRecord(tx, req.params.id);
      if (!existing) throw createHttpError(404, "Subscription not found");
      if (!existing.companyId) throw createHttpError(400, "Subscription company is unavailable");
      if (existing.currentSubscriptionId !== existing.id) {
        throw createHttpError(409, "Only the current company subscription can be cancelled");
      }

      const lifecycleStatus = getSubscriptionLifecycleState(existing);
      if (!["Active", "Grace", "Expired"].includes(lifecycleStatus)) {
        throw createHttpError(409, `A ${lifecycleStatus} subscription cannot be cancelled`);
      }
      if (!immediate && !["Active", "Grace"].includes(lifecycleStatus)) {
        throw createHttpError(409, "An expired subscription must be cancelled immediately or renewed");
      }
      if (!immediate && !existing.expiryDate) {
        throw createHttpError(400, "Lifetime subscriptions must be cancelled immediately");
      }

      const now = new Date();
      let sessionsRevoked = 0;
      if (immediate) {
        await tx.$executeRawUnsafe(`
          UPDATE "SuperAdminPurchaseTransaction"
          SET "subscriptionStatus" = 'Cancelled', "autoRenew" = FALSE,
              "cancelAtPeriodEnd" = FALSE, "cancelledAt" = $1,
              "expiryDate" = $1, "graceEndsAt" = $1, "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = $2
        `, now, existing.id);
        const cleared = await tx.company.updateMany({
          where: { id: existing.companyId, currentSubscriptionId: existing.id },
          data: { currentSubscriptionId: null },
        });
        if (Number(cleared.count || 0) > 0) {
          const revoked = await revokeCompanySessions(tx, existing.companyId);
          sessionsRevoked = Number(revoked.count || 0);
        }
      } else {
        await tx.$executeRawUnsafe(`
          UPDATE "SuperAdminPurchaseTransaction"
          SET "autoRenew" = FALSE, "cancelAtPeriodEnd" = TRUE,
              "graceEndsAt" = "expiryDate", "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = $1
        `, existing.id);
      }

      return {
        existing,
        result: await fetchSubscriptionRecord(tx, existing.id),
        sessionsRevoked,
      };
    }, { timeout: 15_000 });

    const { existing, result, sessionsRevoked } = cancellation;
    await writeSubscriptionSecurityAudit({
      req,
      companyId: existing.companyId,
      subscriptionId: existing.id,
      action: immediate ? "Cancel Immediately" : "Cancel At Period End",
      title: immediate ? "Subscription cancelled" : "Subscription cancellation scheduled",
      description: immediate
        ? `Subscription ${existing.transactionNo} was cancelled immediately and tenant sessions were revoked`
        : `Subscription ${existing.transactionNo} will end on ${shortDate(existing.expiryDate)}`,
      metadata: {
        immediate,
        expiryDate: result.expiryDate,
        sessionsRevoked,
      },
    });

    res.status(200).json({
      success: true,
      message: immediate
        ? "Subscription cancelled immediately"
        : "Subscription will cancel at the end of the current period",
      data: {
        item: {
          ...formatRow(result),
          lifecycleStatus: getSubscriptionLifecycleState(result),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const reconcileSubscriptions = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const summary = await reconcileSubscriptionLifecycle({
      updatedById: req.user?.id || null,
    });

    await createActivityLog(
      req,
      "Super Admin Subscription",
      "Reconcile",
      "Subscription lifecycle reconciled",
      `${summary.reviewed} current subscriptions reviewed; ${summary.expired} expired, ${summary.cancelled} cancelled and ${summary.renewalDueCreated} renewal records created`
    );

    res.status(200).json({
      success: true,
      message: "Subscription lifecycle reconciled successfully",
      data: { summary },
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
    const transactionCount = Number(subscriptionSummary.transactionTotal || 0);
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

const getSuperAdminReports = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const report = await getSuperAdminAnalyticsReport(req.query);
    res.status(200).json({
      success: true,
      message: "Super admin analytics report fetched successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

const getSuperAdminCompanyReport = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const report = await getCompanyAnalyticsHistory(req.params.id, req.query);
    res.status(200).json({
      success: true,
      message: "Company analytics history fetched successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

const exportSuperAdminReport = async (req, res, next) => {
  try {
    await ensureSuperAdminTables();
    const report = await buildSuperAdminReportCsv(req.query);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${report.fileName}"`);
    res.setHeader("X-Export-Row-Count", String(report.rowCount));
    res.status(200).send(`\uFEFF${report.csv}`);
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
  updateCompanyLifecycle,
  resetCompanyOwnerPassword,
  transferCompanyOwnership,
  deleteCompany,
  getSubscriptions,
  activateSubscription,
  renewSubscription,
  cancelSubscription,
  reconcileSubscriptions,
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

  getSuperAdminReports,
  getSuperAdminCompanyReport,
  exportSuperAdminReport,
  getSystemOverview,
  getActivityLog,
  deleteActivityLog,
};
