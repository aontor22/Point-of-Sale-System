import React from "react";
import { CheckCircle2, Cloud, CloudOff, RefreshCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function PosSyncStatus({
  isOnline = true,
  offlineQueueCount = 0,
  syncingOfflineOrders = false,
  canCreateOrders = false,
  syncPendingOrders,
  className = "",
}) {
  const hasQueue = Number(offlineQueueCount || 0) > 0;

  if (isOnline && !hasQueue && !syncingOfflineOrders) {
    return (
      <div className={`flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300 ${className}`}>
        <CheckCircle2 className="h-4 w-4" />
        POS Online
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
      isOnline
        ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
        : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
    } ${className}`}>
      <div className="flex items-center gap-2">
        {isOnline ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
        <span>
          {isOnline ? "Online" : "Offline"}
          {hasQueue ? ` · ${offlineQueueCount} order${offlineQueueCount > 1 ? "s" : ""} waiting to sync` : ""}
        </span>
      </div>

      {hasQueue && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs"
          onClick={syncPendingOrders}
          disabled={!canCreateOrders || !isOnline || syncingOfflineOrders}
        >
          <RefreshCcw className={`mr-1 h-3.5 w-3.5 ${syncingOfflineOrders ? "animate-spin" : ""}`} />
          {syncingOfflineOrders ? "Syncing" : "Sync Now"}
        </Button>
      )}
    </div>
  );
}
