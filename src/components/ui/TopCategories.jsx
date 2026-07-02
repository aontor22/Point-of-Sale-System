import React from "react";
import { PieChart, CalendarDays, ChevronDown } from "lucide-react";
import Donut from "./Donut";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const periodLabels = {
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

const Dot = ({ color }) => (
  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
);

const StatRow = ({ dot, label, value, borderTop }) => (
  <div className={`flex items-center justify-between px-4 py-2 ${borderTop ? "border-t border-slate-200 dark:border-slate-800" : ""}`}>
    <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
      <Dot color={dot} />
      <span>{label}</span>
    </div>
    <div className="font-semibold text-slate-900 dark:text-slate-100">{value}</div>
  </div>
);

export default function TopCategoriesCard({
  period = "weekly",
  onPeriodChange,
  legend = [
    { label: "Electronics", sales: 0, color: "#22c55e" },
    { label: "Food", sales: 0, color: "#f59e0b" },
    { label: "Computers", sales: 0, color: "#0f4784" },
  ],
  totals = { categories: 0, products: 0 },
}) {
  const safeLegend = legend?.length ? legend : [];

  return (
    <section className="h-full rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-rose-50 dark:bg-rose-900/30">
            <PieChart className="h-4 w-4 text-rose-500" />
          </span>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Top Categories</h3>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">
              <CalendarDays className="h-3.5 w-3.5" />
              {periodLabels[period] || "Weekly"}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32">
            {Object.entries(periodLabels).map(([value, label]) => (
              <DropdownMenuItem key={value} onClick={() => onPeriodChange?.(value)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="px-4 py-4">
        <div className="flex items-center gap-8 pl-3">
          <Donut size={140} thickness={20} segments={safeLegend} />
          <div className="min-w-0 flex-1">
            <div className="mb-3 space-y-3">
              {safeLegend.length ? (
                safeLegend.map((it) => (
                  <div key={it.label} className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Dot color={it.color} />
                      <span className="truncate text-sm text-slate-600 dark:text-slate-300">{it.label}</span>
                    </div>
                    <span className="flex gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {it.sales} <span className="font-normal text-slate-500 dark:text-slate-400">Sales</span>
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">No category sales found</p>
              )}
            </div>
          </div>
        </div>

        <h4 className="mb-2 mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">Category Statistics</h4>
        <div className="overflow-hidden rounded-sm border border-slate-200 dark:border-slate-800">
          <StatRow dot="#3b82f6" label="Total Number Of Categories" value={totals.categories} />
          <StatRow dot="#f97316" borderTop label="Total Number Of Products" value={totals.products} />
        </div>
      </div>
    </section>
  );
}
