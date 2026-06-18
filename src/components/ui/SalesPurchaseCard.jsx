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

  return (
    <Card className="h-full rounded-2xl border-slate-200 shadow-sm">
      <CardHeader className="border-b px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-amber-100">
              <ShoppingCart size={15} className="text-amber-600" />
            </span>
            <CardTitle className="text-base text-slate-800">Sales &amp; Purchase</CardTitle>
          </div>

          <Tabs value={range} onValueChange={onRangeChange} className="hidden md:block">
            <TabsList className="h-8 rounded-lg bg-slate-100 p-1">
              {ranges.map((v) => (
                <TabsTrigger
                  key={v}
                  value={v}
                  className="px-3 text-xs data-[state=active]:bg-slate-800 data-[state=active]:text-white"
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
            <div className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 shadow-sm">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                Total Purchase
              </div>
              <div className="text-sm font-semibold text-slate-800">{purchaseTotal}K</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 shadow-sm">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <span className="inline-block h-2 w-2 rounded-full bg-sky-500" />
                Total Sales
              </div>
              <div className="text-sm font-semibold text-slate-800">{salesTotal}K</div>
            </div>
          </div>

          <div className="h-[272px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ReBarChart data={chartData} barCategoryGap={18} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
                <YAxis
                  domain={[0, maxDomain]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  tickFormatter={(v) => `${v}K`}
                />
                <Tooltip
                  cursor={{ fill: "rgba(2, 6, 23, 0.03)" }}
                  contentStyle={{ borderRadius: 12, border: "1px solid #E5E7EB" }}
                  formatter={(val, name) => [`${val}K`, name === "purchase" ? "Purchase" : "Sales"]}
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
