"use strict";
const { permission, hasPermission, anyPermission } = require("../../middleware/permission.middleware");

// Share the controller's canonicalization to prevent alternate-spelling bypasses.
const normalizeSlug = (value = "") => String(value || "").trim().toLowerCase()
  .replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
const isFinancialSettings = (section, page) => {
  const s = normalizeSlug(section), p = normalizeSlug(page);
  return s === "financial" || (s === "system" && p === "currency");
};
const ADMIN_SECTIONS = ["general", "website", "app", "other"];
const SYSTEM_PAGES = ["security", "maintenance"];
const settingsPermission = (section, page, action) => {
  const s = normalizeSlug(section);
  if (isFinancialSettings(s, page)) return `settings.financial.${action}`;
  if (s === "system" && normalizeSlug(page) === "cloudinary-usage") return `settings.cloudinary.${action}`;
  if (s === "system" && normalizeSlug(page) === "email") return `settings.email.${action}`;
  if (s === "system" && normalizeSlug(page) === "audit-log") return `settings.audit.${action}`;
  if (s === "system" && normalizeSlug(page) === "backup") return `settings.backup.${action}`;
  if (s === "system" && SYSTEM_PAGES.includes(normalizeSlug(page))) return `settings.system.${action}`;
  return ADMIN_SECTIONS.includes(s) ? `settings.${s}.${action}` : `settings.${action}`;
};
const requireSettingsView = (req, res, next) =>
  permission(settingsPermission(req.params.section, req.params.page, "view"))(req, res, next);
const requireSettingsUpdate = (req, res, next) =>
  permission(settingsPermission(req.params.section, req.params.page, "update"))(req, res, next);

// Retain legacy aggregate entry permission but exclude every unauthorized administrative scope.
const restrictAggregateSettings = (where, user) => {
  const excluded = [];
  if (!hasPermission(user, "settings.financial.view")) excluded.push({ section: "financial" }, { section: "system", page: "currency" });
  for (const section of ADMIN_SECTIONS) if (!hasPermission(user, `settings.${section}.view`)) excluded.push({ section });
  if (!hasPermission(user, "settings.system.view")) excluded.push(...SYSTEM_PAGES.map(page => ({ section: "system", page })));
  if (!hasPermission(user, "settings.audit.view")) excluded.push({ section: "system", page: "audit-log" });
  if (!hasPermission(user, "settings.backup.view")) excluded.push({ section: "system", page: "backup" });
  if (!hasPermission(user, "settings.email.view")) excluded.push({ section: "system", page: "email" });
  if (!hasPermission(user, "settings.cloudinary.view")) excluded.push({ section: "system", page: "cloudinary-usage" });
  return excluded.length ? { ...where, NOT: { OR: excluded } } : where;
};

// Runtime reads are not full administrative settings. Legacy readers retain only
// the fields already used by existing application consumers; no new roles gain legacy access.
const RUNTIME_KEYS = Object.freeze({
  "app/basic": ["appName", "defaultLanding", "sessionTimeout", "autoRefreshDashboard"],
  "app/appearance": ["defaultTheme", "sidebarMode", "compactTable", "showAnimations"],
  "app/pos-settings": ["defaultPosMode"],
  "general/localization": ["timezone", "dateFormat", "timeFormat", "language"],
  "general/company-profile": ["companyName", "businessEmail", "businessPhone", "businessAddress", "primaryColor", "invoiceFooter"],
  "general/invoice-receipt": ["receiptNote", "showTaxOnInvoice"],
  "website/footer": ["footerText", "showPoweredBy"],
  "other/printer": ["defaultPrinter", "paperSize", "defaultPrintTemplate", "printCopies", "showQrOnPrint", "autoPrintReceipt", "printLogo"],
  "other/terms": ["saleTerms", "showTermsOnInvoice"],
});
const runtimeKeys = (section, page) => RUNTIME_KEYS[`${normalizeSlug(section)}/${normalizeSlug(page)}`] || null;
const requireRuntimeSettingsView = (req, res, next) => {
  const { section, page } = req.params;
  if (!runtimeKeys(section, page)) return res.status(404).json({ success: false, message: "Unknown runtime settings page" });
  return anyPermission(["settings.view", settingsPermission(section, page, "view")])(req, res, next);
};
const runtimeStoredKeys = keys => [...new Set(keys.flatMap(key => {
  const separated = key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return [key.toLowerCase(), separated, separated.replace(/-/g, "_")];
}))];
const projectRuntimeSettings = (rows, keys) => {
  const result = {};
  for (const key of keys) {
    const aliases = runtimeStoredKeys([key]);
    const row = rows.find(item => item.key === key.toLowerCase()) || rows.find(item => aliases.includes(item.key));
    if (!row) continue;
    let value;
    try { value = JSON.parse(row.value); } catch { value = row.value; }
    if (["string", "number", "boolean"].includes(typeof value)) result[key] = value;
  }
  return result;
};
module.exports = { normalizeSlug, isFinancialSettings, settingsPermission, requireSettingsView, requireSettingsUpdate, restrictAggregateSettings, runtimeKeys, runtimeStoredKeys, projectRuntimeSettings, requireRuntimeSettingsView };
