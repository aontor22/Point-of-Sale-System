const normalizePermission = (permission) => String(permission || "").trim();

const getUserPermissionKeys = (user) => {
  if (!user?.role?.permissions || user.role.status === false) return [];
  if (user.role.companyId != null && user.role.companyId !== user.companyId) return [];

  return user.role.permissions
    .map((item) => item?.permission?.key)
    .filter(Boolean);
};

const splitPermission = (permission = "") => {
  const [moduleName = "", actionName = ""] = normalizePermission(permission).split(".");
  return { moduleName, actionName };
};

const permissionMatches = (userPermissions = [], requiredPermission = "") => {
  const permissionKey = normalizePermission(requiredPermission);
  if (!permissionKey) return true;
  if (/^(notifications|messages|profile|attendanceSelf)\./.test(permissionKey)) return userPermissions.includes(permissionKey);
  if (userPermissions.includes(permissionKey) || userPermissions.includes("*")) return true;

  // Stock export was previously a separate reports.export capability.
  if (["stock.manage.export", "stock.transfers.export"].includes(permissionKey)) return false;

  if (/^finance\.(expenses|income|bank|transfer|balance-sheet|trial-balance|cash-flow|account-statement)\.export$/.test(permissionKey)) return false;

  // Explicit financial mutation grants: legacy ledger wildcards alone never implied finance.create.
  if (/^ledgers\.(customer\.(receipt|refund|adjust)|supplier\.(payment|refund|adjust))$/.test(permissionKey)) return false;

  const { moduleName, actionName } = splitPermission(permissionKey);
  if (!moduleName || !actionName) return false;

  // Module wildcard support: products.*, sales.*, settings.* etc.
  if (userPermissions.includes(`${moduleName}.*`)) return true;

  // Existing routes often use granular keys while role screens use manage keys.
  // module.manage should safely imply view/create/update/delete/manage for that module.
  if (actionName !== "manage" && userPermissions.includes(`${moduleName}.manage`)) return true;

  return false;
};

const hasPermission = (user, requiredPermission) => {
  const permissionKey = normalizePermission(requiredPermission);

  if (!permissionKey) return true;

  if (!user) return false;

  if (user.roleType === "SUPER_ADMIN") return true;
  // Platform identity is not a delegable permission, even under wildcards.
  if (permissionKey.startsWith("superadmin.")) return false;

  const userPermissions = getUserPermissionKeys(user);

  return permissionMatches(userPermissions, permissionKey);
};

// Explicit tenant-only read boundaries; preserve all existing permission semantics.
const TENANT_CONTEXT_READS = new Set([
  '/api/billers',
  '/api/brands',
  '/api/categories',
  '/api/customers/options',
  '/api/dashboard/admin',
  '/api/finance/account-statement',
  '/api/finance/accounts',
  '/api/finance/balance-sheet',
  '/api/finance/bank-accounts',
  '/api/finance/bank-reconciliations',
  '/api/finance/bank-reconciliations/options',
  '/api/finance/bank-transactions',
  '/api/finance/budget-variance',
  '/api/finance/budgets',
  '/api/finance/cash-flow',
  '/api/finance/cash-registers',
  '/api/finance/cash-sessions',
  '/api/finance/daily-closings',
  '/api/finance/financial-statements',
  '/api/finance/fiscal-periods',
  '/api/finance/fixed-assets',
  '/api/finance/general-ledger',
  '/api/finance/income',
  '/api/finance/journal-entries',
  '/api/finance/money-transfer',
  '/api/finance/money-transfer/options',
  '/api/finance/operations/options',
  '/api/finance/options',
  '/api/finance/payroll-accounting',
  '/api/finance/tax-codes',
  '/api/finance/tax-summary',
  '/api/finance/trial-balance',
  '/api/ledgers/options',
  '/api/pos/products',
  '/api/products',
  '/api/products/generate/sku',
  '/api/products/reports/expired',
  '/api/products/reports/low-stock',
  '/api/products/reports/low-stock/options',
  '/api/purchases/landed-costs',
  '/api/purchases/landed-costs/options',
  '/api/purchases/orders',
  '/api/purchases/orders/options',
  '/api/purchases/returns',
  '/api/purchases/returns/options',
  '/api/sales/invoices',
  '/api/sales/online-orders',
  '/api/sales/pos-orders',
  '/api/sales/pos/multi-payment-support',
  '/api/sales/pos/return-exchange',
  '/api/sales/pos/split-hold-bills',
  '/api/sales/quotations',
  '/api/sales/returns',
  '/api/stock-alert-settings',
  '/api/stock/adjustments',
  '/api/stock/adjustments/options',
  '/api/stock/batches',
  '/api/stock/batches/expiring',
  '/api/stock/counts',
  '/api/stock/counts/options',
  '/api/stock/integrity',
  '/api/stock/manage',
  '/api/stock/transfers',
  '/api/stock/transfers/options',
  '/api/stock/valuation',
  '/api/stores',
  '/api/sub-categories',
  '/api/suppliers',
  '/api/units',
  '/api/warehouses',
  '/api/warranties',
 ]);
const missingTenantReadContext = (req) => {
  if (typeof req.user?.companyId === "string" && req.user.companyId.trim()) return false;
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (typeof req.baseUrl !== "string" || typeof req.route?.path !== "string") return false;
  const matched = (req.baseUrl.replace(/\/$/, "") + req.route.path).replace(/\/$/, "").toLowerCase();
  return TENANT_CONTEXT_READS.has(matched);
};
const rejectMissingTenantReadContext = (res) => res.status(403).json({
  success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required",
});

const permission = (requiredPermission) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. User not found in request",
        });
      }

      const permissionKey = normalizePermission(requiredPermission);

      if (!hasPermission(req.user, permissionKey)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden. You do not have permission to perform this action",
          requiredPermission: permissionKey,
        });
      }

      if (missingTenantReadContext(req)) return rejectMissingTenantReadContext(res);
      req.requiredPermission = permissionKey;
      next();
    } catch (error) {
      next(error);
    }
  };
};

const anyPermission = (permissions = []) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized. User not found in request",
        });
      }

      const permissionKeys = permissions.map(normalizePermission).filter(Boolean);

      if (missingTenantReadContext(req)) return rejectMissingTenantReadContext(res);
      if (req.user.roleType === "SUPER_ADMIN") return next();

      const allowed = permissionKeys.some((item) => hasPermission(req.user, item));

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: "Forbidden. You do not have permission to perform this action",
          requiredPermissions: permissionKeys,
        });
      }

      req.requiredPermissions = permissionKeys;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  permission,
  anyPermission,
  hasPermission,
  getUserPermissionKeys,
};
