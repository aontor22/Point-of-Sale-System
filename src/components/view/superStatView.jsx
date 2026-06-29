import StatCard from "@/components/ui/superStat";
import {
    Building2,
    CreditCard,
    Globe,
    DollarSign,
    Server,
    AlertCircle,
    UserCheck,
    Package,
} from "lucide-react";

const formatNumber = (value) => Number(value || 0).toLocaleString();
const formatCurrency = (value) => `$${Number(value || 0).toLocaleString()}`;

export default function StatsRow({ summary = {} }) {
    const statsData = [
        {
            icon: <Building2 className="h-6 w-6" />,
            iconBg: "bg-blue-500 text-white",
            badgeText: `${formatNumber(summary.activeCompanies)} active`,
            badgeTone: "success",
            title: "Total Companies",
            value: formatNumber(summary.companies),
            subtitle: "from database",
        },
        {
            icon: <CreditCard className="h-6 w-6" />,
            iconBg: "bg-green-500 text-white",
            badgeText: `${formatNumber(summary.subscriptions)} total`,
            badgeTone: "success",
            title: "Active Subscriptions",
            value: formatNumber(summary.subscriptions),
            subtitle: "purchase records",
        },
        {
            icon: <Package className="h-6 w-6" />,
            iconBg: "bg-purple-500 text-white",
            badgeText: "API",
            badgeTone: "success",
            title: "Total Packages",
            value: formatNumber(summary.packages),
            subtitle: "package table",
        },
        {
            icon: <Globe className="h-6 w-6" />,
            iconBg: "bg-orange-500 text-white",
            badgeText: "API",
            badgeTone: "success",
            title: "Registered Domains",
            value: formatNumber(summary.domains),
            subtitle: "domain table",
        },
        {
            icon: <DollarSign className="h-6 w-6" />,
            iconBg: "bg-teal-500 text-white",
            badgeText: formatCurrency(summary.monthlyRevenue),
            badgeTone: "success",
            title: "Total Revenue",
            value: formatCurrency(summary.subscriptionRevenue),
            subtitle: "this month",
        },
        {
            icon: <UserCheck className="h-6 w-6" />,
            iconBg: "bg-pink-500 text-white",
            badgeText: "API",
            badgeTone: "success",
            title: "Active Users",
            value: formatNumber(summary.activeUsers),
            subtitle: "system users",
        },
        {
            icon: <Server className="h-6 w-6" />,
            iconBg: "bg-indigo-500 text-white",
            badgeText: summary.systemUptime || "Operational",
            badgeTone: summary.systemUptime === "Warning" ? "danger" : "success",
            title: "System Uptime",
            value: summary.systemUptime || "Operational",
            subtitle: "live status",
        },
        {
            icon: <AlertCircle className="h-6 w-6" />,
            iconBg: "bg-red-500 text-white",
            badgeText: `${formatNumber(summary.supportTickets)} failed`,
            badgeTone: Number(summary.supportTickets || 0) > 0 ? "danger" : "success",
            title: "Support Tickets",
            value: formatNumber(summary.supportTickets),
            subtitle: "activity alerts",
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {statsData.map((stat, index) => (
                <StatCard
                    key={index}
                    icon={stat.icon}
                    iconBg={stat.iconBg}
                    badgeText={stat.badgeText}
                    badgeTone={stat.badgeTone}
                    title={stat.title}
                    value={stat.value}
                    subtitle={stat.subtitle}
                />
            ))}
        </div>
    );
}
