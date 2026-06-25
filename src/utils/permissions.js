const STORAGE_KEYS = [
  "zensoft_pos_user",
  "zensoft_pos_permissions",
  "user",
  "auth_user",
];

const safeJsonParse = (value, fallback = null) => {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
};

export const getStoredUser = () => {
  if (typeof window === "undefined") return null;

  const directUser = safeJsonParse(localStorage.getItem("zensoft_pos_user"));
  if (directUser) return directUser;

  for (const key of STORAGE_KEYS) {
    const parsed = safeJsonParse(localStorage.getItem(key));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed.user || parsed;
    }
  }

  return null;
};

const normalizePermissionItem = (permission) => {
  if (!permission) return null;
  if (typeof permission === "string") return permission;
  if (permission.key) return permission.key;
  if (permission.name) return permission.name;
  if (permission.module && permission.action) return `${permission.module}.${permission.action}`;
  return null;
};

export const getUserPermissions = () => {
  if (typeof window === "undefined") return [];

  const permissionsFromKey = safeJsonParse(localStorage.getItem("zensoft_pos_permissions"), []);
  const user = getStoredUser();

  const rawPermissions = [
    ...(Array.isArray(permissionsFromKey) ? permissionsFromKey : []),
    ...(Array.isArray(user?.permissions) ? user.permissions : []),
    ...(Array.isArray(user?.role?.permissions) ? user.role.permissions : []),
    ...(Array.isArray(user?.role?.rolePermissions)
      ? user.role.rolePermissions.map((item) => item.permission || item)
      : []),
  ];

  return Array.from(
    new Set(
      rawPermissions
        .map(normalizePermissionItem)
        .filter(Boolean)
    )
  );
};

export const isSuperAdmin = () => {
  const user = getStoredUser();
  const permissions = getUserPermissions();
  const roleName = String(user?.role?.name || user?.roleName || user?.roleType || "").toLowerCase();

  return (
    roleName.includes("super") ||
    permissions.includes("*") ||
    permissions.includes("all") ||
    permissions.includes("superadmin.manage") ||
    permissions.includes("superadmin.view")
  );
};

export const can = (permission) => {
  if (!permission) return true;
  if (isSuperAdmin()) return true;

  const permissions = getUserPermissions();
  return permissions.includes(permission);
};

export const canAny = (permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  if (isSuperAdmin()) return true;
  return permissions.some((permission) => can(permission));
};

export const canAll = (permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  if (isSuperAdmin()) return true;
  return permissions.every((permission) => can(permission));
};

const currentPath = () => {
  if (typeof window === "undefined") return "";
  return window.location.pathname.toLowerCase();
};

export const getPermissionModuleFromPath = (path = currentPath()) => {
  const value = String(path || "").toLowerCase();

  if (value.startsWith("/dashboard")) return "dashboard";
  if (value.startsWith("/super-admin")) return "superadmin";

  if (value === "/products" || value.startsWith("/products/") || value.startsWith("/print/") || value.startsWith("/bulk-upload")) return "products";
  if (value.startsWith("/categories")) return "categories";
  if (value.startsWith("/sub-categories")) return "subCategories";
  if (value.startsWith("/brands")) return "brands";
  if (value.startsWith("/units")) return "units";
  if (value.startsWith("/warranties")) return "warranties";

  if (value.startsWith("/stock/adjustment")) return "stock.adjust";
  if (value.startsWith("/stock/transfer")) return "stock.transfer";
  if (value.startsWith("/stock")) return "stock";
  if (value.startsWith("/reports/stock-valuation")) return "reports";

  if (value.startsWith("/peoples/customers")) return "customers";
  if (value.startsWith("/peoples/billers")) return "billers";
  if (value.startsWith("/peoples/suppliers")) return "suppliers";
  if (value.startsWith("/peoples/stores")) return "stores";
  if (value.startsWith("/peoples/warehouses")) return "warehouses";

  if (value.startsWith("/purchases")) return "purchases";
  if (value.startsWith("/sales/pos/pos")) return "pos";
  if (value.startsWith("/sales")) return "sales";

  if (value.startsWith("/finance/bank-accounts")) return "finance.bank";
  if (value.startsWith("/finance/money-transfer")) return "finance.transfer";
  if (value.startsWith("/finance")) return "finance";

  if (value.startsWith("/hrm/attendance")) return "hrm.attendance";
  if (value.startsWith("/hrm/payroll")) return "hrm.payroll";
  if (value.startsWith("/hrm")) return "hrm";

  if (value.startsWith("/promo")) return "promo";
  if (value.startsWith("/reports")) return "reports";
  if (value.startsWith("/user/users")) return "users";
  if (value.startsWith("/user/roles")) return "roles";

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
  const action = ["view", "create", "update", "delete", "export"].includes(labelOrAction)
    ? labelOrAction
    : getActionFromLabel(labelOrAction);
  const moduleName = getPermissionModuleFromPath(path);

  if (!action || !moduleName) return null;

  if (action === "export") return "reports.export";

  if (moduleName === "dashboard") return "dashboard.view";
  if (moduleName === "superadmin") return action === "view" ? "superadmin.view" : "superadmin.manage";
  if (moduleName === "reports") return action === "view" ? "reports.view" : "reports.export";
  if (moduleName === "roles") return action === "view" ? "roles.view" : "roles.manage";

  if (moduleName === "finance.bank") return action === "view" ? "finance.view" : "finance.bank.manage";
  if (moduleName === "finance.transfer") return action === "view" ? "finance.view" : "finance.transfer.manage";

  if (moduleName === "hrm.attendance") return action === "view" ? "hrm.view" : "hrm.attendance.manage";
  if (moduleName === "hrm.payroll") return action === "view" ? "hrm.payroll.view" : "hrm.payroll.manage";

  if (moduleName === "stock.adjust") return action === "view" ? "stock.view" : "stock.adjust";
  if (moduleName === "stock.transfer") return action === "view" ? "stock.view" : "stock.transfer";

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
