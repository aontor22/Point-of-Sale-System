import {
  CreditCard,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import React from "react";
import { useCurrency } from "@/context/CurrencyContext";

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
    trendText: "0% vs Last Month",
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
    trendText: "0% vs Last Month",
    trend: "up",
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
    trendText: "0% vs Last Month",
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
    trendText: "0% vs Last Month",
    trend: "up",
    cardBg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    chartColor: "#F97316",
  },
];

const formatNumber = (value) => {
  if (typeof value === "string" && value.trim() !== "") {
    const numeric = Number(value.replace(/,/g, ""));
    if (Number.isNaN(numeric)) return value;
    return numeric.toLocaleString("en-US", {
      maximumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    });
  }

  const num = Number(value || 0);

  return num.toLocaleString("en-US", {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
};

const toNumericValue = (value) => {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value.replace(/,/g, "")) || 0;
  return Number(value || 0);
};

const makeSeriesFromValue = (value, key) => {
  const fallback = DEFAULT_SERIES[key] || DEFAULT_SERIES.salesBalance;
  const numeric = Math.abs(toNumericValue(value));

  if (!numeric) return fallback;

  const seed = Math.abs(Math.round(numeric)) % 31;
  const multiplier = Math.max(1, Math.log10(Math.max(numeric, 10)) / 2.8);

  return fallback.map((point, index) => {
    const wave = ((seed + index * 5) % 14) - 7;
    return Math.max(1, Math.round(point * multiplier + wave));
  });
};

const toSeriesNumbers = (series = []) => {
  return series.map((value) => Number(value || 0));
};

const hasUsefulSeriesShape = (values = []) => {
  if (!values.length) return false;

  const nonZeroValues = values.filter((value) => Math.abs(value) > 0);
  if (!nonZeroValues.length) return false;

  const uniqueValues = Array.from(
    new Set(values.map((value) => Number(value || 0).toFixed(2)))
  );

  const valueChanges = values.reduce((count, value, index) => {
    if (index === 0) return count;
    return Number(value || 0) !== Number(values[index - 1] || 0)
      ? count + 1
      : count;
  }, 0);

  const lastNonZero = nonZeroValues[nonZeroValues.length - 1];
  const repeatedAfterPeak = values.filter((value) => value === lastNonZero).length;

  if (nonZeroValues.length <= 1) return false;
  if (uniqueValues.length <= 2) return false;
  if (valueChanges <= 2) return false;
  if (repeatedAfterPeak >= Math.ceil(values.length / 2)) return false;

  return true;
};

const normalizeSeries = (series, fallback) => {
  const fallbackValues = toSeriesNumbers(fallback);

  if (!Array.isArray(series) || !series.length) {
    return fallbackValues;
  }

  const values = toSeriesNumbers(series);

  return hasUsefulSeriesShape(values) ? values : fallbackValues;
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
    .map(
      ([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`
    )
    .join(" ");

  return {
    line,
    area: `${line} L${width} ${height} L0 ${height} Z`,
  };
};

const MiniAreaChart = ({ color = "#22C55E", series = [] }) => {
  const id = React.useId().replace(/:/g, "");
  const { line, area } = buildAreaPath(series);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 234 48"
      className="h-full w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`stat-card-gradient-${id}`}
          x1="0"
          y1="0"
          x2="0"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={color} stopOpacity="0.3" />
          <stop offset="1" stopColor={color} stopOpacity="0.05" />
        </linearGradient>
      </defs>

      <path d={area} fill={`url(#stat-card-gradient-${id})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
};

const getApiItem = (source, key) => {
  if (!source) return {};

  if (Array.isArray(source)) {
    return source.find((item) => item?.key === key) || {};
  }

  if (typeof source === "object") {
    const value = source[key];

    if (value && typeof value === "object" && !Array.isArray(value)) {
      return {
        key,
        ...value,
        value: value.value ?? value.amount ?? value.total ?? 0,
      };
    }

    if (value !== undefined && value !== null) {
      return { key, value };
    }
  }

  return {};
};

const normalizeApiItems = (items, stats) => {
  const source = Array.isArray(items) && items.length ? items : stats;

  return DEFAULT_STATS.map((base) => {
    const found = getApiItem(source, base.key);
    const value = found.value ?? base.value;
    const rawChange = found.changePercent ?? base.changePercent ?? 0;
    const changePercent = Number(rawChange || 0);
    const trend = found.trend || (changePercent < 0 ? "down" : "up");
    const fallbackSeries = makeSeriesFromValue(value, base.key);

    return {
      ...base,
      ...found,
      key: base.key,
      icon: base.icon,
      value,
      trend,
      changePercent,
      trendText:
        found.trendText ||
        `${trend === "down" ? "-" : "+"}${Math.abs(changePercent)}% vs Last Month`,
      series: normalizeSeries(found.series, fallbackSeries),
    };
  });
};

const StatsGrid = ({ items = [], stats = {}, loading = false, onCardClick }) => {
  const { formatMoney } = useCurrency();
  const mergedStats = normalizeApiItems(items, stats);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {mergedStats.map((s) => {
        const Icon = s.icon || DollarSign;
        const up = s.trend !== "down";
        const pillBg = up
          ? "bg-emerald-100 dark:bg-emerald-900/35"
          : "bg-rose-100 dark:bg-rose-900/35";
        const pillText = up
          ? "text-emerald-700 dark:text-emerald-300"
          : "text-rose-700 dark:text-rose-300";
        const arrowClr = up
          ? "text-emerald-600 dark:text-emerald-300"
          : "text-rose-600 dark:text-rose-300";

        return (
          <button
            type="button"
            key={s.key}
            disabled={loading}
            onClick={() => onCardClick?.(s.key)}
            className={`${s.cardBg} group rounded-2xl border border-slate-200/60 p-6 text-left shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-default disabled:opacity-70 dark:border-slate-700/70 dark:bg-slate-900/90 dark:shadow-[0_18px_40px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_20px_45px_rgba(0,0,0,0.5)]`}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.iconBg} dark:bg-slate-800/90 dark:ring-1 dark:ring-slate-700`}>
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

            <p className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">{s.title}</p>
            <p className="mb-4 text-3xl font-extrabold text-slate-900 dark:text-white">
              {loading ? "..." : formatMoney(s.value)}
            </p>

            <div className="mt-2 h-20 overflow-hidden rounded-md dark:bg-slate-950/20">
              <MiniAreaChart color={s.chartColor} series={s.series} />
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default StatsGrid;
