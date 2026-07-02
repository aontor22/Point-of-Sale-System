import StatCard from "./StatCard";
import { Building2, ShieldCheck, UsersRound, DollarSign } from "lucide-react";

const formatNumber = (value) => Number(value || 0).toLocaleString();

const formatMoney = (value) => {
  const number = Number(value || 0);
  return number.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
};

const normalizeStat = (value) => {
  if (typeof value === "number" || typeof value === "string") {
    return { value };
  }

  return value || {};
};

export default function StatsRow({ stats = {}, loading = false }) {
  const totalCompanies = normalizeStat(stats.totalCompanies);
  const activeCompanies = normalizeStat(stats.activeCompanies);
  const totalSubscribers = normalizeStat(stats.totalSubscribers);
  const totalEarnings = normalizeStat(stats.totalEarnings);

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      <StatCard
        icon={<Building2 className="h-4 w-4" />}
        iconBg="bg-slate-900 text-white"
        badgeText={loading ? "..." : totalCompanies.badgeText || "+0%"}
        badgeTone={totalCompanies.badgeTone || "success"}
        title={totalCompanies.title || "Total Companies"}
        value={loading ? "..." : formatNumber(totalCompanies.value)}
        spark={{
          values: totalCompanies.spark || [3, 7, 5, 6, 7, 6, 8],
          color: "rgb(59 130 246)",
        }}
      />

      <StatCard
        icon={<ShieldCheck className="h-4 w-4" />}
        iconBg="bg-slate-900 text-white"
        badgeText={loading ? "..." : activeCompanies.badgeText || "+0%"}
        badgeTone={activeCompanies.badgeTone || "success"}
        title={activeCompanies.title || "Active Companies"}
        value={loading ? "..." : formatNumber(activeCompanies.value)}
        spark={{
          values: activeCompanies.spark || [2, 4, 6, 5, 7, 8, 7],
          color: "rgb(234 179 8)",
        }}
      />

      <StatCard
        icon={<UsersRound className="h-4 w-4" />}
        iconBg="bg-slate-900 text-white"
        badgeText={loading ? "..." : totalSubscribers.badgeText || "+0%"}
        badgeTone={totalSubscribers.badgeTone || "success"}
        title={totalSubscribers.title || "Total Subscribers"}
        value={loading ? "..." : formatNumber(totalSubscribers.value)}
        spark={{
          values: totalSubscribers.spark || [3, 3, 4, 6, 6, 7, 6],
          color: "rgb(37 99 235)",
        }}
      />

      <StatCard
        icon={<DollarSign className="h-4 w-4" />}
        iconBg="bg-slate-900 text-white"
        badgeText={loading ? "..." : totalEarnings.badgeText || "+0%"}
        badgeTone={totalEarnings.badgeTone || "success"}
        title={totalEarnings.title || "Total Earnings"}
        value={loading ? "..." : formatMoney(totalEarnings.value)}
        spark={{
          values: totalEarnings.spark || [4, 6, 7, 8, 7, 9, 10],
          color: "rgb(16 185 129)",
        }}
      />
    </div>
  );
}
