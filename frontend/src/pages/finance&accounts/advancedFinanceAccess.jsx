import React, { useCallback, useSyncExternalStore } from "react";
import { getStoredUser, getUserPermissions, hasPermission } from "@/utils/permissions";

const snapshot = () => {
  const user = getStoredUser();
  return JSON.stringify([user?.id || null, user?.companyId || null, user?.roleId || null, user?.roleType || null, user?.authVersion ?? null, getUserPermissions(user).sort()]);
};
const subscribe = callback => {
  window.addEventListener("zensoft:auth-changed", callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener("zensoft:auth-changed", callback); window.removeEventListener("storage", callback); };
};
export function FinanceIdentityBoundary({ component: Component, views, ...props }) {
  const identity = useSyncExternalStore(subscribe, snapshot, snapshot);
  const user = getStoredUser();
  if (!user?.id || !user.companyId || !hasPermission(views, user)) return <div role="alert">Finance access denied.</div>;
  return <Component key={identity} {...props} />;
}
export function useAdvancedFinanceAccess() {
  const identity = useSyncExternalStore(subscribe, snapshot, snapshot);
  const can = useCallback(keys => {
    const user = getStoredUser();
    return Boolean(typeof keys === "string" ? keys.trim() : Array.isArray(keys) && keys.length) && snapshot() === identity && Boolean(user?.id && user?.companyId) && hasPermission(keys, user);
  }, [identity]);
  const verify = useCallback(keys => {
    if (!can(keys)) throw new Error("Finance authorization changed. Refresh or sign in again.");
  }, [can]);
  const read = useCallback(async (keys, work, fallback) => {
    if (!can(keys)) return fallback;
    verify(keys);
    const result = await work();
    verify(keys);
    return result;
  }, [can, verify]);
  return { can, verify, read };
}
