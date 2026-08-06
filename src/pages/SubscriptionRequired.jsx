import React, { useEffect, useMemo } from "react";
import { CreditCard, LogOut, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { clearAuth, logoutUser } from "@/services/authService";

const readStoredSubscription = () => {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.sessionStorage.getItem("zensoft:subscription-block") || "null");
  } catch {
    return null;
  }
};

const formatDate = (value) => {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function SubscriptionRequired() {
  const stored = useMemo(readStoredSubscription, []);

  useEffect(() => {
    window.__zensoftSubscriptionRedirecting = false;
  }, []);
  const subscription = stored?.subscription || stored?.data?.subscription || {};
  const message = stored?.message || subscription?.message || "An active subscription is required to continue.";

  const signOut = async () => {
    try {
      await logoutUser();
    } catch {
      clearAuth();
    } finally {
      window.sessionStorage.removeItem("zensoft:subscription-block");
      window.location.replace("/login");
    }
  };

  return (
    <div className="w-full max-w-xl px-5">
      <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-xl dark:border-amber-900/60 dark:bg-slate-900">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">Subscription access required</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{message}</p>

        <div className="mt-6 grid gap-3 rounded-xl bg-slate-50 p-4 text-left text-sm dark:bg-slate-800/70 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Status</p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-white">{subscription?.state || "Required"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Plan</p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-white">{subscription?.packageName || "No active plan"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Expired</p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-white">{formatDate(subscription?.expiresAt)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Grace ends</p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-white">{formatDate(subscription?.graceEndsAt)}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            type="button"
            className="gap-2"
            onClick={() => {
              window.__zensoftSubscriptionRedirecting = false;
              window.location.replace("/dashboard/admin");
            }}
          >
            <CreditCard className="h-4 w-4" /> Check again
          </Button>
          <Button type="button" variant="outline" className="gap-2" onClick={signOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>

        <p className="mt-5 text-xs text-slate-500">Contact the system administrator to activate or renew the company subscription.</p>
      </div>
    </div>
  );
}
