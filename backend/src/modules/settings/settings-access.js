"use strict";
const { permission, hasPermission } = require("../../middleware/permission.middleware");

// Share the controller's canonicalization to prevent alternate-spelling bypasses.
const normalizeSlug = (value = "") => String(value || "").trim().toLowerCase()
  .replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
const isFinancialSettings = (section, page) => {
  const s = normalizeSlug(section), p = normalizeSlug(page);
  return s === "financial" || (s === "system" && p === "currency");
};
const settingsPermission = (section, page, action) =>
  isFinancialSettings(section, page) ? `settings.financial.${action}` : `settings.${action}`;
const requireSettingsView = (req, res, next) =>
  permission(settingsPermission(req.params.section, req.params.page, "view"))(req, res, next);
const requireSettingsUpdate = (req, res, next) =>
  permission(settingsPermission(req.params.section, req.params.page, "update"))(req, res, next);

// The legacy aggregate endpoint remains available, but must not bypass the new
// financial view grant, even with section/page query filters.
const restrictAggregateSettings = (where, user) => hasPermission(user, "settings.financial.view")
  ? where
  : { ...where, NOT: { OR: [{ section: "financial" }, { section: "system", page: "currency" }] } };

module.exports = { normalizeSlug, isFinancialSettings, settingsPermission, requireSettingsView, requireSettingsUpdate, restrictAggregateSettings };
