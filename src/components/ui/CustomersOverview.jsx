import { ChevronDown } from "lucide-react";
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

const toNumber = (value) => Number(String(value ?? 0).replace(/,/g, "")) || 0;

const Kpi = ({ value, label, badge, up = true, noBorder = false }) => (
  <div className={`flex min-w-[92px] flex-col items-start ${noBorder ? "" : "border-r border-slate-200 dark:border-slate-800"} px-4 py-2`}>
    <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</div>
    <div className="text-sm text-slate-500 dark:text-slate-400">{label}</div>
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

const CustomersDonut = ({ firstTime = 0, returning = 0 }) => {
  const first = toNumber(firstTime);
  const returned = toNumber(returning);
  const total = first + returned;
  const firstPercent = total ? Math.round((first / total) * 100) : 0;
  const returningPercent = total ? Math.max(0, 100 - firstPercent) : 0;
  const size = 118;
  const center = size / 2;
  const outerRadius = 46;
  const innerRadius = 31;
  const outerCircumference = 2 * Math.PI * outerRadius;
  const innerCircumference = 2 * Math.PI * innerRadius;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-[118px] w-[118px]" aria-label="Customers overview chart">
      <circle
        cx={center}
        cy={center}
        r={outerRadius}
        fill="none"
        stroke="#E6EAED"
        strokeWidth="8"
      />
      <circle
        cx={center}
        cy={center}
        r={innerRadius}
        fill="none"
        stroke="#E6EAED"
        strokeWidth="8"
      />

      {total > 0 && (
        <>
          <circle
            cx={center}
            cy={center}
            r={outerRadius}
            fill="none"
            stroke="#E48F44"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(firstPercent / 100) * outerCircumference} ${outerCircumference}`}
            transform={`rotate(-90 ${center} ${center})`}
          />
          <circle
            cx={center}
            cy={center}
            r={innerRadius}
            fill="none"
            stroke="#22CF48"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(returningPercent / 100) * innerCircumference} ${innerCircumference}`}
            transform={`rotate(-90 ${center} ${center})`}
          />
        </>
      )}

      <text
        x="50%"
        y="50%"
        dominantBaseline="middle"
        textAnchor="middle"
        className="fill-slate-700 text-xs font-bold dark:fill-slate-100"
      >
        {total ? `${firstPercent}%` : "0%"}
      </text>
    </svg>
  );
};

export default function CustomersOverview({
  firstTime = { value: "0", badge: "0%", up: true },
  returning = { value: "0", badge: "0%", up: true },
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
            <CustomersDonut
              firstTime={firstTime.value}
              returning={returning.value}
            />
          </div>

          <div className="flex min-w-0 items-start justify-between gap-2">
            <Kpi
              value={firstTime.value}
              label="First Time"
              badge={firstTime.badge}
              up={firstTime.up !== false}
            />
            <Kpi
              value={returning.value}
              label="Return"
              badge={returning.badge}
              up={returning.up !== false}
              noBorder
            />
          </div>
        </div>
      </div>
    </div>
  );
}
