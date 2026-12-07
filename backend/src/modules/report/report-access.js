"use strict";
const { hasPermission } = require("../../middleware/permission.middleware");
const REPORT_OPTIONS = Object.freeze({
  "sales": Object.freeze(["stores", "products"]),
  "purchases": Object.freeze(["stores", "products"]),
  "inventory": Object.freeze(["categories", "products", "units"]),
  "invoices": Object.freeze(["customers"]),
  "suppliers": Object.freeze(["suppliers"]),
  "customers": Object.freeze(["customers"]),
  "products": Object.freeze(["stores", "categories", "brands", "products"]),
  "expenses": Object.freeze([]),
  "incomes": Object.freeze([]),
  "taxes": Object.freeze(["customers"]),
  "profit-loss": Object.freeze([]),
  "annual": Object.freeze([]),
 });
const REPORT_KEYS = Object.freeze(Object.keys(REPORT_OPTIONS));
const normalizeKey = value => typeof value === "string" ? value.trim().toLowerCase() : null;
const knownKey = key => Object.hasOwn(REPORT_OPTIONS, key);
const deny = (res, status, message) => res.status(status).json({ success: false, message });
const permitted = (user, key, action) => knownKey(key) && hasPermission(user, `reports.${key}.${action}`);
const requireReportTenant = (req, res, next) => {
  if (!req.user) return deny(res, 401, "Unauthorized");
  if (typeof req.user.companyId !== "string" || !req.user.companyId.trim()) return deny(res, 403, "Tenant company required for reports");
  return next();
};
const requireReportExport = (req, res, next) => {
  if (!req.user) return deny(res, 401, "Unauthorized");
  const key = normalizeKey(req.params.reportKey);
  if (!knownKey(key)) return deny(res, 404, "Unsupported report type");
  if (!permitted(req.user, key, "view") || !permitted(req.user, key, "export")) return deny(res, 403, "Forbidden report export");
  return next();
};
const requireReportOptions = (req, res, next) => {
  if (!req.user) return deny(res, 401, "Unauthorized");
  const raw = req.query.reportKey;
  const key = normalizeKey(raw);
  if (raw !== undefined && !knownKey(key)) return deny(res, 400, "Unsupported report type");
  const allowed = (raw === undefined ? REPORT_KEYS : [key]).filter(k => permitted(req.user, k, "view"));
  if (!allowed.length) return deny(res, 403, "Forbidden report options");
  req.reportOptionKeys = new Set(allowed.flatMap(k => REPORT_OPTIONS[k]));
  return next();
};
module.exports = { REPORT_KEYS, REPORT_OPTIONS, requireReportTenant, requireReportExport, requireReportOptions };
