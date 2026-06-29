import React from "react";
import {
  BarChart as ReBarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  PieChart as PieIcon,
  ChevronDown,
  ArrowUpLeft,
  ArrowDownRight,
  CalendarDays,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

const DEFAULT_DATA = [
  { name: "Jan", revenue: 0, expense: 0 },
  { name: "Feb", revenue: 0, expense: 0 },
  { name: "Mar", revenue: 0, expense: 0 },
  { name: "Apr", revenue: 0, expense: 0 },
  { name: "May", revenue: 0, expense: 0 },
  { name: "Jun", revenue: 0, expense: 0 },
  { name: "Jul", revenue: 0, expense: 0 },
  { name: "Aug", revenue: 0, expense: 0 },
  { name: "Sep", revenue: 0, expense: 0 },
  { name: "Oct", revenue: 0, expense: 0 },
  { name: "Nov", revenue: 0, expense: 0 },
  { name: "Dec", revenue: 0, expense: 0 },
];

export default function SalesStaticsCard({ data = [], revenue, expense, year: activeYear, onYearChange }) {
  const [localYear, setLocalYear] = React.useState(String(new Date().getFullYear()));
  const year = activeYear ? String(activeYear) : localYear;
  const chartData = data.length ? data : DEFAULT_DATA;
  const revenueTotal = revenue ?? 0;
  const expenseTotal = expense ?? 0;
  const maxValue = Math.max(
    ...chartData.flatMap((item) => [Math.abs(Number(item.revenue || 0)), Math.abs(Number(item.expense || 0))]),
    30
  );
  const maxDomain = Math.max(30, Math.ceil(maxValue / 10) * 10);

  const handleYearChange = (value) => {
    setLocalYear(String(value));
    onYearChange?.(Number(value));
  };

  return (
    <section className="h-full rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-rose-100">
            <PieIcon size={14} className="text-rose-600" />
          </span>
          <h3 className="font-semibold text-slate-800">Sales Statics</h3>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 rounded-md">
              <CalendarDays className="h-3.5 w-3.5" />
              {year} <ChevronDown className="ml-1 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-28">
            {[new Date().getFullYear(), new Date().getFullYear() - 1, new Date().getFullYear() - 2].map((y) => (
              <DropdownMenuItem key={y} onClick={() => handleYearChange(y)}>
                {y}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-2 rounded-sm border px-2.5 py-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-sm font-semibold text-emerald-700">
            {Intl.NumberFormat("en-BD").format(revenueTotal)} BDT
          </span>
          <span className="flex rounded bg-emerald-100 px-1 py-[1px] text-[11px] text-emerald-700">
            <ArrowUpLeft size={12} /> 25%
          </span>
          <span className="text-xs text-slate-500">Revenue</span>
        </div>

        <div className="flex items-center gap-2 rounded-sm border px-2.5 py-1">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          <span className="text-sm font-semibold text-rose-700">
            {Intl.NumberFormat("en-BD").format(expenseTotal)} BDT
          </span>
          <span className="flex rounded bg-rose-100 px-1 py-[1px] text-[11px] text-rose-700">
            <ArrowDownRight size={12} /> 8%
          </span>
          <span className="text-xs text-slate-500">Expense</span>
        </div>
      </div>

      <div className="h-[250px] w-full px-2 pb-4">
        <ResponsiveContainer width="100%" height="100%">
          <ReBarChart data={chartData} barCategoryGap={18} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
            <YAxis
              domain={[-maxDomain, maxDomain]}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#64748B", fontSize: 12 }}
              tickFormatter={(v) => `${v}K`}
            />
            <Tooltip
              cursor={{ fill: "rgba(2, 6, 23, 0.03)" }}
              contentStyle={{ borderRadius: 12, border: "1px solid #E5E7EB" }}
              formatter={(val, name) => [`${Math.abs(val)}K`, String(name).toLowerCase() === "revenue" ? "Revenue" : "Expense"]}
            />
            <ReferenceLine y={0} stroke="#CBD5E1" />
            <Bar dataKey="revenue" name="Revenue" fill="#00bd7e" barSize={8} />
            <Bar dataKey="expense" name="Expense" fill="#ff2159" barSize={8} />
          </ReBarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
