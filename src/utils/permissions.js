export const ROUTE_PERMISSION_BY_PATH = {
  "/dashboard": "dashboard.view",
  "/dashboard/admin": "dashboard.view",
  "/dashboard/admin2": "dashboard.view",
  "/dashboard/sales": "dashboard.view",

  "/super-admin": "superadmin.view",
  "/super-admin/dashboard": "superadmin.view",
  "/super-admin/companies": "superadmin.manage",
  "/super-admin/subscriptions": "superadmin.manage",
  "/super-admin/packages": "superadmin.manage",
  "/super-admin/domain": "superadmin.manage",
  "/super-admin/transactions": "superadmin.manage",
  "/super-admin/overview": "superadmin.view",
  "/super-admin/activity-log": "superadmin.view",

  "/products": "products.view",
  "/products/new": "products.create",
  "/products/expired": "products.view",
  "/products/low-stock": "products.view",
  "/categories": "categories.view",
  "/sub-categories": "subCategories.view",
  "/brands": "brands.view",
  "/units": "units.view",
  "/warranties": "warranties.view",
  "/print/barcode": "products.view",
  "/print/qr": "products.view",
  "/bulk-upload": "products.create",

  "/stock": "stock.view",
  "/stock/manage": "stock.view",
  "/stock/adjustment": "stock.adjust",
  "/stock/transfer": "stock.transfer",
  "/stock/alert-settings": "stock.update",
  "/reports/stock-valuation": "reports.view",

  "/reports": "reports.view",
  "/reports/sales-report": "reports.view",
  "/reports/purchases-report": "reports.view",
  "/reports/inventory-report": "reports.view",
  "/reports/invoice-report": "reports.view",
  "/reports/supplier-report": "reports.view",
  "/reports/customer-report": "reports.view",
  "/reports/product-report": "reports.view",
  "/reports/expense-report": "reports.view",
  "/reports/income-report": "reports.view",
  "/reports/tax-report": "reports.view",
  "/reports/profit-&-loss": "reports.view",
  "/reports/annual-report": "reports.view",

  "/peoples": "customers.view",
  "/peoples/customers": "customers.view",
  "/peoples/billers": "billers.view",
  "/peoples/suppliers": "suppliers.view",
  "/peoples/stores": "stores.view",
  "/peoples/warehouses": "warehouses.view",

  "/finance": "finance.view",
  "/finance/expenses": "finance.view",
  "/finance/income": "finance.view",
  "/finance/bank-accounts": "finance.bank.manage",
  "/finance/money-transfer": "finance.transfer.manage",
  "/finance/balance-sheet": "finance.view",
  "/finance/trial-balance": "finance.view",
  "/finance/cash-flow": "finance.view",
  "/finance/account-statement": "finance.view",

  "/hrm": "hrm.view",
  "/hrm/employees": "hrm.view",
  "/hrm/employees/add": "hrm.create",
  "/hrm/attendance": "hrm.attendance.manage",
  "/hrm/departments": "hrm.view",
  "/hrm/designation": "hrm.view",
  "/hrm/shifts": "hrm.view",
  "/hrm/leaves": "hrm.view",
  "/hrm/holidays": "hrm.view",
  "/hrm/payroll": "hrm.payroll.view",

  "/user": "users.view",
  "/user/users": "users.view",
  "/user/roles-permission": "roles.view",

  "/purchases": "purchases.view",
  "/purchases/purchases": "purchases.view",
  "/purchases/purchases-return": "purchases.view",
  "/purchases/purchases-order": "purchases.view",

  "/promo": "promo.view",
  "/promo/coupons": "promo.view",
  "/promo/gift-card": "promo.view",
  "/promo/discount": "promo.view",

  "/sales": "sales.view",
  "/sales/sales": "sales.view",
  "/sales/sales/online-orders": "sales.view",
  "/sales/sales/pos-orders": "sales.view",
  "/sales/invoice": "sales.view",
  "/sales/sales-return": "sales.view",
  "/sales/quotation": "sales.view",
  "/sales/pos": "pos.view",
  "/sales/pos/split-hold-bill": "pos.view",
  "/sales/pos/return-exchange": "pos.view",
  "/sales/pos/multi-payment-support": "pos.view",
  "/sales/pos/pos-1": "pos.view",
  "/sales/pos/pos-2": "pos.view",
  "/sales/pos/pos-3": "pos.view",

  "/settings": "settings.view",
  "/settings/general": "settings.view",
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
        ""
    ).trim();
  }

  return String(permission || "").trim();
};

export const getStoredUser = () => {
  const raw = localStorage.getItem("zensoft_pos_user");
  if (!raw || raw === "undefined") return null;

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const normalizePermissions = (user = getStoredUser()) => {
  if (!user) return [];

  const permissions = new Set();

  const addPermissions = (items) => {
    if (!Array.isArray(items)) return;

    items.forEach((permission) => {
      const key = extractPermissionKey(permission);
      if (key) permissions.add(key);
    });
  };

  addPermissions(user.permissions);
  addPermissions(user.role?.permissions);

  return Array.from(permissions).filter(Boolean);
};

export const isSuperAdmin = (user = getStoredUser()) => {
  if (!user) return false;

  const roleType = String(user?.roleType || "").toUpperCase();
  const roleName = String(user?.role?.name || "").toLowerCase();
  const roleSlug = String(user?.role?.slug || "").toLowerCase();
  const permissions = normalizePermissions(user);

  return (
    roleType === "SUPER_ADMIN" ||
    roleType === "SUPERADMIN" ||
    roleName === "super admin" ||
    roleSlug === "super-admin" ||
    roleSlug === "super_admin" ||
    permissions.includes("superadmin.manage")
  );
};

export const hasPermission = (requiredPermission, user = getStoredUser()) => {
  const permissionKey = extractPermissionKey(requiredPermission);

  if (!permissionKey) return true;
  if (!user) return false;
  if (isSuperAdmin(user)) return true;

  const permissions = normalizePermissions(user);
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

export const getPermissionForPath = (path = "") => {
  const currentPath = normalizePath(path);
  if (!currentPath) return null;

  if (ROUTE_PERMISSION_BY_PATH[currentPath]) {
    return ROUTE_PERMISSION_BY_PATH[currentPath];
  }

  const matchedPath = Object.keys(ROUTE_PERMISSION_BY_PATH)
    .filter((routePath) => currentPath === routePath || currentPath.startsWith(`${routePath}/`))
    .sort((a, b) => b.length - a.length)[0];

  return matchedPath ? ROUTE_PERMISSION_BY_PATH[matchedPath] : null;
};

export const canAccessPath = (path, user = getStoredUser()) => {
  const currentPath = normalizePath(path);

  if (!currentPath) return true;
  if (currentPath === "/logout") return true;

  const requiredPermission = getPermissionForPath(currentPath);

  if (!requiredPermission) return false;

  return hasPermission(requiredPermission, user);
};

export const canAccessSidebarItem = (item, user = getStoredUser()) => {
  if (!item) return false;

  if (item.isLogout) return true;

  if (item.permission) {
    return hasPermission(item.permission, user);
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
