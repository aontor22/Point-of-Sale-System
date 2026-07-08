import React from "react";
import { resolveAssetUrl } from "@/lib/api";
import { Trophy, ChevronDown, ArrowUpLeft, ArrowDownRight } from "lucide-react";
import { useCurrency } from "@/context/CurrencyContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const periodLabels = {
  today: "Today",
  this_week: "This Week",
  this_month: "This Month",
  this_year: "This Year",
};

const Pill = ({ children, up = true }) => (
  <span
    className={`flex rounded-sm border px-2 py-0.5 text-xs font-medium ${
      up
        ? "border-green-400 text-emerald-700 dark:border-emerald-500/70 dark:text-emerald-300"
        : "border-red-400 text-red-700 dark:border-rose-500/70 dark:text-rose-300"
    }`}
  >
    {up ? <ArrowUpLeft size={16} /> : <ArrowDownRight size={16} />}
    {children}
  </span>
);

const FallbackThumb = ({ name }) => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
    {String(name || "PR").slice(0, 2).toUpperCase()}
  </div>
);

export default function TopSellingProducts({ items = [], period = "today", onChangePeriod }) {
  const { formatMoney } = useCurrency();

  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
            <Trophy className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          </span>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Top Selling Products</h3>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {periodLabels[period] || "Today"} <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            {Object.entries(periodLabels).map(([value, label]) => (
              <DropdownMenuItem key={value} onClick={() => onChangePeriod?.(value)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="min-h-[258px] divide-y divide-slate-200 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="flex h-[258px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No top selling products found
          </div>
        ) : (
          items.slice(0, 5).map((p, i) => {
            const up = !String(p.change).trim().startsWith("-");
            return (
              <div key={p.id || i} className="flex min-h-[51px] items-center justify-between gap-3 px-4 py-2.5 dark:hover:bg-slate-800/45">
                <div className="flex min-w-0 items-center gap-3">
                  {resolveAssetUrl(p.thumb, "", "products") ? (
                    <img src={resolveAssetUrl(p.thumb, "", "products")} alt={p.name} className="h-9 w-9 rounded-md object-cover ring-1 ring-slate-200 dark:ring-slate-700" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                  ) : (
                    <FallbackThumb name={p.name} />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm text-slate-800 dark:text-slate-100">{p.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatMoney(p.price)}</div>
                  </div>
                </div>
                <Pill up={up}>{p.change || "25%"}</Pill>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
