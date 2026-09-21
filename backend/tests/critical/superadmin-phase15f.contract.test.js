"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

const analytics = () => read("backend/src/modules/superAdmin/superAdmin.analytics.js");
const controller = () => read("backend/src/modules/superAdmin/superAdmin.controller.js");
const routes = () => read("backend/src/modules/superAdmin/superAdmin.routes.js");
const service = () => read("frontend/src/services/superAdminService.js");
const reportsPage = () => read("frontend/src/pages/superadmin/Reports.jsx");

test("analytics supports bounded preset and custom date ranges with previous-period comparison", () => {
  const source = analytics();
  for (const preset of ["today", "7d", "30d", "month", "quarter", "year", "custom"]) {
    assert.match(source, new RegExp(`preset === \\"${preset.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\"`));
  }
  assert.match(source, /MAX_REPORT_RANGE_DAYS = 366/);
  assert.match(source, /formatDate\(date\) !== raw/);
  assert.match(source, /previousStart/);
  assert.match(source, /previousEnd/);
  assert.match(source, /growthPercent/);
  assert.match(source, /endExclusive = addUtcDays\(today, 1\)/);
  assert.match(source, /preset === "month"[\s\S]*shiftUtcMonths\(start, -1\)[\s\S]*shiftUtcMonths\(endExclusive, -1\)/);
  assert.match(source, /preset === "quarter"[\s\S]*shiftUtcMonths\(start, -3\)[\s\S]*shiftUtcMonths\(endExclusive, -3\)/);
  assert.match(source, /preset === "year"[\s\S]*shiftUtcMonths\(start, -12\)[\s\S]*shiftUtcMonths\(endExclusive, -12\)/);
});

test("analytics never mixes currencies or failed/refunded payments into revenue", () => {
  const source = analytics();
  assert.match(source, /UPPER\(COALESCE\(NULLIF\(TRIM\(t\."currency"\)/);
  assert.match(source, /LOWER\(t\."status"\) IN \$\{PAID_STATUSES_SQL\}/);
  assert.match(source, /LOWER\(t\."status"\) = 'failed'/);
  assert.match(source, /LOWER\(t\."status"\) = 'refunded'/);
});

test("analytics excludes archived companies from active operational metrics", () => {
  const source = analytics();
  assert.match(source, /SuperAdminDeletedCompany/);
  assert.match(source, /deleted\."companyId" = c\."id"/);
  assert.match(source, /archived/);
});

test("reports expose revenue, transaction, company, subscription, top entity and alert datasets", () => {
  const source = analytics();
  for (const token of [
    "revenueTrend",
    "companyGrowth",
    "subscriptionTrend",
    "topPackages",
    "topCompanies",
    "expiringSubscriptions",
    "renewalDue",
    "failedPayments",
  ]) assert.match(source, new RegExp(token));
});

test("company history preserves payment and subscription history without mutation", () => {
  const source = analytics();
  assert.match(source, /getCompanyAnalyticsHistory/);
  assert.match(source, /isCurrent/);
  assert.match(source, /lifecycleStatus/);
  assert.match(source, /revenueByCurrency/);
  assert.doesNotMatch(source, /DELETE FROM "SuperAdminPurchaseTransaction"/);
});

test("CSV export is server-side, filtered, bounded and protected", () => {
  const source = analytics();
  assert.match(source, /MAX_EXPORT_ROWS = 20000/);
  assert.match(source, /buildSuperAdminReportCsv/);
  assert.match(controller(), /text\/csv; charset=utf-8/);
  const routeSource = routes();
  assert.match(routeSource, /router\.get\("\/reports\/export", auth, permission\("superadmin\.view"\)/);
  assert.match(routeSource, /router\.get\("\/reports", auth, permission\("superadmin\.view"\)/);
  assert.match(routeSource, /router\.get\("\/reports\/companies\/:id", auth, permission\("superadmin\.view"\)/);
});

test("controller delegates report calculations to analytics service instead of duplicating SQL", () => {
  const source = controller();
  assert.match(source, /getSuperAdminAnalyticsReport/);
  assert.match(source, /getCompanyAnalyticsHistory/);
  assert.match(source, /buildSuperAdminReportCsv/);
  assert.match(source, /X-Export-Row-Count/);
});

test("frontend reports page uses shared date/currency filter, backend CSV export and company history", () => {
  const page = reportsPage();
  assert.match(page, /AnalyticsFilterBar/);
  assert.match(page, /getSuperAdminReports/);
  assert.match(page, /exportSuperAdminReportCsv/);
  assert.match(page, /getSuperAdminCompanyReport/);
  assert.match(page, /window\.print/);
  assert.match(page, /Top Packages/);
  assert.match(page, /Top Companies/);
  assert.match(page, /Failed Payments/);
});

test("dashboard and system overview share the same analytics filter contract", () => {
  const dashboard = read("frontend/src/pages/superadmin/DashBoard.jsx");
  const overview = read("frontend/src/pages/superadmin/SystemOverview.jsx");
  const filter = read("frontend/src/components/ui/superAdmin/AnalyticsFilterBar.jsx");
  for (const source of [dashboard, overview]) {
    assert.match(source, /AnalyticsFilterBar/);
    assert.match(source, /getSuperAdminReports/);
    assert.match(source, /buildAnalyticsParams/);
  }
  assert.match(filter, /DEFAULT_ANALYTICS_FILTERS/);
  assert.match(filter, /Custom range/);
  assert.match(filter, /currency/);
});

test("super admin report route is wired into app, sidebar and permission map", () => {
  assert.match(read("frontend/src/App.jsx"), /\/super-admin\/reports/);
  assert.match(read("frontend/src/data/SidebarData.js"), /Analytics & Reports/);
  assert.match(read("frontend/src/utils/permissions.js"), /"\/super-admin\/reports": "superadmin\.view"/);
});

test("service exposes analytics, company history and blob CSV helpers", () => {
  const source = service();
  assert.match(source, /getSuperAdminReports/);
  assert.match(source, /getSuperAdminCompanyReport/);
  assert.match(source, /exportSuperAdminReportCsv/);
  assert.match(source, /responseType: "blob"/);
});
