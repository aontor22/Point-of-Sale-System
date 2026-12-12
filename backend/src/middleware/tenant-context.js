"use strict";

// Route-local auth runs after Express has matched the router and route.
// Use the matched mount, never a companyId supplied in query/body or URL.
const TENANT_MOUNTS = new Set([
  "/api/billers",
  "/api/brands",
  "/api/categories",
  "/api/customers",
  "/api/finance",
  "/api/hrm",
  "/api/ledgers",
  "/api/manufacturing",
  "/api/pos",
  "/api/products",
  "/api/promo",
  "/api/purchases",
  "/api/reports",
  "/api/sales",
  "/api/stock",
  "/api/stock-alert-settings",
  "/api/stores",
  "/api/sub-categories",
  "/api/suppliers",
  "/api/units",
  "/api/warehouses",
  "/api/warranties"
]);
const PLATFORM_SHARED_MOUNTS = new Set(["/api/audit-logs", "/api/topbar", "/api/users", "/api/roles", "/api/currency"]);
const STATELESS_PRODUCT_READS = new Set(["/generate/item-code", "/import/template"]);
const normalized = value => typeof value === "string" ? value.replace(/\/$/, "").toLowerCase() : "";
function requiresCompanyContext(req) {
  const mount = normalized(req.baseUrl);
  if (PLATFORM_SHARED_MOUNTS.has(mount)) return req.user?.roleType !== "SUPER_ADMIN";
  if (!TENANT_MOUNTS.has(mount)) return false;
  // These two existing product utilities are stateless and return no tenant data.
  if (mount === "/api/products" && ["GET", "HEAD"].includes(req.method) && STATELESS_PRODUCT_READS.has(normalized(req.route?.path))) return false;
  return true;
}
function missingCompanyContext(req) {
  return requiresCompanyContext(req) && !(typeof req.user?.companyId === "string" && req.user.companyId.trim());
}
module.exports = { requiresCompanyContext, missingCompanyContext };
