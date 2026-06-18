import {
  CreditCard,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import React from "react";
import sum1 from "../../assets/SummaryCard/Icon.svg";
import sum2 from "../../assets/SummaryCard/Icon1.svg";
import sum3 from "../../assets/SummaryCard/Icon2.svg";
import sum4 from "../../assets/SummaryCard/Icon3.svg";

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
    value: "248,389,078",
    trendText: "+48% vs Last Month",
    trend: "up",
    cardBg: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    path: sum4,
  },
  {
    key: "salesReturn",
    icon: Receipt,
    title: "Total Sales Return",
    value: "248,478,145",
    trendText: "-18% vs Last Month",
    trend: "down",
    cardBg: "bg-blue-50",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    path: sum3,
  },
  {
    key: "salesPayment",
    icon: CreditCard,
    title: "Total Sales Payment",
    value: "8,980,097",
    trendText: "+31% vs Last Month",
    trend: "up",
    cardBg: "bg-purple-50",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    path: sum2,
  },
  {
    key: "purchaseReturn",
    icon: ShoppingCart,
    title: "Total Purchase Return",
    value: "78,456,798",
    trendText: "+26% vs Last Month",
    trend: "up",
    cardBg: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    path: sum1,
  },
];

const StatsGrid = ({ stats, onCardClick }) => {
  const mappedStats = defaultStats.map((item) => ({
    ...item,
    value:
      stats && Object.prototype.hasOwnProperty.call(stats, item.key)
        ? formatAmount(stats[item.key])
        : item.value,
  }));

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {mappedStats.map((s) => {
        const Icon = s.icon;
        const up = s.trend === "up";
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
              <img
                src={s.path}
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover [image-rendering:-webkit-optimize-contrast]"
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default StatsGrid;
