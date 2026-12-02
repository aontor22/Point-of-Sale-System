const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");

test("companies use bounded server pagination and fixed-query revenue aggregation", () => {
  const source = controller();
  assert.match(source, /const MAX_PAGE_SIZE = 100/);
  assert.match(source, /const getCompanies = async[\s\S]*?parsePagination\(req\.query\)/);
  assert.match(source, /const getCompanyRevenueMap[\s\S]*?prisma\.sale\.groupBy/);
  assert.match(source, /ORDER BY c\."createdAt" DESC, c\."id" ASC[\s\S]*?LIMIT \$\$\{values\.length \+ 1\} OFFSET \$\$\{values\.length \+ 2\}/);
  const formatter = source.slice(source.indexOf("const formatCompanyForSuperAdmin"), source.indexOf("const getDeletedCompanyIds"));
  assert.doesNotMatch(formatter, /prisma\./);
});

test("company and subscription filters are handled by backend queries", () => {
  const source = controller();
  assert.match(source, /const buildCompanyListWhere[\s\S]*?search, status, plan, startDate, endDate/);
  assert.match(source, /const buildSubscriptionWhere[\s\S]*?search, status, lifecycleStatus, plan, currency, paymentMethod, startDate, endDate/);
  assert.match(source, /filterOptions: \{ plans: planOptions \}/);
  assert.match(source, /getSubscriptionFilterOptions\(\)/);
  assert.match(source, /pagination: \{ total, page, limit, totalPages \}/);
});

test("subscription billing and auto-renew come from persisted subscription fields", () => {
  const source = controller();
  assert.match(source, /t\."billingCycle"/);
  assert.match(source, /billing: row\.resolvedBillingCycle \|\| row\.billingCycle \|\| "Monthly"/);
  assert.match(source, /autoRenew: row\.autoRenew \? "Yes" : "No"/);
  assert.match(source, /autoRenewEnabled: Boolean\(row\.autoRenew\)/);
  const subscriptionBlock = source.slice(source.indexOf("const getSubscriptions"), source.indexOf("const getSystemOverview"));
  assert.doesNotMatch(subscriptionBlock, /Enterprise.*Yearly/);
  assert.doesNotMatch(subscriptionBlock, /status.*Paid.*Yes/);
});

test("SaaS totals preserve currency boundaries", () => {
  const source = controller();
  assert.match(source, /revenueByCurrency/);
  assert.match(source, /monthlyRevenueByCurrency/);
  assert.match(source, /amountByCurrency/);
  assert.match(source, /revenueCurrency: primaryCurrency/);
  assert.match(source, /subscriptionRevenueCurrency: subscriptionSummary\.currency/);
});

test("all super-admin list pages export selected rows or all filtered pages", () => {
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");
  const subscriptions = read("frontend/src/pages/superadmin/Subscriptions.jsx");
  const generic = read("frontend/src/pages/superadmin/SuperAdminTablePage.jsx");
  const exporter = read("frontend/src/utils/superAdminExport.js");

  for (const source of [companies, subscriptions, generic]) {
    assert.match(source, /fetchAllSuperAdminRows/);
    assert.match(source, /selectedRows/);
    assert.match(source, /exportSuperAdminRows/);
  }
  assert.match(exporter, /const concurrency = 4/);
  assert.match(exporter, /for \(let startPage = 2; startPage <= totalPages; startPage \+= concurrency\)/);
  assert.match(exporter, /Promise\.all/);
  assert.match(exporter, /Export is limited to/);
  assert.match(exporter, /XLSX\.writeFile/);
  assert.match(exporter, /autoTable\(doc/);
});

test("generic packages, domains, transactions and activity pages expose real server filters", () => {
  const source = controller();
  const configs = read("frontend/src/pages/superadmin/superAdminConfigs.jsx");
  const generic = read("frontend/src/pages/superadmin/SuperAdminTablePage.jsx");

  assert.match(source, /filterFields: \{ billingCycle: "billingCycle" \}/);
  assert.match(source, /filterFields: \{ provider: "provider", plan: "plan", sslStatus: "sslStatus" \}/);
  assert.match(source, /filterFields: \{ packageName: "packageName", paymentMethod: "paymentMethod", currency: "currency" \}/);
  assert.match(source, /const getResourceFilterOptions/);
  assert.match(source, /filterOptions: \{ modules:/);
  assert.match(configs, /key: "billingCycle"/);
  assert.match(configs, /key: "sslStatus"/);
  assert.match(configs, /key: "packageName"/);
  assert.match(configs, /key: "module"/);
  assert.match(generic, /filterOptions\[filter\.optionsKey \|\| filter\.key\]/);
});

test("date range parameters are calendar-date safe", () => {
  const source = controller();
  const companies = read("frontend/src/pages/superadmin/Companies.jsx");
  const subscriptions = read("frontend/src/pages/superadmin/Subscriptions.jsx");
  const generic = read("frontend/src/pages/superadmin/SuperAdminTablePage.jsx");

  assert.match(source, /isDateOnly = \/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\//);
  assert.match(source, /date\.setUTCHours\(23, 59, 59, 999\)/);
  for (const frontend of [companies, subscriptions, generic]) {
    assert.match(frontend, /const toDateParam = \(date\)/);
    assert.doesNotMatch(frontend, /params\.startDate = startDate\.toISOString/);
    assert.doesNotMatch(frontend, /query\.startDate = startDate\.toISOString/);
  }
});

test("deleted companies are excluded from dashboard and overview company-scoped totals", () => {
  const source = controller();
  const dashboard = source.slice(source.indexOf("const getSuperAdminDashboard"), source.indexOf("const normalizeCompanyStatus"));
  const overview = source.slice(source.indexOf("const getSystemOverview"), source.indexOf("const getActivityLog"));
  assert.match(dashboard, /deletedIds/);
  assert.match(dashboard, /visibleCompanyWhere/);
  assert.match(dashboard, /visibleCompanyIdWhere/);
  assert.match(overview, /deletedIds/);
  assert.match(overview, /visibleCompanyWhere/);
  assert.match(overview, /visibleCompanyIdWhere/);
});
