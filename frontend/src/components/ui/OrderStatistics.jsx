import { CalendarRange, ChevronDown } from "lucide-react";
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

export default function OrderStatistics({
  period = "weekly",
  onPeriodChange,
  days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours = [
    "12 am",
    "2 am",
    "4 am",
    "6 am",
    "8 am",
    "10 am",
    "12 pm",
    "2 pm",
    "4 pm",
    "6 pm",
    "8 pm",
    "10 pm",
  ],
  dataMap = {},
  maxValue = 0,
  totalOrders = 0,
  tooltip,
}) {
  const values = Object.values(dataMap || {}).map((value) => Number(value || 0));
  const maxCount = Math.max(Number(maxValue || 0), ...values, 0);
  const makeTooltip = tooltip || ((count) => `${count} ${count === 1 ? "Order" : "Orders"}`);

  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
            <CalendarRange className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          </span>
          <div>
            <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Order Statistics</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{totalOrders || 0} total orders</p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
              {periodLabels[period] || "Weekly"} <ChevronDown className="h-3.5 w-3.5" />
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

      <div className="p-4">
        <div className="grid" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0,1fr))` }}>
          <div />
          {days.map((d) => (
            <div key={d} className="pb-2 text-center text-xs text-slate-500 dark:text-slate-400">
              {d}
            </div>
          ))}

          {hours.map((h, hi) => (
            <div key={h} className="contents">
              <div className="py-1.5 pr-2 text-xs text-slate-500 dark:text-slate-400">{h}</div>
              {days.map((_, di) => {
                const k = `${di}-${hi}`;
                const count = Number(dataMap?.[k] || 0);
                const intensity = maxCount > 0 ? count / maxCount : 0;
                const bg = count > 0 ? `rgba(37,99,235,${0.18 + intensity * 0.72})` : "rgba(203,213,225,0.35)";
                return (
                  <div
                    key={k}
                    title={count ? makeTooltip(count, { day: days[di], hour: h }) : "0 Orders"}
                    className="m-1 h-5 rounded-sm transition-transform hover:scale-[1.03]"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
