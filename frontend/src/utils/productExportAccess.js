import { getStoredUser, hasPermission } from "./permissions.js";

export const createProductExportGuard = (viewPermission, readUser = getStoredUser) => {
  const owner = readUser();
  const matches = user => Boolean(owner?.id && user?.id === owner.id &&
    user.companyId === owner.companyId && user.authVersion === owner.authVersion &&
    hasPermission(viewPermission, user) && hasPermission("products.export", user));
  return () => matches(readUser());
};
