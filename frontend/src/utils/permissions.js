import { settingsSectionPermission } from "./settingsScope.js";
// Audit history, pruning and configuration are independent capabilities.
export const AUDIT_HISTORY_VIEW_PERMISSIONS = Object.freeze(["auditLogs.view"]);
export const AUDIT_HISTORY_DELETE_PERMISSIONS = Object.freeze(["auditLogs.delete"]);
export const AUDIT_HISTORY_PRUNE_PERMISSIONS = Object.freeze(["auditLogs.prune"]);
export const FINANCE_OPERATION_VIEWS = Object.freeze(["finance.cash-registers.view", "finance.cash-sessions.view", "finance.bank-transactions.view", "finance.journal-entries.view", "finance.daily-closings.view"]);
export const FINANCE_ACCOUNTING_VIEWS = Object.freeze(["finance.accounts.view", "finance.fiscal-periods.view", "finance.tax-codes.view", "finance.tax-summary.view", "finance.bank-reconciliations.view", "finance.fixed-assets.view", "finance.budgets.view", "finance.payroll-accounting.view", "finance.account-statement.view", "finance.profit-loss.view", "finance.balance-sheet.view", "finance.trial-balance.view", "finance.cash-flow.view"]);
export const ROUTE_PERMISSION_BY_PATH = {
  "/dashboard": "dashboard.view",
  "/dashboard/admin": "dashboard.view",
  "/dashboard/admin2": "superadmin.view",
  "/dashboard/sales": "dashboard.view",

  "/super-admin": "superadmin.view",
  "/super-admin/dashboard": "superadmin.view",
  "/super-admin/companies": "superadmin.manage",
  "/super-admin/subscriptions": "superadmin.manage",
  "/super-admin/packages": "superadmin.manage",
  "/super-admin/domain": "superadmin.manage",
  "/super-admin/transactions": "superadmin.manage",
  "/super-admin/overview": "superadmin.view",
  "/super-admin/reports": "superadmin.view",
  "/super-admin/activity-log": "superadmin.view",

  "/products": "products.view",
  "/products/new": "products.create",
  "/products/expired": "products.expired.view",
  "/products/low-stock": "products.low-stock.view",
  "/categories": "categories.view",
  "/sub-categories": "subCategories.view",
  "/brands": "brands.view",
  "/units": "units.view",
  "/warranties": "warranties.view",
  "/print/barcode": "products.print.barcode",
  "/print/qr": "products.print.qr",
  "/bulk-upload": "products.import",

  "/stock": "stock.view",
  "/stock/manage": "stock.manage.view",
  "/stock/batches": "stock.batches.view",
  "/stock/adjustment": "stock.adjustments.view",
  "/stock/transfer": "stock.transfers.view",
  "/stock/physical-count": "stock.count.view",
  "/stock/alert-settings": "stock.alerts.view",
  "/reports/stock-valuation": "stock.valuation.view",

  "/reports": "reports.view",
  "/reports/sales-report": "reports.sales.view",
  "/reports/purchases-report": "reports.purchases.view",
  "/reports/inventory-report": "reports.inventory.view",
  "/reports/invoice-report": "reports.invoices.view",
  "/reports/supplier-report": "reports.suppliers.view",
  "/reports/customer-report": "reports.customers.view",
  "/reports/product-report": "reports.products.view",
  "/reports/expense-report": "reports.expenses.view",
  "/reports/income-report": "reports.incomes.view",
  "/reports/tax-report": "reports.taxes.view",
  "/reports/profit-&-loss": "reports.profit-loss.view",
  "/reports/annual-report": "reports.annual.view",

  "/peoples": "customers.view",
  "/peoples/customers": "customers.view",
  "/peoples/billers": "billers.view",
  "/peoples/suppliers": "suppliers.view",
  "/peoples/stores": "stores.view",
  "/peoples/warehouses": "warehouses.view",

  "/finance": "finance.view",
  "/finance/operations": FINANCE_OPERATION_VIEWS,
  "/finance/accounting": FINANCE_ACCOUNTING_VIEWS,
  "/finance/expenses": "finance.expenses.view",
  "/finance/income": "finance.income.view",
  "/finance/bank-accounts": "finance.bank.view",
  "/finance/money-transfer": "finance.transfer.view",
  "/finance/balance-sheet": "finance.balance-sheet.view",
  "/finance/trial-balance": "finance.trial-balance.view",
  "/finance/cash-flow": "finance.cash-flow.view",
  "/finance/account-statement": "finance.account-statement.view",
  "/finance/party-ledger": ["ledgers.customer.view", "ledgers.supplier.view"],

  "/hrm": "hrm.view",
  "/hrm/employees": "hrm.employees.view",
  "/hrm/employees/add": "hrm.employees.create",
  "/hrm/attendance": "hrm.attendance.view",
  "/hrm/departments": "hrm.departments.view",
  "/hrm/designation": "hrm.designations.view",
  "/hrm/shifts": "hrm.shifts.view",
  "/hrm/leaves": "hrm.leaves.view",
  "/hrm/holidays": "hrm.holidays.view",
  "/hrm/payroll": "hrm.payroll.view",

  "/user": "users.view",
  "/user/users": "users.view",
  "/user/roles-permission": "roles.view",
  "/user/delete-account-request": "users.deletion-requests.view",

  "/purchases": "purchases.view",
  "/purchases/purchases": "purchases.view",
  "/purchases/purchases-return": "purchases.returns.view",
  "/purchases/purchases-order": "purchases.orders.view",
  "/purchases/landed-costs": "purchases.landed-cost.view",

  "/manufacturing": ["manufacturing.bom.view", "manufacturing.order.view"],

  "/promo": ["promo.coupons.view", "promo.gift-cards.view", "promo.discounts.view"],
  "/promo/coupons": "promo.coupons.view",
  "/promo/gift-card": "promo.gift-cards.view",
  "/promo/discount": "promo.discounts.view",

  "/sales": "sales.view",
  "/sales/sales": "sales.view",
  "/sales/sales/online-orders": "sales.view",
  "/sales/sales/pos-orders": "sales.view",
  "/sales/invoice": "sales.view",
  "/sales/sales-return": "sales.view",
  "/sales/quotation": "sales.view",
  "/sales/pos": "pos.view",
  "/sales/pos/split-hold-bill": "sales.view",
  "/sales/pos/return-exchange": "sales.view",
  "/sales/pos/multi-payment-support": "sales.view",
  "/sales/pos/pos-1": "pos.view",
  "/sales/pos/pos-2": "pos.view",
  "/sales/pos/pos-3": "pos.view",

  "/settings": ["settings.view", "settings.financial.view", "settings.general.view", "settings.website.view", "settings.app.view", "settings.system.view", "settings.other.view", "settings.backup.view", "settings.email.view", "settings.cloudinary.view", "settings.audit.view", "auditLogs.view"],
  "/settings/general": "settings.general.view",
  "/settings/website": "settings.website.view",
  "/settings/app": "settings.app.view",
  "/settings/system": "settings.system.view",
  "/settings/system/audit-log": "settings.audit.view",
  "/settings/system/audit-history": AUDIT_HISTORY_VIEW_PERMISSIONS,
  "/settings/financial": "settings.financial.view",
  "/settings/other": "settings.other.view",
};

export const SUBSCRIPTION_FEATURE_BY_PATH = {
  "/products": "inventory",
  "/categories": "inventory",
  "/sub-categories": "inventory",
  "/brands": "inventory",
  "/units": "inventory",
  "/warranties": "inventory",
  "/print": "inventory",
  "/bulk-upload": "inventory",
  "/stock": "inventory",
  "/peoples/warehouses": "inventory",
  "/peoples/stores": "inventory",
  "/purchases": "purchases",
  "/peoples/suppliers": "purchases",
  "/sales": "pos",
  "/peoples/customers": "pos",
  "/peoples/billers": "pos",
  "/reports": "reports",
  "/finance": "finance",
  "/hrm": "hrm",
  "/manufacturing": "manufacturing",
  "/promo": "promo",
};

const STORAGE_KEYS = [
  "zensoft_pos_user",
  "zensoft_pos_permissions",
  "user",
  "auth_user",
];

const safeJsonParse = (value, fallback = null) => {
  try {
    return value && value !== "undefined" ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
};

const normalizePath = (path = "") => {
  if (!path) return "";
  const value = String(path).trim();
  if (!value) return "";
  return value.startsWith("/") ? value : `/${value}`;
};

const extractPermissionKey = (permission) => {
  if (!permission) return "";

  if (typeof permission === "string") {
    return permission.trim();
  }

  if (typeof permission === "object") {
    return String(
      permission.key ||
        permission.permissionKey ||
        permission.name ||
        permission.permission?.key ||
        (permission.module && permission.action
          ? `${permission.module}.${permission.action}`
          : "")
    ).trim();
  }

  return String(permission || "").trim();
};

export const getStoredUser = () => {
  if (typeof window === "undefined") return null;

  const directUser = safeJsonParse(localStorage.getItem("zensoft_pos_user"));
  if (directUser && typeof directUser === "object" && !Array.isArray(directUser)) {
    return directUser.user || directUser;
  }

  for (const key of STORAGE_KEYS) {
    const parsed = safeJsonParse(localStorage.getItem(key));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed.user || parsed;
    }
  }

  return null;
};

export const normalizePermissions = (user = getStoredUser()) => {
  const permissions = new Set();

  const addPermissions = (items) => {
    if (!Array.isArray(items)) return;

    items.forEach((permission) => {
      const key = extractPermissionKey(permission);
      if (key) permissions.add(key);
    });
  };

  if (typeof window !== "undefined") {
    const permissionsFromKey = safeJsonParse(localStorage.getItem("zensoft_pos_permissions"), []);
    addPermissions(permissionsFromKey);
  }

  if (user) {
    addPermissions(user.permissions);
    addPermissions(user.role?.permissions);
    addPermissions(user.rolePermissions);
    addPermissions(
      Array.isArray(user.role?.rolePermissions)
        ? user.role.rolePermissions.map((item) => item.permission || item)
        : []
    );
  }

  return Array.from(permissions).filter(Boolean);
};

export const getUserPermissions = (user = getStoredUser()) => normalizePermissions(user);

export const isSuperAdmin = (user = getStoredUser()) => {
  if (!user) return false;

  return user.roleType === "SUPER_ADMIN";
};

const ADVANCED_FINANCE_KEYS = new Set([
  "finance.cash-registers.view",
  "finance.cash-registers.create",
  "finance.cash-registers.update",
  "finance.cash-sessions.view",
  "finance.cash-sessions.open",
  "finance.cash-sessions.movement",
  "finance.cash-sessions.close",
  "finance.daily-closings.view",
  "finance.bank-transactions.view",
  "finance.journal-entries.view",
  "finance.journal-entries.create",
  "finance.journal-entries.post",
  "finance.journal-entries.void",
  "finance.accounts.view",
  "finance.accounts.create",
  "finance.accounts.update",
  "finance.fiscal-periods.view",
  "finance.fiscal-periods.create",
  "finance.fiscal-periods.close",
  "finance.fiscal-periods.reopen",
  "finance.fiscal-periods.lock",
  "finance.accounting.sync",
  "finance.tax-codes.view",
  "finance.tax-codes.create",
  "finance.tax-codes.update",
  "finance.tax-summary.view",
  "finance.tax-adjustments.create",
  "finance.tax-accounting.sync",
  "finance.bank-reconciliations.view",
  "finance.bank-reconciliations.create",
  "finance.bank-reconciliations.auto-match",
  "finance.bank-reconciliations.match",
  "finance.bank-reconciliations.complete",
  "finance.fixed-assets.view",
  "finance.fixed-assets.create",
  "finance.fixed-assets.depreciate",
  "finance.fixed-assets.dispose",
  "finance.budgets.view",
  "finance.budgets.create",
  "finance.budgets.update",
  "finance.budgets.approve",
  "finance.payroll-accounting.view",
  "finance.payroll-accounting.accrue",
  "finance.payroll-accounting.pay"
]);
export const hasPermission = (requiredPermission, user = getStoredUser()) => {
  if (Array.isArray(requiredPermission)) return requiredPermission.length > 0 && requiredPermission.some(key => typeof key === "string" && key.trim() && hasPermission(key, user));
  const permissionKey = extractPermissionKey(requiredPermission);

  if (!permissionKey) return true;
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (permissionKey.startsWith("superadmin.")) return false;

  const permissions = normalizePermissions(user);
  if (/^(notifications|messages|profile|attendanceSelf)\./.test(permissionKey)) {
    const explicit = [...(Array.isArray(user.permissions) ? user.permissions : []), ...(Array.isArray(user.role?.permissions) ? user.role.permissions : [])].map(extractPermissionKey);
    return explicit.includes(permissionKey);
  }
  if (ADVANCED_FINANCE_KEYS.has(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("finance.*") || permissions.includes("finance.manage");
  }
  if (/^(users\.(status\.(activate|deactivate)|deletion-requests\.(view|create|review|delete))|roles\.(create|update|delete|clone|assign)|sales\.(return|status\.update)|hrm\.overtime\.(decide|apply|correction\.(request|review|apply)))$/.test(permissionKey)) {
    const moduleName = permissionKey.split(".")[0];
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes(`${moduleName}.*`) || permissions.includes(`${moduleName}.manage`);
  }
  // Role management already implies role viewing on the server; keep the UI in parity.
  if (/^roles\.(view|manage)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("roles.*") || (permissionKey === "roles.view" && permissions.includes("roles.manage"));
  if (/^auditLogs\.(view|delete|prune)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("auditLogs.*") || permissions.includes("auditLogs.manage");
  if (/^settings\.(cloudinary\.(view|update)|health\.view)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("settings.*") || permissions.includes("settings.manage");
  if (/^settings\.email\.(view|update|test)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("settings.*") || permissions.includes("settings.manage");
  if (/^settings\.backup\.(view|update|history|export|download|verify|preview)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("settings.*") || permissions.includes("settings.manage");
  if (/^settings\.(?:(financial|general|website|app|system|other|audit)\.)?(view|update)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("settings.*") || permissions.includes("settings.manage");
  if (/^promo\.(coupons|gift-cards|discounts)\.(view|create|update|delete)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("promo.*") || permissions.includes("promo.manage");
  if (/^reports\.(sales|purchases|inventory|invoices|suppliers|customers|products|expenses|incomes|taxes|profit-loss|annual)\.(view|export)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("reports.*") || permissions.includes("reports.manage");
  if (/^manufacturing\.(?:(bom|order)\.(view|create|update|activate|archive|delete|release|replan|cancel|export)|complete|reverse)$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("manufacturing.*") || permissions.includes("manufacturing.manage");
  }
  if (/^ledgers\.(customer\.(receipt|refund|adjust)|supplier\.(payment|refund|adjust))$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*");
  }
  if (/^ledgers\.(customer|supplier)\.(view|export)$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("ledgers.*") || permissions.includes("ledgers.manage");
  }
  if (/^finance\.(expenses|income|bank|transfer|balance-sheet|trial-balance|cash-flow|account-statement)\.export$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*");
  if (/^finance\.(expenses|income|bank|transfer|balance-sheet|trial-balance|cash-flow|account-statement)\.(view|create|update|delete)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("finance.*") || permissions.includes("finance.manage");
  if (permissionKey === "finance.profit-loss.view") return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("finance.*") || permissions.includes("finance.manage");
  // Sales/POS use the same explicit broad grants as the existing backend.
  if (/^(sales|pos)\.(view|create|update|delete)$/.test(permissionKey) || permissionKey === "pos.scanner.manage") {
    const moduleName = permissionKey.split(".")[0];
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes(`${moduleName}.*`) || permissions.includes(`${moduleName}.manage`);
  }
  if (["stock.manage.export", "stock.transfers.export"].includes(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*");
  if (/^stock\.manage\.(view|update)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*");
  if (/^stock\.(batches|adjustments|transfers)\.(view|create|update|delete)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*") || permissions.includes("stock.manage");
  if (/^stock\.alerts\.(view|update|generate)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*") || permissions.includes("stock.manage");
  if (/^stock\.valuation\.(view|revalue)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*") || permissions.includes("stock.manage");
  // Physical count capabilities use the same explicit broad grants as the backend.
  if (/^stock\.count\.(view|create|record|submit|cancel|approve|reopen|post|export|manage)$/.test(permissionKey)) return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*") || permissions.includes("stock.manage");
  // Match existing backend stock grants for the stock page actions.
  if (/^stock\.(view|adjust|delete)$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("stock.*") || permissions.includes("stock.manage");
  }
  // Product, reference, location and people CRUD use the same explicit broad grants as the backend.
  if (/^(products|categories|subCategories|brands|units|warranties|warehouses|stores|customers|suppliers|billers)\.(view|create|update|delete)$/.test(permissionKey)) {
    const moduleName = permissionKey.split(".")[0];
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes(`${moduleName}.*`) || permissions.includes(`${moduleName}.manage`);
  }
  // Product import has its own grant; keep existing explicit broad backend grants.
  if (/^products\.(import|export|print\.(barcode|qr)|(expired|low-stock)\.view)$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("products.*") || permissions.includes("products.manage");
  }
  // Purchase CRUD and split resource actions use the backend's existing broad grants.
  if (/^purchases\.(?:(orders|returns)\.)?(view|create|update|delete|complete)$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("purchases.*") || permissions.includes("purchases.manage");
  }
  // Match existing backend broad grants for these newly split HRM resources.
  // Legacy CRUD keys are migrated once; they are not runtime aliases.
  if (/^hrm\.(departments|designations|shifts|holidays|employees|attendance|leaves|payroll)\.(view|create|update|delete)$/.test(permissionKey) || /^hrm\.(attendance|payroll)\.manage$/.test(permissionKey)) {
    return permissions.includes(permissionKey) || permissions.includes("*") || permissions.includes("hrm.*") || permissions.includes("hrm.manage");
  }
  return permissions.includes(permissionKey);
};

export const hasAnyPermission = (requiredPermissions = [], user = getStoredUser()) => {
  if (!Array.isArray(requiredPermissions) || requiredPermissions.length === 0) {
    return true;
  }

  if (!user) return false;
  if (isSuperAdmin(user)) return true;

  return requiredPermissions.some((permission) => hasPermission(permission, user));
};

export const can = (permission) => hasPermission(permission, getStoredUser());

export const canAny = (permissions = []) => hasAnyPermission(permissions, getStoredUser());

export const canAll = (permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  const user = getStoredUser();
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  return permissions.every((permission) => hasPermission(permission, user));
};

const normalizeSubscriptionFeatures = (user = getStoredUser()) => {
  const raw = user?.subscription?.entitlements?.features;
  const values = Array.isArray(raw) ? raw : String(raw || "").split(/[,;|\n]+/);
  return [...new Set(values.map((item) => String(item || "").trim().toLowerCase()).filter(Boolean))];
};

export const getRequiredSubscriptionFeature = (path = "") => {
  const currentPath = normalizePath(path).toLowerCase();
  if (!currentPath) return null;

  const matchedPath = Object.keys(SUBSCRIPTION_FEATURE_BY_PATH)
    .filter((routePath) => currentPath === routePath || currentPath.startsWith(`${routePath}/`))
    .sort((a, b) => b.length - a.length)[0];

  return matchedPath ? SUBSCRIPTION_FEATURE_BY_PATH[matchedPath] : null;
};

export const hasSubscriptionFeature = (feature, user = getStoredUser()) => {
  if (!feature || !user || isSuperAdmin(user)) return true;
  const subscription = user.subscription;
  if (!subscription) return true;
  if (subscription.allowed === false) return false;
  if (String(subscription.state || "").toLowerCase() === "trial") return true;
  const features = normalizeSubscriptionFeatures(user);
  return features.includes("all") || features.includes(feature);
};

export const canAccessSubscriptionPath = (path, user = getStoredUser()) =>
  hasSubscriptionFeature(getRequiredSubscriptionFeature(path), user);

export const getSubscriptionResourceLimit = (resource, user = getStoredUser()) => {
  if (!user || isSuperAdmin(user)) return null;
  const entitlements = user.subscription?.entitlements || {};
  const field = resource === "users" ? "maxUsers" : resource === "stores" ? "maxStores" : null;
  if (!field) return null;
  const value = Number.parseInt(entitlements[field], 10);
  return Number.isFinite(value) && value > 0 ? value : null;
};

export const getSubscriptionCapacity = (resource, currentCount = 0, user = getStoredUser()) => {
  const limit = getSubscriptionResourceLimit(resource, user);
  const count = Math.max(0, Number(currentCount || 0));
  return {
    resource,
    currentCount: count,
    limit,
    reached: Number.isFinite(limit) ? count >= limit : false,
    remaining: Number.isFinite(limit) ? Math.max(0, limit - count) : null,
  };
};

export const getPermissionForPath = (path = "") => {
  const currentPath = normalizePath(path);
  if (!currentPath) return null;

  if (/^\/settings\/system\/audit-history\/?$/i.test(currentPath)) return AUDIT_HISTORY_VIEW_PERMISSIONS;

  // Settings routes are parameterized; do not let the parent any-of grant
  // authorize unrelated or unrecognized child sections.
  const settingsMatch = currentPath.toLowerCase().match(/^\/settings\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (settingsMatch) return settingsSectionPermission(settingsMatch[1], "view", settingsMatch[2]);
  if (/^\/settings\//i.test(currentPath)) return "settings.view";

  if (ROUTE_PERMISSION_BY_PATH[currentPath]) {
    return ROUTE_PERMISSION_BY_PATH[currentPath];
  }

  const matchedPath = Object.keys(ROUTE_PERMISSION_BY_PATH)
    .filter((routePath) => currentPath === routePath || currentPath.startsWith(`${routePath}/`))
    .sort((a, b) => b.length - a.length)[0];

  return matchedPath ? ROUTE_PERMISSION_BY_PATH[matchedPath] : null;
};

export const canAccessMyAttendance = (user = getStoredUser()) => Boolean(
  user?.companyId && user?.employeeId && !isSuperAdmin(user) && canAccessSubscriptionPath("/hrm/my-attendance", user)
);

export const canAccessPath = (path, user = getStoredUser()) => {
  const currentPath = normalizePath(path);

  if (!currentPath) return true;
  if (currentPath === "/logout") return true;
  if (currentPath === "/messages") return hasPermission("messages.view", user);
  if (currentPath === "/hrm/my-attendance") return canAccessMyAttendance(user);

  const requiredPermission = getPermissionForPath(currentPath);

  if (!requiredPermission) return false;

  return hasPermission(requiredPermission, user) && canAccessSubscriptionPath(currentPath, user);
};

export const canAccessSidebarItem = (item, user = getStoredUser()) => {
  if (!item) return false;

  if (item.isLogout) return true;

  if (item.permission) {
    return hasPermission(item.permission, user)
      && (!item.path || canAccessSubscriptionPath(item.path, user));
  }

  if (item.path && canAccessPath(item.path, user)) {
    return true;
  }

  if (Array.isArray(item.subItems)) {
    return item.subItems.some((subItem) => canAccessSidebarItem(subItem, user));
  }

  return !item.path && !item.permission;
};

export const filterSidebarSections = (sections = [], user = getStoredUser()) => {
  return sections
    .map((section) => {
      const items = (section.items || [])
        .map((item) => {
          if (!Array.isArray(item.subItems)) {
            return canAccessSidebarItem(item, user) ? item : null;
          }

          const subItems = item.subItems.filter((subItem) =>
            canAccessSidebarItem(subItem, user)
          );

          const parentAllowed = item.permission
            ? hasPermission(item.permission, user)
            : item.path
              ? canAccessPath(item.path, user)
              : false;

          if (subItems.length === 0 && !item.path) {
            return null;
          }

          if (!parentAllowed && subItems.length === 0) {
            return null;
          }

          return {
            ...item,
            subItems,
          };
        })
        .filter(Boolean);

      return {
        ...section,
        items,
      };
    })
    .filter((section) => section.items.length > 0);
};

const currentPath = () => {
  if (typeof window === "undefined") return "";
  return window.location.pathname.toLowerCase();
};

export const getPermissionModuleFromPath = (path = currentPath()) => {
  const value = String(path || "").toLowerCase();

  if (/^\/settings\/system\/audit-history\/?$/.test(value)) return "auditLogs";
  if (value.startsWith("/dashboard")) return "dashboard";
  if (value.startsWith("/super-admin")) return "superadmin";

  if (value === "/products" || value.startsWith("/products/") || value.startsWith("/print/") || value.startsWith("/bulk-upload")) return "products";
  if (value.startsWith("/categories")) return "categories";
  if (value.startsWith("/sub-categories")) return "subCategories";
  if (value.startsWith("/brands")) return "brands";
  if (value.startsWith("/units")) return "units";
  if (value.startsWith("/warranties")) return "warranties";

  if (value.startsWith("/stock/adjustment")) return "stock.adjustments";
  if (value.startsWith("/stock/transfer")) return "stock.transfers";
  if (value.startsWith("/stock/alert-settings")) return "stock.alerts";
  if (value.startsWith("/stock/physical-count")) return "stock.count";
  if (value.startsWith("/stock")) return "stock";
  if (value.startsWith("/reports/stock-valuation")) return "stock.valuation";

  if (value.startsWith("/peoples/customers")) return "customers";
  if (value.startsWith("/peoples/billers")) return "billers";
  if (value.startsWith("/peoples/suppliers")) return "suppliers";
  if (value.startsWith("/peoples/stores")) return "stores";
  if (value.startsWith("/peoples/warehouses")) return "warehouses";

  if (value.startsWith("/manufacturing")) return "manufacturing";
  if (value === "/purchases/purchases-order" || value.startsWith("/purchases/purchases-order/")) return "purchases.orders";
  if (value === "/purchases/purchases-return" || value.startsWith("/purchases/purchases-return/")) return "purchases.returns";
  if (value.startsWith("/purchases")) return "purchases";
  if (/^\/sales\/pos\/(split-hold-bill|return-exchange|multi-payment-support)(\/|$)/.test(value)) return "sales";
  if (value.startsWith("/sales/pos/pos")) return "pos";
  if (value.startsWith("/sales/pos")) return "pos";
  if (value.startsWith("/sales")) return "sales";

  if (value.startsWith("/finance/expenses")) return "finance.expenses";
  if (value.startsWith("/finance/income")) return "finance.income";
  if (value.startsWith("/finance/bank-accounts")) return "finance.bank";
  if (value.startsWith("/finance/money-transfer")) return "finance.transfer";
  if (value.startsWith("/finance/balance-sheet")) return "finance.balance-sheet";
  if (value.startsWith("/finance/trial-balance")) return "finance.trial-balance";
  if (value.startsWith("/finance/cash-flow")) return "finance.cash-flow";
  if (value.startsWith("/finance/account-statement")) return "finance.account-statement";
  if (value.startsWith("/finance")) return "finance";

  if (value === "/hrm/departments" || value.startsWith("/hrm/departments/")) return "hrm.departments";
  if (value === "/hrm/designation" || value.startsWith("/hrm/designation/")) return "hrm.designations";
  if (value === "/hrm/shifts" || value.startsWith("/hrm/shifts/")) return "hrm.shifts";
  if (value === "/hrm/holidays" || value.startsWith("/hrm/holidays/")) return "hrm.holidays";
  if (value === "/hrm/employees" || value.startsWith("/hrm/employees/")) return "hrm.employees";
  if (value.startsWith("/hrm/attendance")) return "hrm.attendance";
  if (value === "/hrm/leaves" || value.startsWith("/hrm/leaves/")) return "hrm.leaves";
  if (value.startsWith("/hrm/payroll")) return "hrm.payroll";
  if (value.startsWith("/hrm")) return "hrm";

  if (value === "/promo/coupons" || value.startsWith("/promo/coupons/")) return "promo.coupons";
  if (value === "/promo/gift-card" || value.startsWith("/promo/gift-card/")) return "promo.gift-cards";
  if (value === "/promo/discount" || value.startsWith("/promo/discount/")) return "promo.discounts";
  if (value.startsWith("/promo")) return "promo";
  if (value.startsWith("/reports")) return "reports";
  if (value.startsWith("/user/users")) return "users";
  if (value.startsWith("/user/delete-account-request")) return "users.deletion-requests";
  if (value.startsWith("/user/roles")) return "roles";
  const settingsMatch = value.match(/^\/settings\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (settingsMatch) return settingsSectionPermission(settingsMatch[1], "view", settingsMatch[2]).replace(/\.view$/, "");
  if (value.startsWith("/settings")) return "settings";

  return null;
};

const textFromNode = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textFromNode).join(" ");
  if (node?.props?.children) return textFromNode(node.props.children);
  return "";
};

export const getNodeText = textFromNode;

const getActionFromLabel = (label = "") => {
  const value = String(label || "").toLowerCase();

  if (!value.trim()) return null;
  if (/(pdf|excel|xlsx|xls|csv|export|download)/.test(value)) return "export";
  if (/(delete|remove|trash)/.test(value)) return "delete";
  if (/(edit|update|change status|update status|edit alert)/.test(value)) return "update";
  if (/(add|new|create|save|submit|upload|import|mark attendance|add stock|add transfer|add adjustment)/.test(value)) return "create";
  if (/(view|details|preview|show)/.test(value)) return "view";

  return null;
};

export const getPermissionForUiAction = (labelOrAction, path = currentPath()) => {
  if (getPermissionModuleFromPath(path) === "products" && /\bimport\b/i.test(String(labelOrAction || ""))) return "products.import";
  if (getPermissionModuleFromPath(path) === "purchases.returns" && /^(complete|completing)(\b|_)/i.test(String(labelOrAction || "").trim())) return "purchases.returns.complete";
  const action = ["view", "create", "update", "delete", "export"].includes(labelOrAction)
    ? labelOrAction
    : getActionFromLabel(labelOrAction);
  const moduleName = getPermissionModuleFromPath(path);

  if (moduleName === "settings.cloudinary") {
    if (action === "view" || /^refresh$/i.test(String(labelOrAction))) return "settings.cloudinary.view";
    if (action === "create" || action === "update" || /reset/i.test(String(labelOrAction))) return "settings.cloudinary.update";
    return null;
  }
  if (moduleName === "settings.email") {
    const label = String(labelOrAction || "").trim().toLowerCase();
    if (/test/.test(label)) return "settings.email.test";
    if (action === "view") return "settings.email.view";
    if (action === "create" || action === "update" || /reset/.test(label)) return "settings.email.update";
    return null;
  }
  if (moduleName === "settings.backup") {
    const label = String(labelOrAction || "").trim().toLowerCase();
    if (/preview restore/.test(label)) return "settings.backup.preview";
    if (/verify/.test(label)) return "settings.backup.verify";
    if (/download.*backup|create.*backup/.test(label)) return "settings.backup.export";
    if (label === "download") return "settings.backup.download";
    if (action === "export") return "settings.backup.export";
    if (action === "view") return "settings.backup.view";
    if (action === "create" || action === "update" || /reset/.test(label)) return "settings.backup.update";
    return null;
  }
  if (moduleName === "auditLogs") {
    if (action === "view") return AUDIT_HISTORY_VIEW_PERMISSIONS;
    if (/^prune\b/i.test(String(labelOrAction || "").trim())) return AUDIT_HISTORY_PRUNE_PERMISSIONS;
    if (action === "delete") return AUDIT_HISTORY_DELETE_PERMISSIONS;
    return null;
  }
  if (moduleName === "stock.valuation") {
    if (action === "view") return "stock.valuation.view";
    if (action === "update" || /^(revalue|save)\b/i.test(String(labelOrAction || "").trim())) return "stock.valuation.revalue";
    return null;
  }
  if (moduleName === "stock.alerts") {
    const label = String(labelOrAction || "").trim().toLowerCase();
    if (/^generate\b/.test(label)) return "stock.alerts.generate";
    if (action === "update" || /^save\b/.test(label)) return "stock.alerts.update";
    if (action === "view") return "stock.alerts.view";
    return null;
  }
  if (moduleName === "stock.count") {
    const label = String(labelOrAction || "").trim().toLowerCase();
    if (/^(return for correction|reopen)\b/.test(label)) return "stock.count.reopen";
    if (/^(post|post reconciliation)\b/.test(label)) return "stock.count.post";
    if (/^approve\b/.test(label)) return "stock.count.approve";
    if (/^submit\b/.test(label)) return "stock.count.submit";
    if (/^cancel count\b/.test(label)) return "stock.count.cancel";
    if (/^(start|scan|save|add item|add unexpected)\b/.test(label) || action === "update") return "stock.count.record";
    if (["view", "create", "export"].includes(action)) return `stock.count.${action}`;
    return null;
  }
  if (moduleName === "manufacturing") {
    const label = String(labelOrAction || "").trim().toLowerCase();
    if (/^new bom\b/.test(label)) return "manufacturing.bom.create";
    if (/^new order\b/.test(label)) return "manufacturing.order.create";
    if (/^release\b/.test(label)) return "manufacturing.order.release";
    if (/^replan\b/.test(label)) return "manufacturing.order.replan";
    if (/^post production\b/.test(label)) return "manufacturing.complete";
    if (/^reverse\b/.test(label)) return "manufacturing.reverse";
    if (/^cancel order\b/.test(label)) return "manufacturing.order.cancel";
    if (action === "export") return "manufacturing.order.export";
    // Ambiguous BOM/order actions are explicitly guarded by the page.
    return null;
  }
  if (!action || !moduleName) return null;

  if (path.toLowerCase() === "/stock/manage") {
    if (/\bimport\b/i.test(String(labelOrAction || ""))) return "products.import";
    if (["create", "delete"].includes(action)) return `products.${action}`;
    if (["view", "update", "export"].includes(action)) return `stock.manage.${action}`;
  }
  if (path.toLowerCase() === "/stock/transfer") {
    if (["view", "create", "export"].includes(action)) return `stock.transfers.${action}`;
  }
  if (path.toLowerCase() === "/stock/adjustment") {
    if (["view", "create", "update", "delete"].includes(action)) return `stock.adjustments.${action}`;
  }
  if (path.toLowerCase() === "/stock/batches") {
    if (["view", "create", "update", "delete"].includes(action)) return `stock.batches.${action}`;
  }
  if (["finance.balance-sheet", "finance.trial-balance", "finance.cash-flow", "finance.account-statement"].includes(moduleName) && ["view", "export"].includes(action)) return `${moduleName}.${action}`;
  if (["finance.expenses", "finance.income", "finance.bank", "finance.transfer"].includes(moduleName)) return `${moduleName}.${action}`;
  if (action === "export" && ["/products", "/products/expired"].includes(path.toLowerCase())) return "products.export";
  const reportView = ROUTE_PERMISSION_BY_PATH[path.toLowerCase()];
  if (typeof reportView === "string" && /^reports\.[^.]+\.view$/.test(reportView) && ["view", "export"].includes(action)) return reportView.replace(/\.view$/, `.${action}`);
  if (action === "export") return "reports.export";
  if (action === "view" && path.toLowerCase() === "/products/expired") return "products.expired.view";
  if (action === "view" && path.toLowerCase() === "/products/low-stock") return "products.low-stock.view";

  if (moduleName === "dashboard") return "dashboard.view";
  if (moduleName === "superadmin") return action === "view" ? "superadmin.view" : "superadmin.manage";
  if (moduleName === "reports") return action === "view" ? "reports.view" : "reports.export";
  if (/^settings\.(financial|general|website|app|system|other|audit)$/.test(moduleName)) return `${moduleName}.${action === "view" ? "view" : "update"}`;
  if (moduleName === "settings") return action === "view" ? "settings.view" : "settings.update";
  if (moduleName === "roles") return ["view", "create", "update", "delete", "clone", "assign"].includes(action) ? `roles.${action}` : null;


  if (moduleName === "hrm.attendance") return `hrm.attendance.${action}`;
  if (moduleName === "hrm.payroll") return `hrm.payroll.${action}`;

  if (moduleName === "stock.adjustments") return `stock.adjustments.${action}`;
  if (moduleName === "stock.transfers") return `stock.transfers.${action}`;

  if (moduleName === "pos") return action === "view" ? "pos.view" : "pos.create";

  return `${moduleName}.${action}`;
};

export const canUiAction = (labelOrAction, path = currentPath()) => {
  const permission = getPermissionForUiAction(labelOrAction, path);
  if (!permission) return true;
  return can(permission);
};

export const showDeniedToast = (message = "Forbidden. You do not have permission to perform this action") => {
  try {
    window.dispatchEvent(new CustomEvent("zensoft:permission-denied", { detail: { message } }));
  } catch (_error) {
    // no-op
  }
};

