import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, X } from "lucide-react";

import { getCurrentUser } from "@/services/authService";
import { Button } from "@/components/ui/button";

const readSubscription = () => getCurrentUser()?.subscription || null;

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

export default function SubscriptionBanner() {
  const [subscription, setSubscription] = useState(readSubscription);
  const [dismissedKey, setDismissedKey] = useState("");

  useEffect(() => {
    const refresh = () => setSubscription(readSubscription());
    window.addEventListener("storage", refresh);
    window.addEventListener("zensoft:subscription-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("zensoft:subscription-updated", refresh);
    };
  }, []);

  const notice = useMemo(() => {
    if (!subscription?.allowed) return null;
    const state = String(subscription.state || "").toLowerCase();
    const endDate = subscription.trialEndsAt || subscription.graceEndsAt || subscription.expiresAt;
    const key = `${state}:${endDate || "none"}:${subscription.cancelAtPeriodEnd ? "cancel" : "active"}`;

    if (state === "trial") {
      return {
        key,
        tone: "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-100",
        title: "Trial subscription",
        message: `${subscription.daysRemaining ?? 0} day(s) remaining${endDate ? ` until ${formatDate(endDate)}` : ""}.`,
      };
    }
    if (state === "grace") {
      return {
        key,
        tone: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
        title: "Payment overdue",
        message: `The account is in its grace period${endDate ? ` until ${formatDate(endDate)}` : ""}. Contact your administrator to renew access.`,
      };
    }
    if (subscription.cancelAtPeriodEnd) {
      return {
        key,
        tone: "border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-100",
        title: "Cancellation scheduled",
        message: `Access remains available${subscription.expiresAt ? ` until ${formatDate(subscription.expiresAt)}` : " until the current period ends"}.`,
      };
    }
    return null;
  }, [subscription]);

  if (!notice || dismissedKey === notice.key) return null;

  return (
    <div className={`mx-6 mt-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${notice.tone}`}>
      <div className="flex min-w-0 items-start gap-3">
        {String(subscription?.state || "").toLowerCase() === "grace" ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        ) : (
          <CalendarClock className="mt-0.5 h-5 w-5 shrink-0" />
        )}
        <div>
          <p className="font-semibold">{notice.title}</p>
          <p className="mt-0.5 opacity-90">{notice.message}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 shrink-0"
        aria-label="Dismiss subscription notice"
        onClick={() => setDismissedKey(notice.key)}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
