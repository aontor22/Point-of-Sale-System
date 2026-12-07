import { getStoredUser, hasPermission } from "./permissions.js";

const keys = new Set(["sales", "purchases", "inventory", "invoices", "suppliers", "customers", "products", "expenses", "incomes", "taxes", "profit-loss", "annual"]);
export const createReportGuard = (reportKey, action = "view", readUser = getStoredUser) => {
  const owner = readUser();
  return () => {
    const user = readUser();
    return Boolean(keys.has(reportKey) && ["view", "export"].includes(action) && owner?.id && owner.companyId &&
      user?.id === owner.id && user.companyId === owner.companyId && user.authVersion === owner.authVersion &&
      hasPermission(`reports.${reportKey}.view`, user) &&
      (action === "view" || hasPermission(`reports.${reportKey}.export`, user)));
  };
};
