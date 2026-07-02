import React from "react";
import { Info } from "lucide-react";
import OverallInfo from "../ui/OverallInfo";
import CustomersOverview from "../ui/CustomersOverview";

export default function OverallInformation({
  data = {},
  customerPeriod = "today",
  onCustomerPeriodChange,
}) {
  return (
    <section className="h-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
          <Info size={14} className="text-slate-600 dark:text-slate-300" />
        </span>
        <h3 className="font-semibold text-slate-800 dark:text-slate-100">Overall Information</h3>
      </div>

      <div className="border-b border-slate-200 dark:border-slate-800">
        <OverallInfo
          suppliers={data.suppliers ?? 0}
          customers={data.customers ?? 0}
          orders={data.orders ?? 0}
        />
      </div>

      <CustomersOverview
        period={customerPeriod}
        onPeriodChange={onCustomerPeriodChange}
        firstTime={{
          value: data.firstTime !== undefined ? String(data.firstTime) : "0",
          badge: data.firstTimeBadge ?? "0%",
          up: data.firstTimeTrend !== "down",
        }}
        returning={{
          value: data.returning !== undefined ? String(data.returning) : "0",
          badge: data.returningBadge ?? "0%",
          up: data.returningTrend !== "down",
        }}
      />
    </section>
  );
}
