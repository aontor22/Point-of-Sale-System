import StatCard from "@/components/ui/superStat";
import {
    CreditCard,
    DollarSign,
    TriangleAlert,
    CircleCheckBig,
} from "lucide-react";
import { formatCurrencyBreakdown, formatSuperAdminCurrency } from "@/utils/superAdminFormat";

const formatNumber = (value) => Number(value || 0).toLocaleString();

export default function StatsRow({ summary = {} }) {
    const total = Number(summary.total || 0);
    const active = Number(summary.active || 0);
    const activeRate = summary.activeRate ?? (total ? Math.round((active / total) * 1000) / 10 : 0);

    const statsData = [
        {
            icon: <CreditCard className="h-6 w-6" />,
            iconBg: "bg-blue-500 text-white",
            badgeText: `${formatNumber(summary.transactionTotal)} payments`,
            badgeTone: "success",
            title: "Current Subscriptions",
            value: formatNumber(total),
            subtitle: "active tenant entitlements",
        },
        {
            icon: <CircleCheckBig className="h-6 w-6" />,
            iconBg: "bg-green-500 text-white",
            badgeText: `${activeRate}%`,
            badgeTone: "success",
            title: "Active Subscriptions",
            value: formatNumber(active),
            subtitle: summary.grace ? `${formatNumber(summary.grace)} in grace period` : "fully active",
        },
        {
            icon: <TriangleAlert className="h-6 w-6" />,
            iconBg: "bg-orange-500 text-white",
            badgeText: "",
            badgeTone: "",
            title: "Expiring Soon",
            value: formatNumber(summary.expiringSoon),
            subtitle: "within 30 days",
        },
        {
            icon: <DollarSign className="h-6 w-6" />,
            iconBg: "bg-teal-500 text-white",
            badgeText: formatCurrencyBreakdown(summary.revenueByCurrency, summary.currency),
            badgeTone: "success",
            title: "Monthly Revenue",
            value: formatSuperAdminCurrency(summary.monthlyRevenue, summary.currency),
            subtitle: `${summary.currency || "USD"} this month`,
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {statsData.map((stat) => (
                <StatCard
                    key={stat.title}
                    icon={stat.icon}
                    iconBg={stat.iconBg}
                    badgeText={stat.badgeText}
                    badgeTone={stat.badgeTone}
                    title={stat.title}
                    value={stat.value}
                    subtitle={stat.subtitle}
                    showTrendIcon={false}
                />
            ))}
        </div>
    );
}
