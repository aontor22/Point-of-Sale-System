import { ChevronDown } from "lucide-react";
import donutImg from "../../assets/Customers Overview Chart Container.svg";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import React from "react";

const periodLabels = {
  today: "Today",
  this_week: "This Week",
  this_month: "This Month",
  this_year: "This Year",
};

const Kpi = ({ value, label, badge, up = true, noBorder = false }) => (
  <div className={`flex min-w-[92px] flex-col items-start ${noBorder ? "" : "border-r"} px-4 py-2`}>
    <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</div>
    <div className="text-sm text-slate-500">{label}</div>
    {badge && (
      <span
        className={[
          "mt-2 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
          up
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
            : "bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300",
        ].join(" ")}
      >
        {up ? "▲" : "▼"} {badge}
      </span>
    )}
  </div>
);

export default function CustomersOverview({
  firstTime = { value: "0", badge: "2.5%" },
  returning = { value: "0", badge: "2.1%" },
  donut = donutImg,
  period = "today",
  onPeriodChange,
}) {
  return (
    <div className="bg-white dark:bg-slate-900">
      <div className="flex items-center justify-between px-5 py-4">
        <h3 className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Customers Overview
        </h3>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 text-sm">
              {periodLabels[period] || "Today"} <ChevronDown className="ml-1 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            {Object.entries(periodLabels).map(([value, label]) => (
              <DropdownMenuItem key={value} onClick={() => onPeriodChange?.(value)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="px-5 pb-5">
        <div className="flex items-center gap-5">
          <div className="shrink-0">
            <img src={donut} alt="Donut Chart" className="h-[118px] w-[118px]" />
          </div>

          <div className="flex min-w-0 items-start justify-between gap-2">
            <Kpi value={firstTime.value} label="First Time" badge={firstTime.badge} up />
            <Kpi value={returning.value} label="Return" badge={returning.badge} up noBorder />
          </div>
        </div>
      </div>
    </div>
  );
}
