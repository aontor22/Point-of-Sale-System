const prisma = require("../config/prisma");

const ACCESS_STATES = Object.freeze({
  ACTIVE: "Active",
  GRACE: "Grace",
  TRIAL: "Trial",
  EXPIRED: "Expired",
  REQUIRED: "Required",
  PENDING: "Pending",
  CANCELLED: "Cancelled",
});

const ALWAYS_ALLOWED_FEATURES = new Set([
  "dashboard",
  "settings",
  "users",
  "roles",
  "profile",
  "topbar",
  "audit",
  "backup",
]);

const FEATURE_ALIASES = {
  all: "all",
  full: "all",
  unlimited: "all",
  enterprise: "all",
  pos: "pos",
  sales: "pos",
  selling: "pos",
  inventory: "inventory",
  stock: "inventory",
  products: "inventory",
  product: "inventory",
  purchase: "purchases",
  purchases: "purchases",
  procurement: "purchases",
  report: "reports",
  reports: "reports",
  analytics: "reports",
  finance: "finance",
  accounting: "finance",
  accounts: "finance",
  hr: "hrm",
  hrm: "hrm",
  payroll: "hrm",
  manufacturing: "manufacturing",
  production: "manufacturing",
  promo: "promo",
  promotion: "promo",
  promotions: "promo",
};


const PLAN_RESOURCE_CONFIG = Object.freeze({
  users: { model: "user", field: "maxUsers", activeWhere: { status: "ACTIVE" } },
  stores: { model: "store", field: "maxStores", activeWhere: { status: true } },
});

const ROUTE_FEATURES = [
  [/^\/(products|categories|sub-categories|brands|units|warranties|stock|stock-alert-settings|stores|warehouses)(\/|$)/, "inventory"],
  [/^\/(purchases|suppliers)(\/|$)/, "purchases"],
  [/^\/(sales|pos|customers|billers)(\/|$)/, "pos"],
  [/^\/reports(\/|$)/, "reports"],
  [/^\/(finance|ledgers|currency)(\/|$)/, "finance"],
  [/^\/hrm(\/|$)/, "hrm"],
  [/^\/manufacturing(\/|$)/, "manufacturing"],
  [/^\/promo(\/|$)/, "promo"],
  [/^\/dashboard(\/|$)/, "dashboard"],
  [/^\/settings(\/|$)/, "settings"],
  [/^\/users(\/|$)/, "users"],
  [/^\/roles(\/|$)/, "roles"],
  [/^\/profile(\/|$)/, "profile"],
  [/^\/topbar(\/|$)/, "topbar"],
  [/^\/audit-logs(\/|$)/, "audit"],
  [/^\/backup(\/|$)/, "backup"],
];

const asDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const toPositiveInt = (value, fallback = 1) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeFeatures = (value) => {
  if (Array.isArray(value)) {
    return [...new Set(value.map((item) => String(item || "").trim().toLowerCase()).filter(Boolean))];
  }

  return [...new Set(
    String(value || "")
      .split(/[,;|\n]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
      .map((item) => FEATURE_ALIASES[item] || item)
  )];
};

const addBillingPeriod = (startValue, billingCycle) => {
  const start = asDate(startValue) || new Date();
  const cycle = String(billingCycle || "Monthly").trim().toLowerCase();
  if (cycle === "lifetime") return null;

  const originalDay = start.getUTCDate();
  const end = new Date(start.getTime());
  end.setUTCDate(1);

  if (cycle === "yearly") {
    end.setUTCFullYear(end.getUTCFullYear() + 1);
  } else {
    end.setUTCMonth(end.getUTCMonth() + 1);
  }

  const daysInTargetMonth = new Date(Date.UTC(
    end.getUTCFullYear(),
    end.getUTCMonth() + 1,
    0
  )).getUTCDate();
  end.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  return end;
};

const addDays = (value, days) => {
  const date = asDate(value);
  if (!date) return null;
  return new Date(date.getTime() + Math.max(0, Number(days) || 0) * 86_400_000);
};

const buildEntitlements = (subscription, { trial = false } = {}) => {
  if (trial) {
    return {
      maxUsers: toPositiveInt(process.env.SUBSCRIPTION_TRIAL_MAX_USERS, 5),
      maxStores: toPositiveInt(process.env.SUBSCRIPTION_TRIAL_MAX_STORES, 2),
      features: ["all"],
    };
  }

  const packageItem = subscription?.package || {};
  const features = normalizeFeatures(
    subscription?.featuresSnapshot ?? packageItem.features
  );

  return {
    maxUsers: toPositiveInt(
      subscription?.maxUsersSnapshot ?? packageItem.maxUsers,
      1
    ),
    maxStores: toPositiveInt(
      subscription?.maxStoresSnapshot ?? packageItem.maxStores,
      1
    ),
    features: features.length ? features : ["all"],
  };
};

const serializeSubscriptionAccess = (access = {}) => ({
  allowed: Boolean(access.allowed),
  state: access.state || ACCESS_STATES.REQUIRED,
  code: access.code || "SUBSCRIPTION_REQUIRED",
  message: access.message || "An active subscription is required.",
  subscriptionId: access.subscriptionId || null,
  packageId: access.packageId || null,
  packageName: access.packageName || null,
  billingCycle: access.billingCycle || null,
  autoRenew: Boolean(access.autoRenew),
  cancelAtPeriodEnd: Boolean(access.cancelAtPeriodEnd),
  periodStart: access.periodStart || null,
  expiresAt: access.expiresAt || null,
  graceEndsAt: access.graceEndsAt || null,
  trialEndsAt: access.trialEndsAt || null,
  daysRemaining: Number.isFinite(access.daysRemaining) ? access.daysRemaining : null,
  entitlements: {
    maxUsers: toPositiveInt(access.entitlements?.maxUsers, 1),
    maxStores: toPositiveInt(access.entitlements?.maxStores, 1),
    features: normalizeFeatures(access.entitlements?.features),
  },
});

const differenceInDays = (future, now) => {
  const futureDate = asDate(future);
  if (!futureDate) return null;
  return Math.max(0, Math.ceil((futureDate.getTime() - now.getTime()) / 86_400_000));
};

const getCompanySubscriptionAccess = async (
  companyId,
  { client = prisma, now = new Date() } = {}
) => {
  if (!companyId) {
    return serializeSubscriptionAccess({
      allowed: true,
      state: ACCESS_STATES.ACTIVE,
      code: "SUPER_ADMIN_ACCESS",
      message: "Global account access",
      entitlements: { maxUsers: 1, maxStores: 1, features: ["all"] },
    });
  }

  const company = await client.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      status: true,
      subscriptionTrialEndsAt: true,
      currentSubscriptionId: true,
      currentSubscription: {
        select: {
          id: true,
          companyId: true,
          packageId: true,
          packageName: true,
          billingCycle: true,
          autoRenew: true,
          status: true,
          subscriptionStatus: true,
          purchaseDate: true,
          activatedAt: true,
          expiryDate: true,
          graceEndsAt: true,
          cancelAtPeriodEnd: true,
          cancelledAt: true,
          maxUsersSnapshot: true,
          maxStoresSnapshot: true,
          featuresSnapshot: true,
          package: {
            select: {
              id: true,
              packageName: true,
              maxUsers: true,
              maxStores: true,
              features: true,
            },
          },
        },
      },
    },
  });

  if (!company) {
    return serializeSubscriptionAccess({
      allowed: false,
      state: ACCESS_STATES.REQUIRED,
      code: "COMPANY_UNAVAILABLE",
      message: "Your company account is unavailable.",
      entitlements: { maxUsers: 1, maxStores: 1, features: [] },
    });
  }

  if (!company.status) {
    return serializeSubscriptionAccess({
      allowed: false,
      state: ACCESS_STATES.CANCELLED,
      code: "COMPANY_INACTIVE",
      message: "Your company account is inactive.",
      entitlements: { maxUsers: 1, maxStores: 1, features: [] },
    });
  }

  const subscription = company.currentSubscription;
  const trialEndsAt = asDate(company.subscriptionTrialEndsAt);

  if (!subscription) {
    if (trialEndsAt && trialEndsAt >= now) {
      return serializeSubscriptionAccess({
        allowed: true,
        state: ACCESS_STATES.TRIAL,
        code: "SUBSCRIPTION_TRIAL",
        message: "Your company is using a trial subscription.",
        trialEndsAt,
        daysRemaining: differenceInDays(trialEndsAt, now),
        entitlements: buildEntitlements(null, { trial: true }),
      });
    }

    return serializeSubscriptionAccess({
      allowed: false,
      state: ACCESS_STATES.REQUIRED,
      code: "SUBSCRIPTION_REQUIRED",
      message: "Your trial ended. Contact the system administrator to activate a subscription.",
      trialEndsAt,
      entitlements: { maxUsers: 1, maxStores: 1, features: [] },
    });
  }

  const normalizedStatus = String(subscription.subscriptionStatus || "Pending").trim().toLowerCase();
  const expiryDate = asDate(subscription.expiryDate);
  const graceEndsAt = asDate(subscription.graceEndsAt) || expiryDate;
  const periodStart = asDate(subscription.activatedAt) || asDate(subscription.purchaseDate);
  const common = {
    subscriptionId: subscription.id,
    packageId: subscription.packageId,
    packageName: subscription.package?.packageName || subscription.packageName,
    billingCycle: subscription.billingCycle,
    autoRenew: subscription.autoRenew,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    periodStart,
    expiresAt: expiryDate,
    graceEndsAt,
    trialEndsAt,
    entitlements: buildEntitlements(subscription),
  };

  if (["superseded", "renewed"].includes(normalizedStatus)) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: false,
      state: normalizedStatus === "renewed" ? "Renewed" : "Superseded",
      code: "SUBSCRIPTION_REPLACED",
      message: "This subscription was replaced by a newer subscription.",
    });
  }

  if (["cancelled", "canceled"].includes(normalizedStatus)) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: false,
      state: ACCESS_STATES.CANCELLED,
      code: "SUBSCRIPTION_CANCELLED",
      message: "This subscription was cancelled.",
    });
  }

  if (["pending", "renewal due", "failed", "refunded"].includes(normalizedStatus)) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: false,
      state: ACCESS_STATES.PENDING,
      code: "SUBSCRIPTION_PENDING",
      message: "Subscription payment or activation is pending.",
    });
  }

  if (!expiryDate) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: true,
      state: ACCESS_STATES.ACTIVE,
      code: "SUBSCRIPTION_ACTIVE",
      message: "Subscription is active.",
      daysRemaining: null,
    });
  }

  if (now <= expiryDate) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: true,
      state: ACCESS_STATES.ACTIVE,
      code: "SUBSCRIPTION_ACTIVE",
      message: subscription.cancelAtPeriodEnd
        ? "Subscription remains active until the end of the current period."
        : "Subscription is active.",
      daysRemaining: differenceInDays(expiryDate, now),
    });
  }

  if (subscription.cancelAtPeriodEnd && now > expiryDate) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: false,
      state: ACCESS_STATES.CANCELLED,
      code: "SUBSCRIPTION_CANCELLED",
      message: "The subscription ended at the close of its billing period.",
      daysRemaining: 0,
    });
  }

  if (graceEndsAt && now <= graceEndsAt && !subscription.cancelAtPeriodEnd) {
    return serializeSubscriptionAccess({
      ...common,
      allowed: true,
      state: ACCESS_STATES.GRACE,
      code: "SUBSCRIPTION_GRACE_PERIOD",
      message: "Subscription payment is overdue and the account is in its grace period.",
      daysRemaining: differenceInDays(graceEndsAt, now),
    });
  }

  return serializeSubscriptionAccess({
    ...common,
    allowed: false,
    state: ACCESS_STATES.EXPIRED,
    code: "SUBSCRIPTION_EXPIRED",
    message: "The subscription has expired. Contact the system administrator to renew it.",
    daysRemaining: 0,
  });
};

const getRequestPath = (req = {}) => {
  const raw = String(req.originalUrl || req.baseUrl || req.path || req.url || "");
  const pathname = raw.split("?")[0].replace(/^\/api/, "") || "/";
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
};

const getRequiredFeatureForRequest = (req = {}) => {
  const path = getRequestPath(req);
  const match = ROUTE_FEATURES.find(([pattern]) => pattern.test(path));
  return match?.[1] || null;
};

const isFeatureAllowed = (access, feature) => {
  if (!feature || ALWAYS_ALLOWED_FEATURES.has(feature)) return true;
  const features = normalizeFeatures(access?.entitlements?.features);
  return features.includes("all") || features.includes(feature);
};

const getLimitCheck = (req = {}) => {
  const method = String(req.method || "GET").toUpperCase();
  if (method !== "POST") return null;
  const path = getRequestPath(req).replace(/\/+$/, "");
  if (path === "/users") return { type: "users", ...PLAN_RESOURCE_CONFIG.users };
  if (path === "/stores") return { type: "stores", ...PLAN_RESOURCE_CONFIG.stores };
  return null;
};

const getPlanResourceCapacity = async ({
  companyId,
  subscription,
  resource,
  client = prisma,
} = {}) => {
  const config = PLAN_RESOURCE_CONFIG[resource];
  if (!config) throw new Error(`Unsupported subscription resource: ${resource}`);
  if (!companyId) return { allowed: true, currentCount: 0, limit: Number.MAX_SAFE_INTEGER };

  const limit = toPositiveInt(subscription?.entitlements?.[config.field], 1);
  const currentCount = await client[config.model].count({
    where: { companyId, ...config.activeWhere },
  });

  return {
    allowed: currentCount < limit,
    resource,
    currentCount,
    limit,
  };
};

const createPlanLimitError = (capacity) => {
  const error = new Error(`The current plan allows up to ${capacity.limit} active ${capacity.resource}.`);
  error.statusCode = 403;
  error.code = "PLAN_LIMIT_REACHED";
  error.data = capacity;
  return error;
};

const assertPlanResourceCapacity = async (options = {}) => {
  const capacity = await getPlanResourceCapacity(options);
  if (!capacity.allowed) throw createPlanLimitError(capacity);
  return capacity;
};

module.exports = {
  ACCESS_STATES,
  addBillingPeriod,
  addDays,
  assertPlanResourceCapacity,
  getCompanySubscriptionAccess,
  getLimitCheck,
  getPlanResourceCapacity,
  getRequestPath,
  getRequiredFeatureForRequest,
  isFeatureAllowed,
  normalizeFeatures,
  serializeSubscriptionAccess,
};
