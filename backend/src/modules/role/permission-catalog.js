"use strict";

// Versioned catalog snapshots are immutable after their migration ships.
// Later modules add a new snapshot/migration and extend this manifest.
const V1 = require("./permission-catalog.v1.json");
const HRM_REFERENCE_V1 = require("./permission-catalog.hrm-reference.v1.json");
const HRM_EMPLOYEES_V1 = require("./permission-catalog.hrm-employees.v1.json");
const HRM_ATTENDANCE_READ_V1 = require("./permission-catalog.hrm-attendance-read.v1.json");
const HRM_ATTENDANCE_WRITE_V1 = require("./permission-catalog.hrm-attendance-write.v1.json");
const HRM_LEAVES_V1 = require("./permission-catalog.hrm-leaves.v1.json");
const HRM_PAYROLL_WRITE_V1 = require("./permission-catalog.hrm-payroll-write.v1.json");
const POS_SCANNER_V1 = require("./permission-catalog.pos-scanner.v1.json");
const PURCHASES_V1 = require("./permission-catalog.purchases.v1.json");
const PRODUCTS_IMPORT_V1 = require("./permission-catalog.products-import.v1.json");
const PRODUCTS_PRINT_V1 = require("./permission-catalog.products-print.v1.json");
const PRODUCTS_REVIEW_V1 = require("./permission-catalog.products-review.v1.json");
const PRODUCTS_EXPORT_V1 = require("./permission-catalog.products-export.v1.json");
const STOCK_PAGES_V1 = require("./permission-catalog.stock-pages.v1.json");
const STOCK_ADJUSTMENTS_V1 = require("./permission-catalog.stock-adjustments.v1.json");
const STOCK_TRANSFERS_V1 = require("./permission-catalog.stock-transfers.v1.json");
const STOCK_COUNTS_V1 = require("./permission-catalog.stock-counts.v1.json");
const STOCK_ALERTS_V1 = require("./permission-catalog.stock-alerts.v1.json");
const STOCK_VALUATION_V1 = require("./permission-catalog.stock-valuation.v1.json");
const MANUFACTURING_V1 = require("./permission-catalog.manufacturing.v1.json");
const LEDGERS_V1 = require("./permission-catalog.ledgers.v1.json");
const SETTLEMENTS_V1 = require("./permission-catalog.settlements.v1.json");
const FINANCE_TRANSACTIONS_V1 = require("./permission-catalog.finance-transactions.v1.json");
const BANK_TRANSFERS_V1 = require("./permission-catalog.bank-transfers.v1.json");
const FINANCIAL_STATEMENTS_V1 = require("./permission-catalog.financial-statements.v1.json");
const REPORTS_V1 = require("./permission-catalog.reports.v1.json");
const PROMOTIONS_V1 = require("./permission-catalog.promotions.v1.json");
const FINANCIAL_SETTINGS_V1 = require("./permission-catalog.financial-settings.v1.json");
const ADMIN_SETTINGS_V1 = require("./permission-catalog.administrative-settings.v1.json");
const SYSTEM_OTHER_SETTINGS_V1 = require("./permission-catalog.system-other-settings.v1.json");
const DIAGNOSTICS_V1 = require("./permission-catalog.diagnostics.v1.json");
const EMAIL_V1 = require("./permission-catalog.email.v1.json");
const BACKUP_V1 = require("./permission-catalog.backup.v1.json");
const FINANCE_ADVANCED_V1 = require("./permission-catalog.finance-advanced.v1.json");
const ACTION_GROUPS_V1 = require("./permission-catalog.action-groups.v1.json");
const AUDIT_V1 = require("./permission-catalog.audit.v1.json");
const NOTIFICATIONS_V1 = require("./permission-catalog.notifications.v1.json");
const SELF_SERVICE_V1 = require("./permission-catalog.self-service.v1.json");
const PERMISSION_CATALOG = Object.freeze([...V1, ...HRM_REFERENCE_V1, ...HRM_EMPLOYEES_V1, ...HRM_ATTENDANCE_READ_V1, ...HRM_ATTENDANCE_WRITE_V1, ...HRM_LEAVES_V1, ...HRM_PAYROLL_WRITE_V1, ...POS_SCANNER_V1, ...PURCHASES_V1, ...PRODUCTS_IMPORT_V1, ...PRODUCTS_PRINT_V1, ...PRODUCTS_REVIEW_V1, ...PRODUCTS_EXPORT_V1, ...STOCK_PAGES_V1, ...STOCK_ADJUSTMENTS_V1, ...STOCK_TRANSFERS_V1, ...STOCK_COUNTS_V1, ...STOCK_ALERTS_V1, ...STOCK_VALUATION_V1, ...MANUFACTURING_V1, ...LEDGERS_V1, ...SETTLEMENTS_V1, ...FINANCE_TRANSACTIONS_V1, ...BANK_TRANSFERS_V1, ...FINANCIAL_STATEMENTS_V1, ...REPORTS_V1, ...PROMOTIONS_V1, ...FINANCIAL_SETTINGS_V1, ...ADMIN_SETTINGS_V1, ...SYSTEM_OTHER_SETTINGS_V1, ...BACKUP_V1, ...EMAIL_V1, ...DIAGNOSTICS_V1, ...FINANCE_ADVANCED_V1, ...ACTION_GROUPS_V1, ...AUDIT_V1, ...NOTIFICATIONS_V1, ...SELF_SERVICE_V1].map(row => Object.freeze({ ...row })));
const byKey = new Map(PERMISSION_CATALOG.map(row => [row.key, row]));

// Historical route fallback, not a new assignable catalog entry.
const LEGACY_GUARD_KEYS = Object.freeze(["settings.manage"]);

// Use the stable key, not mutable DB display metadata, for grouping and labels.
// Unknown/legacy rows remain visible and retain their identity; do not rename,
// silently drop, grant or revoke any key during the catalog transition.
function describePermission(row) {
  const canonical = byKey.get(row.key);
  return canonical ? { ...row, ...canonical, ...(row.key === "auditLogs.export" ? { description: "Deprecated: no audit export endpoint; existing grants only" } : {}) } : { ...row };
}

function listPermissionCatalog(rows) {
  const permissions = rows.map(describePermission).sort((a, b) =>
    a.module.localeCompare(b.module) || a.action.localeCompare(b.action) || a.key.localeCompare(b.key));
  const grouped = Object.create(null);
  for (const row of permissions) (grouped[row.module] ||= []).push(row);
  return { permissions, grouped };
}

// The migration is catalog-only. This helper is also usable by the existing
// development seed. It never creates a RolePermission or changes existing rows.
async function ensurePermissionCatalog(client) {
  return client.permission.createMany({ data: PERMISSION_CATALOG.map(row => ({ ...row })), skipDuplicates: true });
}

module.exports = { PERMISSION_CATALOG, LEGACY_GUARD_KEYS, describePermission, listPermissionCatalog, ensurePermissionCatalog };
