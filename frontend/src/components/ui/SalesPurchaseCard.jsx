import * as React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  BarChart as ReBarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ShoppingCart, ChevronDown } from "lucide-react";
import { useCurrency } from "@/context/CurrencyContext";

const DEFAULT_DATA = [
  { name: "Jan", purchase: 0, sales: 0 },
  { name: "Feb", purchase: 0, sales: 0 },
  { name: "Mar", purchase: 0, sales: 0 },
  { name: "Apr", purchase: 0, sales: 0 },
  { name: "May", purchase: 0, sales: 0 },
  { name: "Jun", purchase: 0, sales: 0 },
  { name: "Jul", purchase: 0, sales: 0 },
  { name: "Aug", purchase: 0, sales: 0 },
  { name: "Sep", purchase: 0, sales: 0 },
  { name: "Oct", purchase: 0, sales: 0 },
  { name: "Nov", purchase: 0, sales: 0 },
  { name: "Dec", purchase: 0, sales: 0 },
];

const ranges = ["1D", "1W", "1M", "3M", "6M", "1Y"];

export default function SalesPurchaseCard({
  data = [],
  totalPurchase,
  totalSales,
  range = "1Y",
  onRangeChange,
}) {
  const { formatCompactMoney } = useCurrency();
  const chartData = data.length ? data : DEFAULT_DATA;
  const purchaseTotal =
    totalPurchase ?? chartData.reduce((a, b) => a + Number(b.purchase || 0), 0);
  const salesTotal =
    totalSales ?? chartData.reduce((a, b) => a + Number(b.sales || 0), 0);
  const maxValue = Math.max(
    ...chartData.map((item) => Number(item.purchase || 0) + Number(item.sales || 0)),
    60
  );
  const maxDomain = Math.ceil(maxValue / 10) * 10;
  const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const gridColor = isDark ? "#334155" : "#E5E7EB";
  const tickColor = isDark ? "#94A3B8" : "#64748B";
  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${isDark ? "#334155" : "#E5E7EB"}`,
    backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
    color: isDark ? "#E2E8F0" : "#0F172A",
  };

  return (
    <Card className="h-full rounded-2xl border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <CardHeader className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-amber-100 dark:bg-amber-900/30">
              <ShoppingCart size={15} className="text-amber-600" />
            </span>
            <CardTitle className="text-base text-slate-800 dark:text-slate-100">Sales &amp; Purchase</CardTitle>
          </div>

          <Tabs value={range} onValueChange={onRangeChange} className="hidden md:block">
            <TabsList className="h-8 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {ranges.map((v) => (
                <TabsTrigger
                  key={v}
                  value={v}
                  className="px-3 text-xs text-slate-600 data-[state=active]:bg-slate-800 data-[state=active]:text-white dark:text-slate-300 dark:data-[state=active]:bg-slate-100 dark:data-[state=active]:text-slate-950"
                >
                  {v}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="md:hidden">
                {range} <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-28">
              <DropdownMenuLabel>Range</DropdownMenuLabel>
              {ranges.map((v) => (
                <DropdownMenuItem key={v} onClick={() => onRangeChange?.(v)}>
                  {v}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="px-5 pb-4 pt-5">
        <div className="relative">
          <div className="absolute left-2 top-2 z-10 flex gap-2">
            <div className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-950/95">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                Total Purchase
              </div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{formatCompactMoney(Number(purchaseTotal || 0) * 1000)}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-950/95">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-sky-500" />
                Total Sales
              </div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{formatCompactMoney(Number(salesTotal || 0) * 1000)}</div>
            </div>
          </div>

          <div className="h-[272px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ReBarChart data={chartData} barCategoryGap={18} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 12 }} />
                <YAxis
                  domain={[0, maxDomain]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                  tickFormatter={(v) => formatCompactMoney(Number(v || 0) * 1000)}
                />
                <Tooltip
                  cursor={{ fill: "rgba(2, 6, 23, 0.03)" }}
                  contentStyle={tooltipStyle}
                  formatter={(val, name) => [formatCompactMoney(Number(val || 0) * 1000), name === "purchase" ? "Purchase" : "Sales"]}
                />
                <Bar dataKey="purchase" stackId="a" name="purchase" fill="#22C55E" barSize={32} />
                <Bar dataKey="sales" stackId="a" name="sales" fill="#93C5FD" barSize={32} />
              </ReBarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
