import React from "react";
import { CalendarRange, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const RANGE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "quarter", label: "This quarter" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom range" },
];

export const DEFAULT_ANALYTICS_FILTERS = {
  range: "30d",
  startDate: "",
  endDate: "",
  currency: "USD",
};

export const buildAnalyticsParams = (filters = DEFAULT_ANALYTICS_FILTERS) => {
  const params = {
    range: filters.range || "30d",
    currency: filters.currency || "USD",
  };
  if (params.range === "custom") {
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
  }
  return params;
};

export default function AnalyticsFilterBar({
  value = DEFAULT_ANALYTICS_FILTERS,
  currencies = ["USD", "BDT"],
  onChange,
  onRefresh,
  loading = false,
  className = "",
}) {
  const update = (patch) => onChange?.({ ...value, ...patch });
  const availableCurrencies = Array.from(new Set([value.currency || "USD", ...(currencies || [])])).filter(Boolean);

  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-xl border bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}>
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
        <CalendarRange className="h-4 w-4" />
        Analytics period
      </div>

      <Select value={value.range || "30d"} onValueChange={(range) => update({ range })}>
        <SelectTrigger className="h-9 w-[160px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RANGE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {value.range === "custom" && (
        <>
          <Input
            type="date"
            value={value.startDate || ""}
            onChange={(event) => update({ startDate: event.target.value })}
            className="h-9 w-[150px]"
            aria-label="Analytics start date"
          />
          <Input
            type="date"
            value={value.endDate || ""}
            min={value.startDate || undefined}
            onChange={(event) => update({ endDate: event.target.value })}
            className="h-9 w-[150px]"
            aria-label="Analytics end date"
          />
        </>
      )}

      <Select value={value.currency || "USD"} onValueChange={(currency) => update({ currency })}>
        <SelectTrigger className="h-9 w-[110px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableCurrencies.map((currency) => (
            <SelectItem key={currency} value={currency}>{currency}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {onRefresh && (
        <Button type="button" size="sm" variant="outline" className="ml-auto gap-2" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      )}
    </div>
  );
}
