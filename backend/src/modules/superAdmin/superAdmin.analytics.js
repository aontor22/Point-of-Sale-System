const prisma = require("../../config/prisma");

const MAX_REPORT_RANGE_DAYS = 366;
const MAX_EXPORT_ROWS = 20000;
const PAID_STATUSES_SQL = "('paid', 'active')";

const normalizeCurrency = (value) => String(value || "USD").trim().toUpperCase() || "USD";

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const startOfUtcDay = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const addUtcDays = (date, days) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

const shiftUtcMonths = (date, months) => {
  const source = new Date(date);
  const day = source.getUTCDate();
  const shifted = new Date(Date.UTC(
    source.getUTCFullYear(),
    source.getUTCMonth() + months,
    1,
    source.getUTCHours(),
    source.getUTCMinutes(),
    source.getUTCSeconds(),
    source.getUTCMilliseconds(),
  ));
  const lastDay = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate();
  shifted.setUTCDate(Math.min(day, lastDay));
  return shifted;
};

const formatDate = (date) => date.toISOString().slice(0, 10);

const parseDateOnly = (value, label) => {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw createHttpError(400, `${label} must use YYYY-MM-DD`);
  const date = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || formatDate(date) !== raw) {
    throw createHttpError(400, `${label} must be a valid calendar date`);
  }
  return date;
};

const getAnalyticsRange = (query = {}) => {
  const preset = String(query.range || "30d").trim().toLowerCase();
  const today = startOfUtcDay(new Date());
  let start;
  let endExclusive;

  if (preset === "today") {
    start = today;
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "7d") {
    start = addUtcDays(today, -6);
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "30d") {
    start = addUtcDays(today, -29);
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "month") {
    start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "quarter") {
    const quarterStartMonth = Math.floor(today.getUTCMonth() / 3) * 3;
    start = new Date(Date.UTC(today.getUTCFullYear(), quarterStartMonth, 1));
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "year") {
    start = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
    endExclusive = addUtcDays(today, 1);
  } else if (preset === "custom") {
    start = parseDateOnly(query.startDate, "startDate");
    endExclusive = addUtcDays(parseDateOnly(query.endDate, "endDate"), 1);
  } else {
    throw createHttpError(400, "range must be one of today, 7d, 30d, month, quarter, year or custom");
  }

  if (endExclusive <= start) throw createHttpError(400, "endDate must be on or after startDate");
  const durationMs = endExclusive.getTime() - start.getTime();
  const days = Math.ceil(durationMs / 86400000);
  if (days > MAX_REPORT_RANGE_DAYS) throw createHttpError(400, `Report range cannot exceed ${MAX_REPORT_RANGE_DAYS} days`);

  let previousStart;
  let previousEnd;
  if (preset === "month") {
    previousStart = shiftUtcMonths(start, -1);
    previousEnd = shiftUtcMonths(endExclusive, -1);
  } else if (preset === "quarter") {
    previousStart = shiftUtcMonths(start, -3);
    previousEnd = shiftUtcMonths(endExclusive, -3);
  } else if (preset === "year") {
    previousStart = shiftUtcMonths(start, -12);
    previousEnd = shiftUtcMonths(endExclusive, -12);
  } else {
    previousEnd = new Date(start);
    previousStart = new Date(start.getTime() - durationMs);
  }
  const bucket = days <= 62 ? "day" : "month";

  return {
    preset,
    start,
    endExclusive,
    previousStart,
    previousEnd,
    days,
    bucket,
    startDate: formatDate(start),
    endDate: formatDate(addUtcDays(endExclusive, -1)),
  };
};

const subscriptionLifecycleSql = (alias = "t") => `CASE
  WHEN LOWER(COALESCE(${alias}."subscriptionStatus", 'Pending')) = 'cancelled' THEN 'Cancelled'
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

const growthPercent = (current, previous) => {
  const currentValue = Number(current || 0);
  const previousValue = Number(previous || 0);
  if (previousValue === 0) return currentValue === 0 ? 0 : 100;
  return Math.round(((currentValue - previousValue) / Math.abs(previousValue)) * 1000) / 10;
};

const getAvailableCurrencies = async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT DISTINCT UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) AS "currency"
    FROM "SuperAdminPurchaseTransaction" t
    WHERE NOT EXISTS (
      SELECT 1 FROM "SuperAdminDeletedCompany" deleted
      WHERE deleted."companyId" = t."companyId"
    )
    ORDER BY 1 ASC
  `);
  const values = rows.map((row) => normalizeCurrency(row.currency)).filter(Boolean);
  const preferred = normalizeCurrency(process.env.SUPER_ADMIN_BASE_CURRENCY || "USD");
  return Array.from(new Set([preferred, ...values]));
};

const resolveReportCurrency = async (query = {}) => {
  const currencies = await getAvailableCurrencies();
  const requested = query.currency && String(query.currency).toLowerCase() !== "all"
    ? normalizeCurrency(query.currency)
    : null;
  return { currency: requested || currencies[0] || "USD", currencies };
};

const getTransactionPeriodSummary = async ({ start, endExclusive, currency }) => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      COUNT(*)::int AS "transactions",
      COUNT(*) FILTER (WHERE LOWER(t."status") IN ${PAID_STATUSES_SQL})::int AS "paid",
      COUNT(*) FILTER (WHERE LOWER(t."status") = 'pending')::int AS "pending",
      COUNT(*) FILTER (WHERE LOWER(t."status") = 'failed')::int AS "failed",
      COUNT(*) FILTER (WHERE LOWER(t."status") = 'refunded')::int AS "refunded",
      COUNT(*) FILTER (WHERE LOWER(COALESCE(t."subscriptionStatus", '')) = 'renewal due')::int AS "renewalDue",
      COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue"
    FROM "SuperAdminPurchaseTransaction" t
    WHERE t."purchaseDate" >= $1 AND t."purchaseDate" < $2
      AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = t."companyId"
      )
  `, start, endExclusive, currency);
  const row = rows[0] || {};
  return {
    transactions: Number(row.transactions || 0),
    paid: Number(row.paid || 0),
    pending: Number(row.pending || 0),
    failed: Number(row.failed || 0),
    refunded: Number(row.refunded || 0),
    renewalDue: Number(row.renewalDue || 0),
    revenue: Number(row.revenue || 0),
  };
};

const getCompanySummary = async (range) => {
  const [currentRows, newRows, previousRows, archivedRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE c."status" = TRUE)::int AS "active",
        COUNT(*) FILTER (WHERE c."status" = FALSE)::int AS "suspended"
      FROM "Company" c
      WHERE NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )
    `),
    prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS "count"
      FROM "Company" c
      WHERE c."createdAt" >= $1 AND c."createdAt" < $2
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
    `, range.start, range.endExclusive),
    prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS "count"
      FROM "Company" c
      WHERE c."createdAt" >= $1 AND c."createdAt" < $2
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
    `, range.previousStart, range.previousEnd),
    prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS "count" FROM "SuperAdminDeletedCompany"`),
  ]);
  const current = currentRows[0] || {};
  const newCompanies = Number(newRows[0]?.count || 0);
  const previousNewCompanies = Number(previousRows[0]?.count || 0);
  return {
    total: Number(current.total || 0),
    active: Number(current.active || 0),
    suspended: Number(current.suspended || 0),
    archived: Number(archivedRows[0]?.count || 0),
    newCompanies,
    previousNewCompanies,
    growth: growthPercent(newCompanies, previousNewCompanies),
  };
};

const getSubscriptionStateSummary = async () => {
  const lifecycle = subscriptionLifecycleSql("t");
  const [currentRows, trialRows, renewalRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE state = 'Active')::int AS "active",
        COUNT(*) FILTER (WHERE state = 'Grace')::int AS "grace",
        COUNT(*) FILTER (WHERE state = 'Expired')::int AS "expired",
        COUNT(*) FILTER (WHERE state = 'Cancelled')::int AS "cancelled",
        COUNT(*) FILTER (WHERE state = 'Pending')::int AS "pending"
      FROM (
        SELECT ${lifecycle} AS state
        FROM "Company" c
        JOIN "SuperAdminPurchaseTransaction" t ON t."id" = c."currentSubscriptionId"
        WHERE NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
      ) current_subscription
    `),
    prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS "count"
      FROM "Company" c
      WHERE c."currentSubscriptionId" IS NULL
        AND c."subscriptionTrialEndsAt" IS NOT NULL
        AND c."subscriptionTrialEndsAt" >= CURRENT_TIMESTAMP
        AND c."status" = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
    `),
    prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS "count"
      FROM "SuperAdminPurchaseTransaction" t
      WHERE LOWER(COALESCE(t."subscriptionStatus", '')) = 'renewal due'
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
    `),
  ]);
  const row = currentRows[0] || {};
  return {
    total: Number(row.total || 0),
    active: Number(row.active || 0),
    grace: Number(row.grace || 0),
    expired: Number(row.expired || 0),
    cancelled: Number(row.cancelled || 0),
    pending: Number(row.pending || 0),
    trial: Number(trialRows[0]?.count || 0),
    renewalDue: Number(renewalRows[0]?.count || 0),
  };
};

const getTrendRows = async ({ range, currency }) => {
  const bucketSql = range.bucket === "day" ? "day" : "month";
  const labelFormat = range.bucket === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  const [revenueRows, companyRows, subscriptionRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        TO_CHAR(DATE_TRUNC('${bucketSql}', t."purchaseDate"), '${labelFormat}') AS "key",
        COUNT(*)::int AS "transactions",
        COUNT(*) FILTER (WHERE LOWER(t."status") = 'failed')::int AS "failed",
        COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue"
      FROM "SuperAdminPurchaseTransaction" t
      WHERE t."purchaseDate" >= $1 AND t."purchaseDate" < $2
        AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      GROUP BY DATE_TRUNC('${bucketSql}', t."purchaseDate")
      ORDER BY DATE_TRUNC('${bucketSql}', t."purchaseDate") ASC
    `, range.start, range.endExclusive, currency),
    prisma.$queryRawUnsafe(`
      SELECT
        TO_CHAR(DATE_TRUNC('${bucketSql}', c."createdAt"), '${labelFormat}') AS "key",
        COUNT(*)::int AS "companies"
      FROM "Company" c
      WHERE c."createdAt" >= $1 AND c."createdAt" < $2
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
      GROUP BY DATE_TRUNC('${bucketSql}', c."createdAt")
      ORDER BY DATE_TRUNC('${bucketSql}', c."createdAt") ASC
    `, range.start, range.endExclusive),
    prisma.$queryRawUnsafe(`
      SELECT
        TO_CHAR(DATE_TRUNC('${bucketSql}', t."purchaseDate"), '${labelFormat}') AS "key",
        COUNT(*)::int AS "subscriptions"
      FROM "SuperAdminPurchaseTransaction" t
      WHERE t."purchaseDate" >= $1 AND t."purchaseDate" < $2
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      GROUP BY DATE_TRUNC('${bucketSql}', t."purchaseDate")
      ORDER BY DATE_TRUNC('${bucketSql}', t."purchaseDate") ASC
    `, range.start, range.endExclusive),
  ]);

  const revenueMap = new Map(revenueRows.map((row) => [row.key, row]));
  const companyMap = new Map(companyRows.map((row) => [row.key, row]));
  const subscriptionMap = new Map(subscriptionRows.map((row) => [row.key, row]));
  const points = [];
  let cursor = new Date(range.start);
  while (cursor < range.endExclusive) {
    const key = range.bucket === "day"
      ? formatDate(cursor)
      : `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
    const revenue = revenueMap.get(key) || {};
    points.push({
      key,
      label: range.bucket === "day" ? key.slice(5) : key,
      revenue: Number(revenue.revenue || 0),
      transactions: Number(revenue.transactions || 0),
      failed: Number(revenue.failed || 0),
      companies: Number(companyMap.get(key)?.companies || 0),
      subscriptions: Number(subscriptionMap.get(key)?.subscriptions || 0),
    });
    cursor = range.bucket === "day"
      ? addUtcDays(cursor, 1)
      : new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return points;
};

const getTopPackages = async ({ range, currency, limit = 8 }) => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      COALESCE(package_row."packageName", t."packageName", 'Unknown') AS "name",
      COUNT(*)::int AS "transactions",
      COUNT(DISTINCT t."companyId")::int AS "companies",
      COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue"
    FROM "SuperAdminPurchaseTransaction" t
    LEFT JOIN "SuperAdminPackage" package_row ON package_row."id" = t."packageId"
    WHERE t."purchaseDate" >= $1 AND t."purchaseDate" < $2
      AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = t."companyId"
      )
    GROUP BY COALESCE(package_row."packageName", t."packageName", 'Unknown')
    ORDER BY "revenue" DESC, "transactions" DESC, "name" ASC
    LIMIT $4
  `, range.start, range.endExclusive, currency, limit);
  return rows.map((row) => ({
    name: row.name,
    transactions: Number(row.transactions || 0),
    companies: Number(row.companies || 0),
    revenue: Number(row.revenue || 0),
    currency,
  }));
};

const getTopCompanies = async ({ range, currency, limit = 10 }) => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      c."id",
      c."name",
      c."email",
      c."status",
      COUNT(t."id")::int AS "transactions",
      COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue"
    FROM "Company" c
    LEFT JOIN "SuperAdminPurchaseTransaction" t
      ON t."companyId" = c."id"
      AND t."purchaseDate" >= $1 AND t."purchaseDate" < $2
      AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
    WHERE NOT EXISTS (
      SELECT 1 FROM "SuperAdminDeletedCompany" deleted
      WHERE deleted."companyId" = c."id"
    )
    GROUP BY c."id", c."name", c."email", c."status"
    HAVING COUNT(t."id") > 0
    ORDER BY "revenue" DESC, "transactions" DESC, c."name" ASC
    LIMIT $4
  `, range.start, range.endExclusive, currency, limit);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    status: Boolean(row.status) ? "Active" : "Suspended",
    transactions: Number(row.transactions || 0),
    revenue: Number(row.revenue || 0),
    currency,
  }));
};

const getAlerts = async ({ range, currency }) => {
  const lifecycle = subscriptionLifecycleSql("t");
  const [expiring, renewalDue, failedPayments] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        t."id", t."transactionNo", c."id" AS "companyId", c."name" AS "companyName",
        COALESCE(p."packageName", t."packageName") AS "packageName",
        t."expiryDate", t."currency", t."amount"
      FROM "Company" c
      JOIN "SuperAdminPurchaseTransaction" t ON t."id" = c."currentSubscriptionId"
      LEFT JOIN "SuperAdminPackage" p ON p."id" = t."packageId"
      WHERE t."expiryDate" IS NOT NULL
        AND t."expiryDate" >= CURRENT_TIMESTAMP
        AND t."expiryDate" <= CURRENT_TIMESTAMP + INTERVAL '30 days'
        AND ${lifecycle} IN ('Active', 'Grace')
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = c."id"
        )
      ORDER BY t."expiryDate" ASC
      LIMIT 50
    `),
    prisma.$queryRawUnsafe(`
      SELECT
        t."id", t."transactionNo", t."companyId", COALESCE(c."name", t."companyName") AS "companyName",
        COALESCE(p."packageName", t."packageName") AS "packageName",
        t."purchaseDate", t."expiryDate", t."currency", t."amount"
      FROM "SuperAdminPurchaseTransaction" t
      LEFT JOIN "Company" c ON c."id" = t."companyId"
      LEFT JOIN "SuperAdminPackage" p ON p."id" = t."packageId"
      WHERE LOWER(COALESCE(t."subscriptionStatus", '')) = 'renewal due'
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      ORDER BY COALESCE(t."expiryDate", t."purchaseDate") ASC
      LIMIT 50
    `),
    prisma.$queryRawUnsafe(`
      SELECT
        t."id", t."transactionNo", t."companyId", COALESCE(c."name", t."companyName") AS "companyName",
        COALESCE(p."packageName", t."packageName") AS "packageName",
        t."purchaseDate", t."currency", t."amount", t."paymentMethod"
      FROM "SuperAdminPurchaseTransaction" t
      LEFT JOIN "Company" c ON c."id" = t."companyId"
      LEFT JOIN "SuperAdminPackage" p ON p."id" = t."packageId"
      WHERE LOWER(t."status") = 'failed'
        AND t."purchaseDate" >= $1 AND t."purchaseDate" < $2
        AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      ORDER BY t."purchaseDate" DESC
      LIMIT 50
    `, range.start, range.endExclusive, currency),
  ]);
  const normalizeRow = (row) => ({
    ...row,
    amount: Number(row.amount || 0),
    currency: normalizeCurrency(row.currency),
  });
  return {
    expiringSubscriptions: expiring.map(normalizeRow),
    renewalDue: renewalDue.map(normalizeRow),
    failedPayments: failedPayments.map(normalizeRow),
  };
};

const getSuperAdminAnalyticsReport = async (query = {}) => {
  const range = getAnalyticsRange(query);
  const { currency, currencies } = await resolveReportCurrency(query);
  const [currentPeriod, previousPeriod, companies, subscriptions, trend, topPackages, topCompanies, alerts] = await Promise.all([
    getTransactionPeriodSummary({ start: range.start, endExclusive: range.endExclusive, currency }),
    getTransactionPeriodSummary({ start: range.previousStart, endExclusive: range.previousEnd, currency }),
    getCompanySummary(range),
    getSubscriptionStateSummary(),
    getTrendRows({ range, currency }),
    getTopPackages({ range, currency }),
    getTopCompanies({ range, currency }),
    getAlerts({ range, currency }),
  ]);

  return {
    filters: {
      range: range.preset,
      startDate: range.startDate,
      endDate: range.endDate,
      currency,
      currencies,
      bucket: range.bucket,
    },
    summary: {
      currency,
      revenue: currentPeriod.revenue,
      previousRevenue: previousPeriod.revenue,
      revenueGrowth: growthPercent(currentPeriod.revenue, previousPeriod.revenue),
      transactions: currentPeriod.transactions,
      previousTransactions: previousPeriod.transactions,
      transactionGrowth: growthPercent(currentPeriod.transactions, previousPeriod.transactions),
      paid: currentPeriod.paid,
      pending: currentPeriod.pending,
      failed: currentPeriod.failed,
      refunded: currentPeriod.refunded,
      renewalDuePayments: currentPeriod.renewalDue,
      companies,
      subscriptions,
    },
    revenueTrend: trend.map(({ key, label, revenue, transactions, failed }) => ({ key, label, revenue, transactions, failed, currency })),
    companyGrowth: trend.map(({ key, label, companies: value }) => ({ key, label, companies: value })),
    subscriptionTrend: trend.map(({ key, label, subscriptions: value }) => ({ key, label, subscriptions: value })),
    topPackages,
    topCompanies,
    alerts,
  };
};

const getCompanyAnalyticsHistory = async (companyId, query = {}) => {
  const range = getAnalyticsRange(query);
  const { currency, currencies } = await resolveReportCurrency(query);
  const companyRows = await prisma.$queryRawUnsafe(`
    SELECT c."id", c."name", c."email", c."phone", c."domain", c."status", c."createdAt",
      c."currentSubscriptionId", c."ownerUserId"
    FROM "Company" c
    WHERE c."id" = $1
      AND NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )
    LIMIT 1
  `, companyId);
  if (!companyRows.length) throw createHttpError(404, "Company not found");

  const [transactions, revenueRows] = await Promise.all([
    prisma.$queryRawUnsafe(`
      SELECT
        t.*, COALESCE(p."packageName", t."packageName") AS "resolvedPackageName",
        (t."id" = $2) AS "isCurrent",
        ${subscriptionLifecycleSql("t")} AS "lifecycleStatus"
      FROM "SuperAdminPurchaseTransaction" t
      LEFT JOIN "SuperAdminPackage" p ON p."id" = t."packageId"
      WHERE t."companyId" = $1
        AND t."purchaseDate" >= $3 AND t."purchaseDate" < $4
      ORDER BY t."purchaseDate" DESC, t."createdAt" DESC
      LIMIT 500
    `, companyId, companyRows[0].currentSubscriptionId, range.start, range.endExclusive),
    prisma.$queryRawUnsafe(`
      SELECT
        UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) AS "currency",
        COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue",
        COUNT(*)::int AS "transactions"
      FROM "SuperAdminPurchaseTransaction" t
      WHERE t."companyId" = $1
        AND t."purchaseDate" >= $2 AND t."purchaseDate" < $3
      GROUP BY UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD'))
      ORDER BY 1 ASC
    `, companyId, range.start, range.endExclusive),
  ]);

  return {
    filters: { range: range.preset, startDate: range.startDate, endDate: range.endDate, currency, currencies },
    company: {
      ...companyRows[0],
      status: companyRows[0].status ? "Active" : "Suspended",
    },
    revenueByCurrency: revenueRows.map((row) => ({
      currency: normalizeCurrency(row.currency),
      revenue: Number(row.revenue || 0),
      transactions: Number(row.transactions || 0),
    })),
    selectedCurrency: currency,
    transactions: transactions.map((row) => ({
      id: row.id,
      transactionNo: row.transactionNo,
      packageName: row.resolvedPackageName || row.packageName,
      paymentMethod: row.paymentMethod,
      amount: Number(row.amount || 0),
      currency: normalizeCurrency(row.currency),
      paymentStatus: row.status,
      lifecycleStatus: row.lifecycleStatus,
      billingCycle: row.billingCycle,
      autoRenew: Boolean(row.autoRenew),
      purchaseDate: row.purchaseDate,
      expiryDate: row.expiryDate,
      isCurrent: Boolean(row.isCurrent),
    })),
  };
};

const csvEscape = (value) => {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (headers, rows) => [
  headers.map((header) => csvEscape(header.label)).join(","),
  ...rows.map((row) => headers.map((header) => csvEscape(row[header.key])).join(",")),
].join("\r\n");

const buildSuperAdminReportCsv = async (query = {}) => {
  const range = getAnalyticsRange(query);
  const { currency } = await resolveReportCurrency(query);
  const type = String(query.type || "transactions").trim().toLowerCase();
  const allowedTypes = new Set(["transactions", "companies", "failed-payments", "renewal-due"]);
  if (!allowedTypes.has(type)) throw createHttpError(400, "Unsupported report export type");
  let headers;
  let rows;

  if (type === "companies") {
    rows = await prisma.$queryRawUnsafe(`
      SELECT
        c."id", c."name", c."email", c."phone", c."domain",
        CASE WHEN c."status" THEN 'Active' ELSE 'Suspended' END AS "status",
        c."createdAt",
        COALESCE(user_totals."users", 0)::int AS "users",
        COALESCE(transaction_totals."revenue", 0)::float AS "revenue"
      FROM "Company" c
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS "users"
        FROM "User" u
        WHERE u."companyId" = c."id"
      ) user_totals ON TRUE
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(CASE WHEN LOWER(t."status") IN ${PAID_STATUSES_SQL} THEN t."amount" ELSE 0 END), 0)::float AS "revenue"
        FROM "SuperAdminPurchaseTransaction" t
        WHERE t."companyId" = c."id"
          AND t."purchaseDate" >= $1 AND t."purchaseDate" < $2
          AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
      ) transaction_totals ON TRUE
      WHERE NOT EXISTS (
        SELECT 1 FROM "SuperAdminDeletedCompany" deleted
        WHERE deleted."companyId" = c."id"
      )
      ORDER BY c."createdAt" DESC
      LIMIT ${MAX_EXPORT_ROWS + 1}
    `, range.start, range.endExclusive, currency);
    if (rows.length > MAX_EXPORT_ROWS) {
      throw createHttpError(413, `Export exceeds ${MAX_EXPORT_ROWS.toLocaleString()} rows. Narrow the report filters and try again.`);
    }
    rows = rows.map((row) => ({ ...row, revenue: Number(row.revenue || 0), currency }));
    headers = [
      ["id", "Company ID"], ["name", "Company"], ["email", "Email"], ["phone", "Phone"],
      ["domain", "Domain"], ["status", "Status"], ["users", "Users"], ["revenue", "Revenue"],
      ["currency", "Currency"], ["createdAt", "Registered"],
    ];
  } else {
    const statusFilter = type === "failed-payments" ? "AND LOWER(t.\"status\") = 'failed'" : "";
    const lifecycleFilter = type === "renewal-due" ? "AND LOWER(COALESCE(t.\"subscriptionStatus\", '')) = 'renewal due'" : "";
    rows = await prisma.$queryRawUnsafe(`
      SELECT
        t."transactionNo", COALESCE(c."name", t."companyName") AS "companyName",
        COALESCE(p."packageName", t."packageName") AS "packageName", t."paymentMethod",
        t."amount"::float AS "amount", UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) AS "currency",
        t."status" AS "paymentStatus", ${subscriptionLifecycleSql("t")} AS "lifecycleStatus",
        t."billingCycle", t."autoRenew", t."purchaseDate", t."expiryDate"
      FROM "SuperAdminPurchaseTransaction" t
      LEFT JOIN "Company" c ON c."id" = t."companyId"
      LEFT JOIN "SuperAdminPackage" p ON p."id" = t."packageId"
      WHERE t."purchaseDate" >= $1 AND t."purchaseDate" < $2
        AND UPPER(COALESCE(NULLIF(TRIM(t."currency"), ''), 'USD')) = $3
        ${statusFilter}
        ${lifecycleFilter}
        AND NOT EXISTS (
          SELECT 1 FROM "SuperAdminDeletedCompany" deleted
          WHERE deleted."companyId" = t."companyId"
        )
      ORDER BY t."purchaseDate" DESC
      LIMIT ${MAX_EXPORT_ROWS + 1}
    `, range.start, range.endExclusive, currency);
    if (rows.length > MAX_EXPORT_ROWS) {
      throw createHttpError(413, `Export exceeds ${MAX_EXPORT_ROWS.toLocaleString()} rows. Narrow the report filters and try again.`);
    }
    headers = [
      ["transactionNo", "Transaction No"], ["companyName", "Company"], ["packageName", "Package"],
      ["paymentMethod", "Payment Method"], ["amount", "Amount"], ["currency", "Currency"],
      ["paymentStatus", "Payment Status"], ["lifecycleStatus", "Subscription Status"],
      ["billingCycle", "Billing Cycle"], ["autoRenew", "Auto Renew"], ["purchaseDate", "Purchase Date"], ["expiryDate", "Expiry Date"],
    ];
  }

  const normalizedHeaders = headers.map(([key, label]) => ({ key, label }));
  return {
    csv: toCsv(normalizedHeaders, rows),
    fileName: `super-admin-${type}-${range.startDate}-to-${range.endDate}-${currency}.csv`,
    rowCount: rows.length,
  };
};

module.exports = {
  MAX_EXPORT_ROWS,
  getAnalyticsRange,
  getSuperAdminAnalyticsReport,
  getCompanyAnalyticsHistory,
  buildSuperAdminReportCsv,
};
