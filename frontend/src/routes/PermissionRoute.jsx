import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  canAccessSubscriptionPath,
  getRequiredSubscriptionFeature,
  hasPermission,
} from "@/utils/permissions";

function AccessDenied({ permission, featureDenied = false, feature = "" }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-xl border border-red-100 bg-white p-8 text-center shadow-sm dark:border-red-900/40 dark:bg-slate-900">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/40">
          403
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Access denied
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {featureDenied
            ? `The ${feature || "requested"} feature is not included in the current subscription plan.`
            : "You do not have permission to access this page."}
        </p>
        {!featureDenied && permission && (
          <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Required permission: <span className="font-medium">{Array.isArray(permission) ? permission.join(" or ") : permission}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export default function PermissionRoute({ permission, children, redirect = false }) {
  const location = useLocation();
  const permissionAllowed = hasPermission(permission);
  const feature = getRequiredSubscriptionFeature(location.pathname);
  const subscriptionAllowed = canAccessSubscriptionPath(location.pathname);
  const allowed = permissionAllowed && subscriptionAllowed;

  if (!allowed) {
    if (redirect) {
      return <Navigate to="/dashboard/admin" replace state={{ from: location }} />;
    }

    return (
      <AccessDenied
        permission={permission}
        featureDenied={permissionAllowed && !subscriptionAllowed}
        feature={feature}
      />
    );
  }

  return children;
}
