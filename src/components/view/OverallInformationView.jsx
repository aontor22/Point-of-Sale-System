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
    <section className="h-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100">
          <Info size={14} className="text-slate-600" />
        </span>
        <h3 className="font-semibold text-slate-800">Overall Information</h3>
      </div>

      <div className="border-b">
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
          badge: `${Math.abs(Number(data.firstTimeChangePercent || 0))}%`,
          up: data.firstTimeTrend !== "down",
        }}
        returning={{
          value: data.returning !== undefined ? String(data.returning) : "0",
          badge: `${Math.abs(Number(data.returningChangePercent || 0))}%`,
          up: data.returningTrend !== "down",
        }}
      />
    </section>
  );
}
