const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");
const schema = () => read("backend/prisma/schema.prisma");
const migration = () => read("backend/prisma/migrations/20260805110000_super_admin_data_integrity/migration.sql");

test("Prisma schema enforces unique package codes, canonical domains and transaction numbers", () => {
  const source = schema();
  assert.match(source, /model SuperAdminPackage[\s\S]*?packageCode\s+String\?\s+@unique/);
  assert.match(source, /model SuperAdminDomain[\s\S]*?normalizedDomain\s+String\?\s+@unique/);
  assert.match(source, /model SuperAdminPurchaseTransaction[\s\S]*?transactionNo\s+String\s+@unique/);
});

test("transactions have nullable database relations plus persisted subscription settings", () => {
  const source = schema();
  const block = source.slice(source.indexOf("model SuperAdminPurchaseTransaction"), source.indexOf("model SuperAdminActivityLog"));
  assert.match(block, /companyId\s+String\?/);
  assert.match(block, /packageId\s+String\?/);
  assert.match(block, /billingCycle\s+String\s+@default\("Monthly"\)/);
  assert.match(block, /autoRenew\s+Boolean\s+@default\(false\)/);
  assert.match(block, /SuperAdminTransactionCompany/);
  assert.match(block, /SuperAdminTransactionPackage/);
  assert.match(block, /onDelete: SetNull/);
});

test("migration preserves rows while canonicalizing and safely backfilling relations", () => {
  const source = migration();
  assert.doesNotMatch(source, /DELETE\s+FROM\s+"SuperAdmin(?:Package|Domain|PurchaseTransaction)"/i);
  assert.match(source, /ROW_NUMBER\(\) OVER \(PARTITION BY "packageCode"/);
  assert.match(source, /COALESCE\([\s\S]*?NULLIF\([\s\S]*?UPPER\([\s\S]*?'PKG'/);
  assert.match(source, /SuperAdminDomain_normalizedDomain_key/);
  assert.match(source, /NULLIF\(TRIM\("transactionNo"\), ''\)/);
  assert.match(source, /ROW_NUMBER\(\) OVER \(PARTITION BY "transactionNo"/);
  assert.match(source, /HAVING COUNT\(\*\) = 1/);
  assert.match(source, /SuperAdminPurchaseTransaction_companyId_fkey/);
  assert.match(source, /SuperAdminPurchaseTransaction_packageId_fkey/);
});

test("request-time table creation was removed in favor of migration readiness checks", () => {
  const source = controller();
  const ensureBlock = source.slice(source.indexOf("const ensureSuperAdminTables"), source.indexOf("const getActor"));
  assert.doesNotMatch(ensureBlock, /CREATE TABLE|ALTER TABLE|CREATE INDEX/i);
  assert.match(ensureBlock, /Database schema is out of date/);
  assert.match(ensureBlock, /normalizedDomain/);
  assert.match(ensureBlock, /autoRenew/);
});

test("controller normalizes identifiers and maps database uniqueness errors to conflicts", () => {
  const source = controller();
  assert.match(source, /const normalizePackageCode/);
  assert.match(source, /const normalizeDomainValue/);
  assert.match(source, /const normalizeTransactionNo/);
  assert.match(source, /Package code already exists/);
  assert.match(source, /Domain already exists/);
  assert.match(source, /Transaction number already exists/);
  assert.match(source, /res\.status\(409\)/);
});

test("new transactions resolve real company and package records and reject deleted companies", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const resolveTransactionReferences"), source.indexOf("const validatePayload"));
  assert.match(block, /prisma\.company\.findUnique/);
  assert.match(block, /SuperAdminDeletedCompany/);
  assert.match(block, /A valid company is required/);
  assert.match(block, /A valid package is required/);
  assert.match(block, /companyId: company\.id/);
  assert.match(block, /packageId: packageItem\.id/);
  assert.match(block, /const billingCycle = normalizeBillingCycle/);
  assert.match(block, /billingCycle,/);
  assert.match(block, /autoRenew:/);
});

test("transaction and subscription list responses include relation choices and tracked settings", () => {
  const source = controller();
  assert.match(source, /const getTransactionReferenceOptions/);
  assert.match(source, /referenceOptions/);
  assert.match(source, /LEFT JOIN "SuperAdminPackage" package_config ON package_config\."id" = t\."packageId"/);
  assert.match(source, /autoRenewEnabled: Boolean\(row\.autoRenew\)/);
});

test("frontend forms submit company and package IDs with billing cycle and auto-renew", () => {
  const generic = read("frontend/src/pages/superadmin/SuperAdminTablePage.jsx");
  const configs = read("frontend/src/pages/superadmin/superAdminConfigs.jsx");
  const subscriptions = read("frontend/src/pages/superadmin/Subscriptions.jsx");

  assert.match(generic, /referenceOptions/);
  assert.match(generic, /config\.getFormFields \? config\.getFormFields\(referenceOptions\)/);
  assert.match(generic, /field\?\.type === "select" && typeof value === "boolean"/);
  assert.match(configs, /name: "companyId"/);
  assert.match(configs, /name: "packageId"/);
  assert.match(configs, /name: "billingCycle"/);
  assert.match(configs, /name: "autoRenew"/);
  assert.match(subscriptions, /companyId: String\(payload\?\.companyId/);
  assert.match(subscriptions, /packageId: String\(payload\?\.packageId/);
  assert.match(subscriptions, /autoRenew: payload\?\.autoRenew === true \|\| payload\?\.autoRenew === "true"/);
});

test("OpenAPI documents relation-aware subscription transactions", () => {
  const docs = read("backend/src/docs/api.docs.js");
  const block = docs.slice(docs.indexOf('"SuperAdminTransactionPayload"'), docs.indexOf('"SupplierPayload"'));
  assert.match(block, /"companyId"/);
  assert.match(block, /"packageId"/);
  assert.match(block, /"billingCycle"/);
  assert.match(block, /"autoRenew"/);
  assert.match(block, /"minimum": 0/);
});


test("dashboard count helper remains defined after runtime DDL removal", () => {
  const source = controller();
  assert.match(source, /const SUPER_ADMIN_TABLES = new Set/);
  assert.match(source, /const rawCount = async \(table\)/);
  assert.match(source, /SUPER_ADMIN_TABLES\.has\(table\)/);
  assert.match(source, /rawCount\("SuperAdminPackage"\)/);
  assert.match(source, /rawCount\("SuperAdminDomain"\)/);
});

test("schema readiness converts only missing-table or missing-column errors into migration errors", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const getDatabaseErrorCode"), source.indexOf("const getActor"));
  assert.match(block, /\["42P01", "42703"\]/);
  assert.match(block, /if \(!\["42P01", "42703"\]\.includes\(getDatabaseErrorCode\(error\)\)\) throw error/);
});

test("company and package relations are authoritative across renames and legacy records", () => {
  const source = controller();
  assert.match(source, /transaction_row\."companyId" = c\."id"/);
  assert.match(source, /transaction_row\."companyId" IS NULL/);
  assert.match(source, /latestTransactions\.get\(company\.id\)/);
  assert.match(source, /WHERE "packageId" = \$2/);
  assert.match(source, /WHERE "companyId" = \$2/);
  assert.match(source, /resolvedCompanyName/);
  assert.match(source, /resolvedPackageName/);
});

test("subscription lists exclude soft-deleted related companies and forms wait for reference data", () => {
  const source = controller();
  const subscriptions = read("frontend/src/pages/superadmin/Subscriptions.jsx");
  const generic = read("frontend/src/pages/superadmin/SuperAdminTablePage.jsx");
  const configs = read("frontend/src/pages/superadmin/superAdminConfigs.jsx");
  const whereBlock = source.slice(source.indexOf("const buildSubscriptionWhere"), source.indexOf("const getSubscriptionCurrencySummary"));
  assert.match(whereBlock, /SuperAdminDeletedCompany/);
  assert.match(whereBlock, /deleted\."companyId" = t\."companyId"/);
  assert.match(configs, /requiresReferenceOptions: true/);
  assert.match(generic, /config\.requiresReferenceOptions/);
  assert.match(subscriptions, /Create at least one company and package before adding a subscription/);
});

test("migration and API use equivalent canonical domain rules", () => {
  const source = migration();
  assert.match(source, /SPLIT_PART[\s\S]*?'\?', 1/);
  assert.match(source, /SPLIT_PART[\s\S]*?'#', 1/);
  assert.match(source, /SPLIT_PART[\s\S]*?':', 1/);
  assert.match(source, /'\[\.\]\$', ''/);
  assert.match(controller(), /normalized\.split\(\/\[\/\?#\]\/, 1\)\[0\]\.split\(":", 1\)\[0\]/);
});


test("historical deleted-company rows are backfilled by ID before subscription isolation", () => {
  const source = migration();
  const companyBackfill = source.slice(source.indexOf("unique_company_names"), source.indexOf("unique_package_names"));
  assert.match(companyBackfill, /FROM "Company" c/);
  assert.doesNotMatch(companyBackfill, /WHERE d\."companyId" IS NULL/);
  assert.match(controller(), /getSubscriptionCurrencySummary[\s\S]*?SuperAdminDeletedCompany/);
  assert.match(controller(), /getMonthlyTransactionMetrics[\s\S]*?SuperAdminDeletedCompany/);
});


test("legacy duplicate domains remain editable until their canonical domain is changed", () => {
  const source = controller();
  const updateBlock = source.slice(source.indexOf("const updateResource"), source.indexOf("const deleteResource"));
  assert.match(updateBlock, /existingRows\[0\]\.normalizedDomain === null/);
  assert.match(updateBlock, /delete requestBody\.domain/);
  assert.match(updateBlock, /Legacy duplicate\/invalid domains/);
});

test("subscription trend charts exclude deleted companies and follow package relations", () => {
  const source = controller();
  const block = source.slice(source.indexOf("const getSubscriptions"), source.indexOf("const getSystemOverview"));
  assert.match(block, /LEFT JOIN "SuperAdminPackage" package_ref ON package_ref\."id" = transaction_row\."packageId"/);
  assert.match(block, /COALESCE\(package_ref\."packageName", transaction_row\."packageName"\)/);
  assert.match(block, /SuperAdminDeletedCompany/);
});

test("subscription revenue counts only paid or active records and active counts respect expiry", () => {
  const source = controller();
  const summaryBlock = source.slice(source.indexOf("const getSubscriptionCurrencySummary"), source.indexOf("const getSubscriptionFilterOptions"));
  assert.match(summaryBlock, /LOWER\("status"\) IN \('paid', 'active'\)[\s\S]*?SUM/);
  assert.match(summaryBlock, /lifecycle\."state" = 'Active'/);
  assert.match(summaryBlock, /lifecycle\."state" = 'Grace'/);
  assert.match(summaryBlock, /company_row\."currentSubscriptionId"/);
  assert.match(summaryBlock, /lifecycle\."expiryDate" <= NOW\(\) \+ INTERVAL '30 days'/);
  assert.match(source, /Referenced company or package no longer exists/);
});

test("migration synchronizes relation-backed display snapshots", () => {
  const source = migration();
  assert.match(source, /SET "companyName" = c\."name"/);
  assert.match(source, /SET[\s\S]*?"packageName" = p\."packageName"[\s\S]*?"billingCycle"/);
});
