import {
  CreditCard,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import React from "react";

const formatAmount = (value) => {
  return Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
};

const defaultStats = [
  {
    key: "salesBalance",
    icon: DollarSign,
    title: "Total Sales Balance",
    value: 0,
    trendText: "+48% vs Last Month",
    trend: "up",
    cardBg: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    lineColor: "#22C55E",
    fillFrom: "rgba(34, 197, 94, 0.30)",
    fillTo: "rgba(34, 197, 94, 0.05)",
    profile: [0.32, 0.55, 0.42, 0.68, 0.58, 0.76, 0.69, 0.86, 0.78, 0.95, 0.88, 1],
  },
  {
    key: "salesReturn",
    icon: Receipt,
    title: "Total Sales Return",
    value: 0,
    trendText: "-18% vs Last Month",
    trend: "down",
    cardBg: "bg-blue-50",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    lineColor: "#3B82F6",
    fillFrom: "rgba(59, 130, 246, 0.30)",
    fillTo: "rgba(59, 130, 246, 0.05)",
    profile: [0.88, 0.80, 0.73, 0.68, 0.65, 0.61, 0.56, 0.52, 0.49, 0.45, 0.42, 0.38],
  },
  {
    key: "salesPayment",
    icon: CreditCard,
    title: "Total Sales Payment",
    value: 0,
    trendText: "+31% vs Last Month",
    trend: "up",
    cardBg: "bg-purple-50",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    lineColor: "#8B5CF6",
    fillFrom: "rgba(139, 92, 246, 0.30)",
    fillTo: "rgba(139, 92, 246, 0.05)",
    profile: [0.45, 0.55, 0.50, 0.62, 0.58, 0.72, 0.69, 0.80, 0.76, 0.88, 0.84, 1],
  },
  {
    key: "purchaseReturn",
    icon: ShoppingCart,
    title: "Total Purchase Return",
    value: 0,
    trendText: "+26% vs Last Month",
    trend: "up",
    cardBg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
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

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillFrom} />
          <stop offset="100%" stopColor={fillTo} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
};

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
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {mappedStats.map((s) => {
        const Icon = s.icon;
        const up = s.trend !== "down";
        const pillBg = up ? "bg-emerald-100" : "bg-rose-100";
        const pillText = up ? "text-emerald-700" : "text-rose-700";
        const arrowClr = up ? "text-emerald-600" : "text-rose-600";

        return (
          <button
            type="button"
            key={s.key}
            onClick={() => onCardClick?.(s.key)}
            className={`${s.cardBg} block min-h-[178px] rounded-2xl border border-slate-200/70 p-5 text-left shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500/40`}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.iconBg}`}>
                <Icon size={20} className={s.iconColor} />
              </div>

              <div
                className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 ${pillBg} ${pillText}`}
              >
                {up ? (
                  <TrendingUp size={14} className={arrowClr} />
                ) : (
                  <TrendingDown size={14} className={arrowClr} />
                )}
                <span className="text-xs font-medium leading-none">{s.trendText}</span>
              </div>
            </div>

            <p className="mb-2 text-sm font-medium text-slate-600">{s.title}</p>
            <p className="mb-3 text-3xl font-extrabold text-slate-900">{s.value}</p>

            <div className="relative mt-auto h-16 overflow-hidden rounded-md">
              <MiniAreaChart
                id={s.key}
                color={s.lineColor}
                fillFrom={s.fillFrom}
                fillTo={s.fillTo}
                profile={s.profile}
                series={s.series}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default StatsGrid;
