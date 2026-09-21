const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");
const schema = () => read("backend/prisma/schema.prisma");
const migration = () => read("backend/prisma/migrations/20260805213000_company_lifecycle_owner_security/migration.sql");

test("schema stores one explicit company owner and a revocable authentication version", () => {
  const source = schema();
  const companyBlock = source.slice(source.indexOf("model Company"), source.indexOf("model User"));
  const userBlock = source.slice(source.indexOf("model User"), source.indexOf("model Role"));
  assert.match(companyBlock, /ownerUserId\s+String\?\s+@unique/);
  assert.match(companyBlock, /@relation\("CompanyOwner"/);
  assert.match(userBlock, /authVersion\s+Int\s+@default\(0\)/);
  assert.match(userBlock, /ownedCompany\s+Company\?\s+@relation\("CompanyOwner"\)/);
});

test("lifecycle migration is additive, backfills deterministic owners and never deletes tenant data", () => {
  const source = migration();
  assert.match(source, /ADD COLUMN IF NOT EXISTS "authVersion"/);
  assert.match(source, /ADD COLUMN IF NOT EXISTS "ownerUserId"/);
  assert.match(source, /ROW_NUMBER\(\) OVER/);
  assert.match(source, /PARTITION BY u\."companyId"/);
  assert.match(source, /Company_ownerUserId_key/);
  assert.match(source, /ON DELETE SET NULL/);
  assert.doesNotMatch(source, /DELETE\s+FROM/i);
  assert.doesNotMatch(source, /DROP\s+(TABLE|COLUMN)/i);
});

test("new JWTs carry authVersion and middleware rejects revoked or changed session contexts", () => {
  const authController = read("backend/src/modules/auth/auth.controller.js");
  const middleware = read("backend/src/middleware/auth.middleware.js");
  assert.match(authController, /authVersion: Number\(user\.authVersion \|\| 0\)/);
  assert.match(middleware, /tokenAuthVersion !== userAuthVersion/);
  assert.match(middleware, /SESSION_REVOKED/);
  assert.match(middleware, /tokenCompanyId !== currentCompanyId/);
  assert.match(middleware, /SESSION_CONTEXT_CHANGED/);
  assert.match(middleware, /decoded\.roleId/);
  assert.match(middleware, /decoded\.roleType/);
  assert.match(middleware, /user\.companyId && !user\.company/);
});

test("company lifecycle endpoint changes status transactionally and revokes every tenant session", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const updateCompanyLifecycle"), source.indexOf("const resetCompanyOwnerPassword"));
  assert.match(block, /prisma\.\$transaction/);
  assert.match(block, /getManagedCompany/);
  assert.match(block, /data: \{ status: desiredStatus \}/);
  assert.match(block, /revokeCompanySessions/);
  assert.match(block, /all previous tenant sessions were revoked/);
  assert.match(block, /Company is already/);
});

test("generic company status updates cannot bypass session revocation", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const updateCompany = async"), source.indexOf("const updateCompanyLifecycle"));
  assert.match(block, /lifecycleChanged/);
  assert.match(block, /revokeCompanySessions\(tx, req\.params\.id\)/);
  assert.match(block, /writeCompanySecurityAudit/);
});

test("archive is a soft lifecycle action that preserves records and revokes access", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const deleteCompany = async"), source.indexOf("const buildSubscriptionWhere"));
  assert.match(block, /data: \{ status: false \}/);
  assert.match(block, /revokeCompanySessions/);
  assert.match(block, /INSERT INTO "SuperAdminDeletedCompany"/);
  assert.match(block, /data was preserved/);
  assert.doesNotMatch(block, /company\.delete|DELETE FROM "Company"/);
  assert.match(block, /Company archived successfully/);
});

test("owner password reset enforces policy, hashes the password and revokes old sessions", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const resetCompanyOwnerPassword"), source.indexOf("const transferCompanyOwnership"));
  assert.match(block, /getSecurityPolicy/);
  assert.match(block, /validatePasswordAgainstPolicy/);
  assert.match(block, /bcrypt\.hash/);
  assert.match(block, /authVersion: \{ increment: 1 \}/);
  assert.match(block, /passwordGenerated: !requestedPassword/);
  assert.doesNotMatch(block, /password: plainPassword/);
});

test("ownership transfer is same-company only, rejects duplicate or inactive owners and revokes both sides", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const transferCompanyOwnership"), source.indexOf("const deleteCompany"));
  assert.match(block, /targetUser\.companyId !== req\.params\.id/);
  assert.match(block, /New owner email belongs to another company/);
  assert.match(block, /This user is already the company owner/);
  assert.match(block, /new owner account must be active/);
  assert.match(block, /provisionCompanyOwner/);
  assert.match(block, /id: \{ in: sessionIds \}/);
  assert.match(block, /authVersion: \{ increment: 1 \}/);
  assert.match(block, /Transfer Ownership/);
});

test("owner maintenance always assigns the explicit company owner and revokes changed credentials", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const provisionCompanyOwner"), source.indexOf("const mapCompanyProvisioningError"));
  assert.match(block, /sessionContextChanged/);
  assert.match(block, /authVersion: \{ increment: 1 \}/);
  assert.match(block, /data: \{ ownerUserId: owner\.id \}/);
  assert.match(block, /sessionRevoked: sessionContextChanged/);
});

test("lifecycle, reset and ownership routes are permission-protected", () => {
  const routes = read("backend/src/modules/superAdmin/superAdmin.routes.js");
  assert.match(routes, /patch\("\/companies\/:id\/lifecycle"[\s\S]*?permission\("superadmin\.manage"\)/);
  assert.match(routes, /post\("\/companies\/:id\/owner\/reset-password"[\s\S]*?permission\("superadmin\.manage"\)/);
  assert.match(routes, /put\("\/companies\/:id\/owner"[\s\S]*?permission\("superadmin\.manage"\)/);
});

test("frontend exposes confirmed lifecycle, password reset, ownership transfer and archive actions", () => {
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");
  const lifecycleModal = read("frontend/src/components/ui/superAdmin/Company/CompanyLifecycleModal.jsx");
  const service = read("frontend/src/services/superAdminService.js");
  assert.match(companies, /Reset Owner Password/);
  assert.match(companies, /Transfer Ownership/);
  assert.match(companies, /Suspend Company/);
  assert.match(companies, /Reactivate Company/);
  assert.match(companies, /Archive Company/);
  assert.match(companies, /CompanyLifecycleModal/);
  assert.match(lifecycleModal, /soft archive/i);
  assert.match(lifecycleModal, /sessions will be revoked/i);
  assert.match(service, /\/lifecycle/);
  assert.match(service, /owner\/reset-password/);
  assert.match(service, /\/owner`/);
});

test("ordinary edit form cannot silently send lifecycle status", () => {
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");
  const editFields = companies.slice(companies.indexOf("const companyEditFields"), companies.indexOf("const ownerPasswordResetFields"));
  assert.doesNotMatch(editFields, /companyStatusField/);
  assert.match(companies, /if \(mode === "edit"\)[\s\S]*?delete requestPayload\.status/);
});

test("credential modal supports reset and transfer responses without inventing a password", () => {
  const modal = read("frontend/src/components/ui/superAdmin/Company/CompanyProvisioningModal.jsx");
  assert.match(modal, /password-reset/);
  assert.match(modal, /ownership-transfer/);
  assert.match(modal, /data\.temporaryPassword \?/);
  assert.match(modal, /No new password was issued/);
  assert.match(modal, /Previous affected sessions were revoked/);
});


test("company creation and owner detail changes write protected security audits", () => {
  const source = controller();
  const createBlock = source.slice(source.indexOf("const createCompany = async"), source.indexOf("const getManagedCompany"));
  const updateBlock = source.slice(source.indexOf("const updateCompany = async"), source.indexOf("const updateCompanyLifecycle"));
  assert.match(createBlock, /writeCompanySecurityAudit/);
  assert.match(createBlock, /statusCode: 201/);
  assert.match(createBlock, /ownerEmail: provisioning\.owner\.email/);
  assert.match(updateBlock, /action: "Owner Update"/);
  assert.match(updateBlock, /passwordChanged: Boolean\(provisioning\.passwordChanged\)/);
  assert.match(updateBlock, /sessionsRevoked: Boolean\(provisioning\.sessionRevoked\)/);
});

test("security actions write both visible Super Admin activity and protected audit records", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const writeCompanySecurityAudit"), source.indexOf("const formatOwnerProvisioning"));
  assert.match(block, /createActivityLog/);
  assert.match(block, /createAuditLog/);
  assert.match(block, /requiredForSecurity: true/);
  assert.match(block, /entityType: "company"/);
});

test("OpenAPI documents lifecycle, reset, transfer and soft archive behavior", () => {
  const docs = read("backend/src/docs/api.docs.js");
  assert.match(docs, /SuperAdminCompanyLifecyclePayload/);
  assert.match(docs, /SuperAdminOwnerPasswordResetPayload/);
  assert.match(docs, /SuperAdminOwnershipTransferPayload/);
  assert.match(docs, /"\/super-admin\/companies\/\{id\}\/lifecycle"/);
  assert.match(docs, /"\/super-admin\/companies\/\{id\}\/owner\/reset-password"/);
  assert.match(docs, /"\/super-admin\/companies\/\{id\}\/owner"/);
  assert.match(docs, /Soft-archives the company/);
});

const Module = require("node:module");

const middlewarePath = path.join(root, "backend/src/middleware/auth.middleware.js");
const prismaPath = path.join(root, "backend/src/config/prisma.js");
const settingsPath = path.join(root, "backend/src/utils/settingsPolicy.js");
const subscriptionPolicyPath = path.join(root, "backend/src/utils/subscriptionPolicy.js");

const loadAuthMiddleware = ({ decoded, user, subscription = null }) => {
  delete require.cache[middlewarePath];
  const previousPrisma = require.cache[prismaPath];
  const previousSettings = require.cache[settingsPath];
  const previousSubscriptionPolicy = require.cache[subscriptionPolicyPath];

  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: {
      user: { findUnique: async () => user },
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
  require.cache[subscriptionPolicyPath] = {
    id: subscriptionPolicyPath,
    filename: subscriptionPolicyPath,
    loaded: true,
    exports: {
      getCompanySubscriptionAccess: async () => subscription || ({
        allowed: true,
        state: "Active",
        code: null,
        message: "Subscription is active",
        features: ["all"],
        maxUsers: 100,
        maxStores: 100,
      }),
      getRequiredFeatureForRequest: () => null,
      isFeatureAllowed: () => true,
      getLimitCheck: () => null,
    },
    children: [],
    paths: [],
  };

  const originalLoad = Module._load;
  Module._load = function mockLoad(request, parent, isMain) {
    if (request === "jsonwebtoken") {
      return { verify: () => decoded };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    return require(middlewarePath).auth;
  } finally {
    Module._load = originalLoad;
    if (previousPrisma) require.cache[prismaPath] = previousPrisma;
    else delete require.cache[prismaPath];
    if (previousSettings) require.cache[settingsPath] = previousSettings;
    else delete require.cache[settingsPath];
    if (previousSubscriptionPolicy) require.cache[subscriptionPolicyPath] = previousSubscriptionPolicy;
    else delete require.cache[subscriptionPolicyPath];
  }
};

const makeAuthRequest = () => ({
  method: "GET",
  headers: { authorization: "Bearer test-token" },
  cookies: {},
});

const makeAuthResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; },
});

const makeTenantUser = (overrides = {}) => ({
  id: "user-a",
  companyId: "company-a",
  roleId: "role-a",
  roleType: "ADMIN",
  authVersion: 2,
  status: "ACTIVE",
  company: { id: "company-a", status: true },
  department: null,
  employee: null,
  role: { id: "role-a", name: "Admin", permissions: [] },
  ...overrides,
});

const makeDecodedSession = (overrides = {}) => ({
  id: "user-a",
  companyId: "company-a",
  roleId: "role-a",
  roleType: "ADMIN",
  authVersion: 2,
  ...overrides,
});

test("auth middleware rejects a JWT whose auth version was revoked", async () => {
  const auth = loadAuthMiddleware({
    decoded: makeDecodedSession({ authVersion: 1 }),
    user: makeTenantUser(),
  });
  const res = makeAuthResponse();
  let nextCalls = 0;

  await auth(makeAuthRequest(), res, () => { nextCalls += 1; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body?.code, "SESSION_REVOKED");
  assert.equal(nextCalls, 0);
});

test("auth middleware blocks an inactive company even when the JWT context matches", async () => {
  const auth = loadAuthMiddleware({
    decoded: makeDecodedSession(),
    user: makeTenantUser({ company: { id: "company-a", status: false } }),
  });
  const res = makeAuthResponse();
  let nextCalls = 0;

  await auth(makeAuthRequest(), res, () => { nextCalls += 1; });

  assert.equal(res.statusCode, 403);
  assert.match(res.body?.message || "", /company account is inactive/i);
  assert.equal(nextCalls, 0);
});

test("auth middleware accepts a matching active tenant session", async () => {
  const auth = loadAuthMiddleware({
    decoded: makeDecodedSession(),
    user: makeTenantUser(),
  });
  const req = makeAuthRequest();
  const res = makeAuthResponse();
  let nextCalls = 0;

  await auth(req, res, () => { nextCalls += 1; });

  assert.equal(nextCalls, 1);
  assert.equal(req.user?.id, "user-a");
  assert.equal(res.body, null);
});
