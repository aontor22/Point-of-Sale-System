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
<<<<<<< HEAD
    changePercent: 0,
=======
    trendText: "+48% vs Last Month",
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    trend: "up",
    cardBg: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
<<<<<<< HEAD
    chartColor: "#22C55E",
=======
    lineColor: "#22C55E",
    fillFrom: "rgba(34, 197, 94, 0.30)",
    fillTo: "rgba(34, 197, 94, 0.05)",
    profile: [0.32, 0.55, 0.42, 0.68, 0.58, 0.76, 0.69, 0.86, 0.78, 0.95, 0.88, 1],
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
  },
  {
    key: "salesReturn",
    icon: Receipt,
    title: "Total Sales Return",
    value: 0,
<<<<<<< HEAD
    changePercent: 0,
=======
    trendText: "-18% vs Last Month",
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    trend: "down",
    cardBg: "bg-blue-50",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
<<<<<<< HEAD
    chartColor: "#3B82F6",
=======
    lineColor: "#3B82F6",
    fillFrom: "rgba(59, 130, 246, 0.30)",
    fillTo: "rgba(59, 130, 246, 0.05)",
    profile: [0.88, 0.80, 0.73, 0.68, 0.65, 0.61, 0.56, 0.52, 0.49, 0.45, 0.42, 0.38],
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
  },
  {
    key: "salesPayment",
    icon: CreditCard,
    title: "Total Sales Payment",
    value: 0,
<<<<<<< HEAD
    changePercent: 0,
=======
    trendText: "+31% vs Last Month",
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    trend: "up",
    cardBg: "bg-purple-50",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
<<<<<<< HEAD
    chartColor: "#8B5CF6",
=======
    lineColor: "#8B5CF6",
    fillFrom: "rgba(139, 92, 246, 0.30)",
    fillTo: "rgba(139, 92, 246, 0.05)",
    profile: [0.45, 0.55, 0.50, 0.62, 0.58, 0.72, 0.69, 0.80, 0.76, 0.88, 0.84, 1],
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
  },
  {
    key: "purchaseReturn",
    icon: ShoppingCart,
    title: "Total Purchase Return",
    value: 0,
<<<<<<< HEAD
    changePercent: 0,
=======
    trendText: "+26% vs Last Month",
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    trend: "up",
    cardBg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
<<<<<<< HEAD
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
=======
    lineColor: "#F97316",
    fillFrom: "rgba(249, 115, 22, 0.30)",
    fillTo: "rgba(249, 115, 22, 0.05)",
    profile: [0.38, 0.42, 0.46, 0.50, 0.55, 0.60, 0.65, 0.71, 0.76, 0.82, 0.88, 0.94],
  },
];

const normalizeSeries = (series, fallbackProfile) => {
  if (!Array.isArray(series) || series.length < 2) return fallbackProfile;

  const values = series.map((item) => Number(item || 0));
  const hasRealValue = values.some((item) => item > 0);
  if (!hasRealValue) return fallbackProfile;

  const min = Math.min(...values);
  const max = Math.max(...values);

  if (max === min) return fallbackProfile;

  return values.map((item) => 0.18 + ((item - min) / (max - min)) * 0.82);
};

const MiniAreaChart = ({ id, color, fillFrom, fillTo, profile, series }) => {
  const width = 234;
  const height = 48;
  const normalized = normalizeSeries(series, profile);
  const step = width / Math.max(normalized.length - 1, 1);

  const points = normalized.map((value, index) => {
    const x = index * step;
    const y = height - value * (height - 4);
    return [x, y];
  });

  const linePath = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const gradientId = `statGradient-${id}`;
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
<<<<<<< HEAD
      viewBox="0 0 234 48"
=======
      viewBox={`0 0 ${width} ${height}`}
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
      className="h-full w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
<<<<<<< HEAD
        <linearGradient id={`paint-${id}`} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor={color} stopOpacity="0.3" />
          <stop offset="1" stopColor={color} stopOpacity="0.05" />
        </linearGradient>
      </defs>

      <path d={area} fill={`url(#paint-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round" />
=======
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillFrom} />
          <stop offset="100%" stopColor={fillTo} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    </svg>
  );
};

<<<<<<< HEAD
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
=======
const getStatValue = (rawValue, fallbackValue) => {
  if (rawValue && typeof rawValue === "object") return rawValue.value ?? fallbackValue;
  return rawValue ?? fallbackValue;
};

const getStatSeries = (rawValue) => {
  if (!rawValue || typeof rawValue !== "object") return null;
  return rawValue.series || rawValue.sparkline || rawValue.trendSeries || null;
};

const getTrendInfo = (rawValue, fallbackTrend, fallbackTrendText) => {
  if (!rawValue || typeof rawValue !== "object") {
    return { trend: fallbackTrend, trendText: fallbackTrendText };
  }

  const trendPercent = rawValue.trendPercent;
  const trend = rawValue.trend || (Number(trendPercent || 0) < 0 ? "down" : "up");
  const trendText =
    rawValue.trendText ||
    (trendPercent !== undefined && trendPercent !== null
      ? `${Number(trendPercent) >= 0 ? "+" : ""}${Number(trendPercent).toFixed(0)}% vs Last Month`
      : fallbackTrendText);

  return { trend, trendText };
};

const StatsGrid = ({ stats, onCardClick }) => {
  const mappedStats = defaultStats.map((item) => {
    const rawValue = stats?.[item.key];
    const value = getStatValue(rawValue, item.value);
    const series = getStatSeries(rawValue);
    const trendInfo = getTrendInfo(rawValue, item.trend, item.trendText);

    return {
      ...item,
      value: formatAmount(value),
      series,
      ...trendInfo,
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
<<<<<<< HEAD
      {mergedStats.map((s) => {
        const Icon = s.icon || DollarSign;
=======
      {mappedStats.map((s) => {
        const Icon = s.icon;
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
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

<<<<<<< HEAD
              <div className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 ${pillBg} ${pillText}`}>
=======
              <div
                className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 ${pillBg} ${pillText}`}
              >
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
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

<<<<<<< HEAD
            <div className="mt-2 h-20 overflow-hidden rounded-md">
              <MiniAreaChart color={s.chartColor} series={s.series} />
=======
            <div className="relative mt-auto h-16 overflow-hidden rounded-md">
              <MiniAreaChart
                id={s.key}
                color={s.lineColor}
                fillFrom={s.fillFrom}
                fillTo={s.fillTo}
                profile={s.profile}
                series={s.series}
              />
>>>>>>> 4fc8b242a6a9fb37c4817e9dfd6e2ad6e0dbcc94
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default StatsGrid;
