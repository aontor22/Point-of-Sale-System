import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Calendar, ChevronDown, Loader2 } from "lucide-react";
import { useCurrency } from "@/context/CurrencyContext";
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Line,
} from "recharts";

const EMPTY_DATA = [
  { m: "Jan", v: 0 },
  { m: "Feb", v: 0 },
  { m: "Mar", v: 0 },
  { m: "Apr", v: 0 },
  { m: "May", v: 0 },
  { m: "Jun", v: 0 },
  { m: "Jul", v: 0 },
  { m: "Aug", v: 0 },
  { m: "Sep", v: 0 },
  { m: "Oct", v: 0 },
  { m: "Nov", v: 0 },
  { m: "Dec", v: 0 },
];

export default function SalesAnalyticsCard({
  data = [],
  loading = false,
  year = new Date().getFullYear(),
  onYearChange,
}) {
  const { formatMoney, formatCompactMoney } = useCurrency();
  const currentYear = new Date().getFullYear();
  const yearOptions = [
    currentYear,
    currentYear - 1,
    currentYear - 2,
    currentYear - 3,
  ];

  const chartData = data.length ? data : EMPTY_DATA;
  const maxValue = Math.max(...chartData.map((item) => Number(item.v || 0)), 0);
  const maxDomain =
    maxValue > 0 ? Math.ceil(maxValue / 1000) * 1000 + 5000 : 10000;

  return (
    <Card className="w-full border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-4">
        <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          Sales Analytics
        </CardTitle>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="h-8 gap-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
              <Calendar className="h-4 w-4" />
              {year}
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {yearOptions.map((item) => (
              <DropdownMenuItem
                key={item}
                onClick={() => onYearChange?.(item)}
              >
                {item}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="h-[260px]">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading analytics...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="rgb(37 99 235)"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor="rgb(37 99 235)"
                      stopOpacity={0.04}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid vertical={false} strokeOpacity={0.2} />

                <XAxis
                  dataKey="m"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "rgb(100 116 139)" }}
                />

                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={42}
                  tick={{ fontSize: 12, fill: "rgb(100 116 139)" }}
                  tickFormatter={(n) => formatCompactMoney(n)}
                  domain={[0, maxDomain]}
                />

                <Tooltip
                  cursor={{ strokeOpacity: 0.15 }}
                  formatter={(v) => [formatMoney(v), "Sales"]}
                  labelFormatter={(l) => `Month: ${l}`}
                />

                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="rgb(37 99 235)"
                  strokeWidth={2}
                  fill="url(#salesFill)"
                  activeDot={{ r: 4 }}
                  connectNulls
                />

                <Line
                  type="monotone"
                  dataKey="v"
                  stroke="transparent"
                  dot={{
                    r: 4,
                    strokeWidth: 2,
                    stroke: "rgb(37 99 235)",
                    fill: "rgb(37 99 235)",
                  }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}