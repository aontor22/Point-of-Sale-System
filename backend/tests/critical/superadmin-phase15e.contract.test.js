"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

const schema = () => read("backend/prisma/schema.prisma");
const migration = () => read("backend/prisma/migrations/20260806130000_subscription_lifecycle_plan_enforcement/migration.sql");
const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");
const routes = () => read("backend/src/modules/superAdmin/superAdmin.routes.js");
const authMiddleware = () => read("backend/src/middleware/auth.middleware.js");
const authController = () => read("backend/src/modules/auth/auth.controller.js");
const policy = () => read("backend/src/utils/subscriptionPolicy.js");
const lifecycle = () => read("backend/src/utils/subscriptionLifecycle.js");

const between = (source, start, end) => source.slice(source.indexOf(start), source.indexOf(end));

test("schema stores a current subscription pointer, trial, lifecycle, renewal and immutable entitlement snapshots", () => {
  const source = schema();
  assert.match(source, /currentSubscriptionId\s+String\?\s+@unique/);
  assert.match(source, /subscriptionTrialEndsAt\s+DateTime\?/);
  assert.match(source, /currentSubscription\s+SuperAdminPurchaseTransaction\?\s+@relation\("CompanyCurrentSubscription"/);
  assert.match(source, /gracePeriodDays\s+Int\s+@default\(7\)/);
  assert.match(source, /subscriptionStatus\s+String\s+@default\("Pending"\)/);
  assert.match(source, /cancelAtPeriodEnd\s+Boolean\s+@default\(false\)/);
  assert.match(source, /maxUsersSnapshot\s+Int\s+@default\(1\)/);
  assert.match(source, /maxStoresSnapshot\s+Int\s+@default\(1\)/);
  assert.match(source, /featuresSnapshot\s+String\?/);
  assert.match(source, /renewedFromId\s+String\?/);
  assert.match(source, /@relation\("SubscriptionRenewals"/);
});

test("subscription migration is additive, preserves history and gives existing unlicensed companies a transition trial", () => {
  const source = migration();
  assert.match(source, /ADD COLUMN IF NOT EXISTS "currentSubscriptionId"/);
  assert.match(source, /ADD COLUMN IF NOT EXISTS "subscriptionTrialEndsAt"/);
  assert.match(source, /ADD COLUMN IF NOT EXISTS "subscriptionStatus"/);
  assert.match(source, /ADD COLUMN IF NOT EXISTS "renewedFromId"/);
  assert.match(source, /SuperAdminPurchaseTransaction_openRenewal_key/);
  assert.match(source, /SET "subscriptionStatus" = 'Superseded'/);
  assert.match(source, /INTERVAL '14 days'/);
  assert.match(source, /ROW_NUMBER\(\) OVER/);
  assert.match(source, /FOREIGN KEY \("currentSubscriptionId"\)/);
  assert.doesNotMatch(source, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(source, /\bDROP\s+(TABLE|COLUMN)\b/i);
});

test("policy resolves trial, active, grace, pending and expired access without consulting mutable package values first", () => {
  const source = policy();
  assert.match(source, /ACCESS_STATES/);
  assert.match(source, /subscriptionTrialEndsAt/);
  assert.match(source, /SUBSCRIPTION_TRIAL/);
  assert.match(source, /SUBSCRIPTION_GRACE_PERIOD/);
  assert.match(source, /SUBSCRIPTION_EXPIRED/);
  assert.match(source, /SUBSCRIPTION_PENDING/);
  assert.match(source, /subscription\?\.maxUsersSnapshot \?\? packageItem\.maxUsers/);
  assert.match(source, /subscription\?\.featuresSnapshot \?\? packageItem\.features/);
});

test("backend maps every paid feature family and keeps core recovery pages available", () => {
  const source = policy();
  for (const feature of ["inventory", "purchases", "pos", "reports", "finance", "hrm", "manufacturing", "promo"]) {
    assert.match(source, new RegExp(`\\"${feature}\\"`));
  }
  for (const core of ["dashboard", "settings", "users", "roles", "profile", "audit", "backup"]) {
    assert.match(source, new RegExp(`\\"${core}\\"`));
  }
});

test("auth blocks unavailable subscriptions, unavailable plan features and user/store limit overflow", () => {
  const source = authMiddleware();
  assert.match(source, /getCompanySubscriptionAccess\(user\.companyId\)/);
  assert.match(source, /status\(402\)/);
  assert.match(source, /PLAN_FEATURE_UNAVAILABLE/);
  assert.match(source, /PLAN_LIMIT_REACHED/);
  assert.match(source, /prisma\[limitCheck\.model\]\.count/);
  assert.match(source, /req\.subscription = subscription/);
  assert.match(source, /JsonWebTokenError/);
  assert.match(source, /return next\(error\)/);
});

test("login and session refresh return the same subscription access snapshot", () => {
  const source = authController();
  assert.match(source, /getCompanySubscriptionAccess\(user\.companyId\)/);
  assert.match(source, /status\(402\)/);
  assert.match(source, /formatUserResponse\(updatedUser, subscription\)/);
  assert.match(source, /formatUserResponse\(user \|\| req\.user, req\.subscription/);
});

test("subscription lifecycle routes are explicit and protected by superadmin.manage", () => {
  const source = routes();
  for (const fragment of [
    'router.post("/subscriptions/reconcile", auth, permission("superadmin.manage")',
    'router.post("/subscriptions/:id/activate", auth, permission("superadmin.manage")',
    'router.post("/subscriptions/:id/renew", auth, permission("superadmin.manage")',
    'router.patch("/subscriptions/:id/cancel", auth, permission("superadmin.manage")',
  ]) {
    assert.ok(source.includes(fragment), `Missing protected route: ${fragment}`);
  }
});

test("editing billing history preserves entitlement snapshots and protects current plan identity", () => {
  const source = controller();
  const resolver = between(source, "const resolveTransactionReferences", "const validatePayload");
  const updater = between(source, "const assertTransactionUpdateIntegrity", "const validatePayload");
  const frontend = read("frontend/src/pages/superadmin/Subscriptions.jsx");
  assert.match(resolver, /existing\.maxUsersSnapshot/);
  assert.match(resolver, /existing\.maxStoresSnapshot/);
  assert.match(resolver, /existing\.featuresSnapshot/);
  assert.match(resolver, /lifecycleTermsChanged/);
  assert.match(updater, /cannot be moved to another company/);
  assert.match(updater, /Create and activate a new subscription to change a linked plan/);
  assert.match(updater, /payment status of the current subscription cannot be edited/);
  assert.match(frontend, /editSubscriptionFields/);
  assert.match(frontend, /lockedCurrentFields/);
});

test("activation is transactional, snapshots current package limits and supersedes the previous current subscription", () => {
  const source = between(controller(), "const activateSubscriptionRecord", "const writeSubscriptionSecurityAudit");
  assert.match(source, /Only an active package can be activated/);
  assert.match(source, /payment must be Paid before activation/);
  assert.match(source, /Archived companies cannot activate subscriptions/);
  assert.match(source, /historical expired subscription cannot replace/);
  assert.match(source, /Only the latest expired company subscription can be activated/);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /Superseded/);
  assert.match(source, /maxUsersSnapshot/);
  assert.match(source, /maxStoresSnapshot/);
  assert.match(source, /featuresSnapshot/);
  assert.match(source, /currentSubscriptionId: row\.id/);
  assert.match(source, /subscriptionTrialEndsAt: null/);
});

test("renewal creates a linked paid transaction, activates it atomically and retains the source for history", () => {
  const source = between(controller(), "const renewSubscription", "const cancelSubscription");
  assert.match(source, /renewedFromId/);
  assert.match(source, /Renewal payment status must be Paid/);
  assert.match(source, /activateSubscriptionRecord\(tx, id/);
  assert.match(source, /openRenewal/);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /assertSubscriptionCanRenew/);
  assert.match(controller(), /Only the current company subscription can be renewed/);
  assert.match(controller(), /Only the latest expired company subscription can be renewed/);
  assert.match(source, /subscriptionStatus" = 'Renewed'/);
  assert.doesNotMatch(source, /DELETE FROM "SuperAdminPurchaseTransaction"/);
});

test("cancellation supports period-end and immediate modes without hard deleting subscription history", () => {
  const source = between(controller(), "const cancelSubscription", "const reconcileSubscriptions");
  assert.match(source, /Lifetime subscriptions must be cancelled immediately/);
  assert.match(source, /Only the current company subscription can be cancelled/);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /cancelAtPeriodEnd" = TRUE/);
  assert.match(source, /currentSubscriptionId: null/);
  assert.match(source, /revokeCompanySessions/);
  assert.doesNotMatch(source, /DELETE FROM "SuperAdminPurchaseTransaction"/);
});

test("reconcile never invents a paid auto-renewal and revokes expired tenant sessions", () => {
  const handler = between(controller(), "const reconcileSubscriptions", "const getSystemOverview");
  const source = lifecycle();
  assert.match(handler, /reconcileSubscriptionLifecycle/);
  assert.match(source, /'Renewal Due'/);
  assert.match(source, /'Pending'/);
  assert.match(source, /renewalDueCreated/);
  assert.match(source, /ON CONFLICT DO NOTHING/);
  assert.match(source, /FOR UPDATE OF company_row/);
  assert.match(source, /FOR UPDATE OF transaction_row/);
  assert.match(source, /Number\(created \|\| 0\)/);
  assert.match(source, /revokeCompanySessions/);
  assert.doesNotMatch(source, /'Paid'.*Automatic renewal/s);
});

test("scheduled reconciliation is deployable and writes a visible system activity", () => {
  const script = read("backend/scripts/reconcile-subscriptions.js");
  const pkg = JSON.parse(read("backend/package.json"));
  assert.equal(pkg.scripts["subscriptions:reconcile"], "node scripts/reconcile-subscriptions.js");
  assert.match(script, /reconcileSubscriptionLifecycle/);
  assert.match(script, /Scheduled Reconcile/);
  assert.match(script, /Subscription Scheduler/);
  assert.match(script, /prisma\.\$disconnect/);
});

test("subscription list exposes lifecycle filters and current-plan identity", () => {
  const source = controller();
  assert.match(source, /subscriptionLifecycleSql/);
  assert.match(source, /lifecycleStatus/);
  assert.match(source, /lifecycleStatuses/);
  assert.match(source, /AS "isCurrent"/);
  assert.match(source, /AS "canRenew"/);
  assert.match(source, /AS "canActivate"/);
  assert.match(source, /canRenew: Boolean\(row\.canRenew\)/);
  assert.match(source, /canActivate: Boolean\(row\.canActivate\)/);
});

test("package API accepts a bounded grace period", () => {
  const source = controller();
  assert.match(source, /gracePeriodDays/);
  assert.match(source, /Math\.min\(90/);
  const frontend = read("frontend/src/pages/superadmin/superAdminConfigs.jsx");
  assert.match(frontend, /Grace Period \(Days\)/);
  assert.match(frontend, /gracePeriodDays: 7/);
});

test("frontend exposes activation, renewal, cancellation and safe reconciliation actions", () => {
  const page = read("frontend/src/pages/superadmin/Subscriptions.jsx");
  const service = read("frontend/src/services/superAdminService.js");
  for (const token of ["handleActivateSubscription", "handleRenewSubscription", "handleCancelSubscription", "handleReconcileSubscriptions"]) {
    assert.match(page, new RegExp(token));
  }
  assert.match(page, /lifecycleFilter/);
  assert.match(page, /row\.isCurrent/);
  assert.match(page, /row\.canRenew/);
  assert.match(page, /row\.canActivate/);
  assert.match(service, /subscriptions\/\$\{id\}\/activate/);
  assert.match(service, /subscriptions\/\$\{id\}\/renew/);
  assert.match(service, /subscriptions\/\$\{id\}\/cancel/);
  assert.match(service, /subscriptions\/reconcile/);
});

test("public POS scanner tokens still enforce company subscription and POS entitlement", () => {
  const posController = read("backend/src/modules/pos/pos.controller.js");
  const scannerHandler = between(posController, "const submitPosRemoteScan", "const getPosOptions");
  assert.match(scannerHandler, /getCompanySubscriptionAccess\(session\.companyId\)/);
  assert.match(scannerHandler, /status\(402\)/);
  assert.match(scannerHandler, /isFeatureAllowed\(subscription, "pos"\)/);
  assert.match(scannerHandler, /PLAN_FEATURE_UNAVAILABLE/);
});

test("tenant frontend redirects blocked accounts and hides or rejects unentitled feature routes", () => {
  const api = read("frontend/src/lib/api.js");
  const permissions = read("frontend/src/utils/permissions.js");
  const route = read("frontend/src/routes/PermissionRoute.jsx");
  const app = read("frontend/src/App.jsx");
  assert.match(api, /status === 402/);
  assert.match(api, /zensoft:subscription-block/);
  assert.match(api, /subscription-required/);
  assert.match(permissions, /SUBSCRIPTION_FEATURE_BY_PATH/);
  assert.match(permissions, /hasSubscriptionFeature/);
  assert.match(route, /canAccessSubscriptionPath/);
  assert.match(app, /SubscriptionRequired/);
  assert.match(app, /SubscriptionBanner/);
});


test("subscription blocking cannot fall back to an offline authenticated session", () => {
  const authService = read("frontend/src/services/authService.js");
  const requiredPage = read("frontend/src/pages/SubscriptionRequired.jsx");
  const protectedRoute = read("frontend/src/routes/ProtectedRoute.jsx");
  assert.match(authService, /error\.response\?\.status/);
  assert.match(authService, /status === 402/);
  assert.match(authService, /return false/);
  assert.match(requiredPage, /__zensoftSubscriptionRedirecting = false/);
  assert.match(requiredPage, /sessionStorage\.removeItem\("zensoft:subscription-block"\)/);
  assert.match(protectedRoute, /zensoft:subscription-block/);
  assert.match(protectedRoute, /subscription-required/);
});
test("OpenAPI documents all subscription lifecycle operations and does not describe fake auto-payment", () => {
  const docs = read("backend/src/docs/api.docs.js");
  for (const endpoint of [
    "/super-admin/subscriptions/reconcile",
    "/super-admin/subscriptions/{id}/activate",
    "/super-admin/subscriptions/{id}/renew",
    "/super-admin/subscriptions/{id}/cancel",
  ]) {
    assert.ok(docs.includes(`\"${endpoint}\"`));
  }
  assert.match(docs, /Pending Renewal Due record/);
  assert.match(docs, /without recording a fake payment/);
});

const Module = require("node:module");
const prismaPath = path.join(root, "backend/src/config/prisma.js");
const subscriptionPolicyPath = path.join(root, "backend/src/utils/subscriptionPolicy.js");
const subscriptionLifecyclePath = path.join(root, "backend/src/utils/subscriptionLifecycle.js");
const middlewarePath = path.join(root, "backend/src/middleware/auth.middleware.js");
const settingsPath = path.join(root, "backend/src/utils/settingsPolicy.js");

const loadSubscriptionPolicy = (company) => {
  delete require.cache[subscriptionPolicyPath];
  const previousPrisma = require.cache[prismaPath];
  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: { company: { findUnique: async () => company } },
    children: [],
    paths: [],
  };
  try {
    return require(subscriptionPolicyPath);
  } finally {
    if (previousPrisma) require.cache[prismaPath] = previousPrisma;
    else delete require.cache[prismaPath];
  }
};

const subscriptionRow = (overrides = {}) => ({
  id: "sub-a",
  companyId: "company-a",
  packageId: "package-a",
  packageName: "Business",
  billingCycle: "Monthly",
  autoRenew: true,
  status: "Paid",
  subscriptionStatus: "Active",
  purchaseDate: new Date("2026-08-01T00:00:00Z"),
  activatedAt: new Date("2026-08-01T00:00:00Z"),
  expiryDate: new Date("2026-09-01T00:00:00Z"),
  graceEndsAt: new Date("2026-09-08T00:00:00Z"),
  cancelAtPeriodEnd: false,
  cancelledAt: null,
  maxUsersSnapshot: 12,
  maxStoresSnapshot: 3,
  featuresSnapshot: "POS, Inventory",
  package: { id: "package-a", packageName: "Business", maxUsers: 999, maxStores: 999, features: "all" },
  ...overrides,
});

test("runtime policy returns transition trial and immutable active entitlements", async () => {
  const trialPolicy = loadSubscriptionPolicy({
    id: "company-a",
    status: true,
    currentSubscriptionId: null,
    subscriptionTrialEndsAt: new Date("2026-08-20T00:00:00Z"),
    currentSubscription: null,
  });
  const trial = await trialPolicy.getCompanySubscriptionAccess("company-a", { now: new Date("2026-08-06T00:00:00Z") });
  assert.equal(trial.allowed, true);
  assert.equal(trial.state, "Trial");
  assert.ok(trial.entitlements.features.includes("all"));

  const activePolicy = loadSubscriptionPolicy({
    id: "company-a",
    status: true,
    currentSubscriptionId: "sub-a",
    subscriptionTrialEndsAt: null,
    currentSubscription: subscriptionRow(),
  });
  const active = await activePolicy.getCompanySubscriptionAccess("company-a", { now: new Date("2026-08-06T00:00:00Z") });
  assert.equal(active.allowed, true);
  assert.equal(active.state, "Active");
  assert.equal(active.entitlements.maxUsers, 12);
  assert.equal(active.entitlements.maxStores, 3);
  assert.deepEqual(active.entitlements.features.sort(), ["inventory", "pos"]);
});

test("runtime policy allows grace but blocks pending, cancelled and expired subscriptions", async () => {
  const cases = [
    [subscriptionRow({ expiryDate: new Date("2026-08-01T00:00:00Z"), graceEndsAt: new Date("2026-08-10T00:00:00Z") }), "Grace", true],
    [subscriptionRow({ subscriptionStatus: "Renewal Due" }), "Pending", false],
    [subscriptionRow({ subscriptionStatus: "Cancelled" }), "Cancelled", false],
    [subscriptionRow({ expiryDate: new Date("2026-07-01T00:00:00Z"), graceEndsAt: new Date("2026-07-08T00:00:00Z") }), "Expired", false],
  ];

  for (const [currentSubscription, state, allowed] of cases) {
    const runtimePolicy = loadSubscriptionPolicy({
      id: "company-a",
      status: true,
      currentSubscriptionId: "sub-a",
      subscriptionTrialEndsAt: null,
      currentSubscription,
    });
    const access = await runtimePolicy.getCompanySubscriptionAccess("company-a", { now: new Date("2026-08-06T00:00:00Z") });
    assert.equal(access.state, state);
    assert.equal(access.allowed, allowed);
  }
});

const makeTenantUser = () => ({
  id: "user-a",
  companyId: "company-a",
  roleId: "role-a",
  roleType: "ADMIN",
  authVersion: 1,
  status: "ACTIVE",
  company: { id: "company-a", status: true },
  department: null,
  employee: null,
  role: { id: "role-a", name: "Admin", permissions: [] },
});

const loadAuthForPlan = ({ subscription, url = "/products", method = "GET", count = 0 }) => {
  delete require.cache[middlewarePath];
  const previousPrisma = require.cache[prismaPath];
  const previousSettings = require.cache[settingsPath];
  const previousPolicy = require.cache[subscriptionPolicyPath];
  const user = makeTenantUser();

  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: {
      user: { findUnique: async () => user, count: async () => count },
      store: { count: async () => count },
    },
    children: [],
    paths: [],
  };
  require.cache[settingsPath] = {
    id: settingsPath,
    filename: settingsPath,
    loaded: true,
    exports: {
      getSettingsValues: async () => ({ maintenanceMode: false }),
      isMaintenanceRecoveryRequest: () => false,
      toBoolean: (value, fallback = false) => value === undefined ? fallback : Boolean(value),
    },
    children: [],
    paths: [],
  };
  const actualPolicy = loadSubscriptionPolicy({ id: "unused" });
  require.cache[subscriptionPolicyPath] = {
    id: subscriptionPolicyPath,
    filename: subscriptionPolicyPath,
    loaded: true,
    exports: {
      ...actualPolicy,
      getCompanySubscriptionAccess: async () => subscription,
    },
    children: [],
    paths: [],
  };

  const originalLoad = Module._load;
  Module._load = function mockLoad(request, parent, isMain) {
    if (request === "jsonwebtoken") {
      return { verify: () => ({ id: user.id, companyId: user.companyId, roleId: user.roleId, roleType: user.roleType, authVersion: user.authVersion }) };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const auth = require(middlewarePath).auth;
    return {
      auth,
      req: { method, originalUrl: url, headers: { authorization: "Bearer test" }, cookies: {} },
      restore: () => {
        delete require.cache[middlewarePath];
        if (previousPrisma) require.cache[prismaPath] = previousPrisma; else delete require.cache[prismaPath];
        if (previousSettings) require.cache[settingsPath] = previousSettings; else delete require.cache[settingsPath];
        if (previousPolicy) require.cache[subscriptionPolicyPath] = previousPolicy; else delete require.cache[subscriptionPolicyPath];
      },
    };
  } finally {
    Module._load = originalLoad;
  }
};

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; },
});

test("runtime auth returns 402 for expired entitlement and 403 for unavailable feature or exceeded plan limit", async () => {
  const base = {
    allowed: true,
    state: "Active",
    code: "SUBSCRIPTION_ACTIVE",
    message: "Subscription is active",
    entitlements: { maxUsers: 1, maxStores: 1, features: ["inventory"] },
  };

  const scenarios = [
    [{ ...base, allowed: false, state: "Expired", code: "SUBSCRIPTION_EXPIRED" }, "/products", "GET", 0, 402, "SUBSCRIPTION_EXPIRED"],
    [base, "/reports/sales-report", "GET", 0, 403, "PLAN_FEATURE_UNAVAILABLE"],
    [base, "/users", "POST", 1, 403, "PLAN_LIMIT_REACHED"],
  ];

  for (const [subscription, url, method, count, status, code] of scenarios) {
    const runtime = loadAuthForPlan({ subscription, url, method, count });
    const res = makeResponse();
    let nextCalls = 0;
    try {
      await runtime.auth(runtime.req, res, () => { nextCalls += 1; });
      assert.equal(res.statusCode, status);
      assert.equal(res.body?.code, code);
      assert.equal(nextCalls, 0);
    } finally {
      runtime.restore();
    }
  }
});

test("billing periods clamp end-of-month and leap-day renewals instead of skipping a month", () => {
  const runtimePolicy = loadSubscriptionPolicy({ id: "unused" });
  assert.equal(
    runtimePolicy.addBillingPeriod(new Date("2025-01-31T10:15:00Z"), "Monthly").toISOString(),
    "2025-02-28T10:15:00.000Z"
  );
  assert.equal(
    runtimePolicy.addBillingPeriod(new Date("2024-01-31T10:15:00Z"), "Monthly").toISOString(),
    "2024-02-29T10:15:00.000Z"
  );
  assert.equal(
    runtimePolicy.addBillingPeriod(new Date("2024-02-29T10:15:00Z"), "Yearly").toISOString(),
    "2025-02-28T10:15:00.000Z"
  );
  assert.equal(runtimePolicy.addBillingPeriod(new Date(), "Lifetime"), null);
});

test("historical renewed and superseded records remain historical in lifecycle filters", () => {
  const controllerSource = controller();
  const lifecycleSource = lifecycle();
  assert.match(lifecycleSource, /storedStatus === "superseded"/);
  assert.match(lifecycleSource, /storedStatus === "renewed"/);
  assert.match(controllerSource, /THEN 'Superseded'/);
  assert.match(controllerSource, /THEN 'Renewed'/);
});

test("active user and store limits are enforced on create and reactivation", () => {
  const policySource = policy();
  const middlewareSource = authMiddleware();
  const users = read("backend/src/modules/user/user.controller.js");
  const stores = read("backend/src/modules/store/store.controller.js");
  const frontendPermissions = read("frontend/src/utils/permissions.js");
  const usersPage = read("frontend/src/pages/userManagement/Users.jsx");
  const storesPage = read("frontend/src/pages/people/Store.jsx");

  assert.match(policySource, /activeWhere: \{ status: "ACTIVE" \}/);
  assert.match(policySource, /activeWhere: \{ status: true \}/);
  assert.match(policySource, /assertPlanResourceCapacity/);
  assert.match(middlewareSource, /\.\.\.limitCheck\.activeWhere/);
  assert.match(users, /existing\.status !== "ACTIVE"/);
  assert.match(users, /resource: "users"/);
  assert.match(stores, /parseStoreStatus/);
  assert.match(stores, /!existingStore\.status/);
  assert.match(stores, /resource: "stores"/);
  assert.doesNotMatch(stores, /status: Boolean\(status\)/);
  assert.match(frontendPermissions, /getSubscriptionCapacity/);
  assert.match(usersPage, /userCapacity\.reached/);
  assert.match(storesPage, /storeCapacity\.reached/);
});

test("subscription summary and tier distribution use current company entitlements, not historical renewals", () => {
  const source = controller();
  const summarySource = between(source, "const getSubscriptionCurrencySummary", "const getSubscriptionFilterOptions");
  const tierSource = between(source, "const getSubscriptionTiers", "const getSubscriptions");
  assert.match(summarySource, /company_row\."currentSubscriptionId"/);
  assert.match(summarySource, /transactionTotal/);
  assert.match(tierSource, /company_row\."currentSubscriptionId"/);
});


test("runtime reconciliation is idempotent-safe, creates pending renewal dues and revokes expired sessions", async () => {
  delete require.cache[subscriptionLifecyclePath];
  const previousPrisma = require.cache[prismaPath];
  const executed = [];
  const companiesCleared = [];
  const revoked = [];
  const currentRows = [
    subscriptionRow({ id: "active-sub", companyId: "active-company", subscriptionStatus: "Active" }),
    subscriptionRow({ id: "grace-sub", companyId: "grace-company", expiryDate: new Date("2026-08-01T00:00:00Z"), graceEndsAt: new Date("2026-08-10T00:00:00Z") }),
    subscriptionRow({ id: "expired-sub", companyId: "expired-company", expiryDate: new Date("2026-07-01T00:00:00Z"), graceEndsAt: new Date("2026-07-08T00:00:00Z") }),
  ];

  const tx = {
    $queryRawUnsafe: async (sql, ...args) => {
      if (sql.includes('FROM "Company" company_row')) {
        return currentRows.map((row) => ({ id: row.companyId, currentSubscriptionId: row.id }));
      }
      if (sql.includes('SELECT transaction_row.*')) {
        const match = currentRows.find((row) => row.id === args[0] && row.companyId === args[1]);
        return match ? [match] : [];
      }
      return [];
    },
    $executeRawUnsafe: async (sql, ...args) => {
      executed.push({ sql, args });
      return 1;
    },
    company: {
      updateMany: async (payload) => {
        companiesCleared.push(payload);
        return { count: 1 };
      },
    },
    user: {
      updateMany: async (payload) => {
        revoked.push(payload);
        return { count: 2 };
      },
    },
  };
  const fakePrisma = {
    $transaction: async (callback) => callback(tx),
  };
  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: fakePrisma,
    children: [],
    paths: [],
  };

  try {
    const { reconcileSubscriptionLifecycle } = require(subscriptionLifecyclePath);
    const summary = await reconcileSubscriptionLifecycle({
      client: fakePrisma,
      now: new Date("2026-08-06T00:00:00Z"),
      updatedById: "super-admin-a",
    });
    assert.deepEqual(summary, {
      reviewed: 3,
      active: 1,
      grace: 1,
      expired: 1,
      cancelled: 0,
      renewalDueCreated: 2,
      sessionsRevoked: 2,
    });
    const combinedSql = executed.map((entry) => entry.sql).join("\n");
    assert.match(combinedSql, /'Renewal Due'/);
    assert.match(combinedSql, /'Pending'/);
    assert.doesNotMatch(combinedSql, /'Paid'/);
    assert.equal(companiesCleared.length, 1);
    assert.equal(revoked.length, 1);
  } finally {
    delete require.cache[subscriptionLifecyclePath];
    if (previousPrisma) require.cache[prismaPath] = previousPrisma;
    else delete require.cache[prismaPath];
  }
});

test("runtime plan capacity counts only active users and stores", async () => {
  const runtimePolicy = loadSubscriptionPolicy({ id: "unused" });
  const calls = [];
  const client = {
    user: { count: async (query) => { calls.push(query); return 2; } },
    store: { count: async (query) => { calls.push(query); return 1; } },
  };
  const subscription = { entitlements: { maxUsers: 2, maxStores: 2 } };
  const users = await runtimePolicy.getPlanResourceCapacity({ companyId: "company-a", subscription, resource: "users", client });
  const stores = await runtimePolicy.getPlanResourceCapacity({ companyId: "company-a", subscription, resource: "stores", client });
  assert.equal(users.allowed, false);
  assert.equal(stores.allowed, true);
  assert.deepEqual(calls[0].where, { companyId: "company-a", status: "ACTIVE" });
  assert.deepEqual(calls[1].where, { companyId: "company-a", status: true });
});
