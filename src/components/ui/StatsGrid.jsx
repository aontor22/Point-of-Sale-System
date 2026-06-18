import {
  CreditCard,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import React from "react";

const DEFAULT_SERIES = {
  salesBalance: [35, 46, 39, 52, 48, 58, 55, 64, 60, 69, 66, 74],
  salesReturn: [72, 66, 61, 58, 56, 52, 48, 45, 43, 40, 38, 35],
  salesPayment: [42, 48, 45, 52, 50, 60, 58, 66, 63, 70, 68, 76],
  purchaseReturn: [38, 40, 42, 43, 45, 48, 50, 53, 55, 57, 59, 62],
};

const DEFAULT_STATS = [
  {
    key: "salesBalance",
    icon: DollarSign,
    title: "Total Sales Balance",
    value: 0,
    changePercent: 0,
    trend: "up",
    cardBg: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    chartColor: "#22C55E",
  },
  {
    key: "salesReturn",
    icon: Receipt,
    title: "Total Sales Return",
    value: 0,
    changePercent: 0,
    trend: "down",
    cardBg: "bg-blue-50",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    chartColor: "#3B82F6",
  },
  {
    key: "salesPayment",
    icon: CreditCard,
    title: "Total Sales Payment",
    value: 0,
    changePercent: 0,
    trend: "up",
    cardBg: "bg-purple-50",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    chartColor: "#8B5CF6",
  },
  {
    key: "purchaseReturn",
    icon: ShoppingCart,
    title: "Total Purchase Return",
    value: 0,
    changePercent: 0,
    trend: "up",
    cardBg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    chartColor: "#F97316",
  },
];

const formatNumber = (value) => {
  const num = Number(value || 0);

  return num.toLocaleString("en-US", {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
};

const normalizeSeries = (series = [], fallback = []) => {
  const values = Array.isArray(series) && series.length ? series : fallback;
  const numericValues = values.map((value) => Number(value || 0));

  if (numericValues.every((value) => value === 0)) {
    return fallback;
  }

  return numericValues;
};

const buildAreaPath = (values, width = 234, height = 48) => {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;

  const points = values.map((value, index) => {
    const x = values.length === 1 ? 0 : (index / (values.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 2);
    return [x, y];
  });

  const line = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");

  const area = `${line} L${width} ${height} L0 ${height} Z`;

  return { line, area };
};

const MiniAreaChart = ({ color = "#22C55E", series = [] }) => {
  const id = React.useId().replace(/:/g, "");
  const values = normalizeSeries(series, DEFAULT_SERIES.salesBalance);
  const { line, area } = buildAreaPath(values);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 234 48"
      className="h-full w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`paint-${id}`} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor={color} stopOpacity="0.3" />
          <stop offset="1" stopColor={color} stopOpacity="0.05" />
        </linearGradient>
      </defs>

      <path d={area} fill={`url(#paint-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
};

const StatsGrid = ({ items = [], stats = [] }) => {
  const apiStats = items.length ? items : stats;

  const mergedStats = DEFAULT_STATS.map((base) => {
    const found = apiStats.find((item) => item.key === base.key) || {};
    const changePercent = Number(found.changePercent ?? base.changePercent ?? 0);

    return {
      ...base,
      ...found,
      value: found.value ?? base.value,
      changePercent,
      trend: found.trend || (changePercent < 0 ? "down" : "up"),
      series: normalizeSeries(found.series, DEFAULT_SERIES[base.key]),
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {mergedStats.map((s) => {
        const Icon = s.icon || DollarSign;
        const up = s.trend !== "down";
        const pillBg = up ? "bg-emerald-100" : "bg-rose-100";
        const pillText = up ? "text-emerald-700" : "text-rose-700";
        const arrowClr = up ? "text-emerald-600" : "text-rose-600";
        const trendPrefix = up ? "+" : "-";
        const trendValue = Math.abs(Number(s.changePercent || 0)).toFixed(0);

        return (
          <div
            key={s.key}
            className={`${s.cardBg} rounded-2xl border border-slate-200/60 p-6 shadow-md transition-all hover:shadow-lg`}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.iconBg}`}>
                <Icon size={20} className={s.iconColor} />
              </div>

              <div className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 ${pillBg} ${pillText}`}>
                {up ? (
                  <TrendingUp size={14} className={arrowClr} />
                ) : (
                  <TrendingDown size={14} className={arrowClr} />
                )}
                <span className="text-xs font-medium leading-none">
                  {trendPrefix}{trendValue}% vs Last Month
                </span>
              </div>
            </div>

            <p className="mb-2 text-sm font-medium text-slate-600">{s.title}</p>
            <p className="mb-4 text-3xl font-extrabold text-slate-900">{formatNumber(s.value)}</p>

            <div className="mt-2 h-20 overflow-hidden rounded-md">
              <MiniAreaChart color={s.chartColor} series={s.series} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default StatsGrid;
