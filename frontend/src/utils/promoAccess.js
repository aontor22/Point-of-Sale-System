import { getStoredUser, hasPermission } from "./permissions.js";
const SCOPES = new Set(["promo.coupons", "promo.gift-cards", "promo.discounts"]);
export function createPromoGuard(scope, getUser = getStoredUser) {
  const original = getUser();
  return action => {
    const user = getUser();
    return Boolean(SCOPES.has(scope) && ["view", "create", "update", "delete"].includes(action)
      && original?.id && original?.companyId && user?.id === original.id && user.companyId === original.companyId
      && user.authVersion === original.authVersion && hasPermission(`${scope}.view`, user) && hasPermission(`${scope}.${action}`, user));
  };
}
