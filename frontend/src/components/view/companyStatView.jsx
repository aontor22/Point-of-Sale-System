import StatCard from "@/components/ui/superStat";
import {
    Building2,
    Ban,
    Clock4,
    CircleCheckBig,
} from "lucide-react";

const formatNumber = (value) => Number(value || 0).toLocaleString();

export default function StatsRow({ summary = {} }) {
    const total = Number(summary.total || 0);
    const active = Number(summary.active || 0);
    const activeRate = summary.activeRate ?? (total ? Math.round((active / total) * 1000) / 10 : 0);

    const statsData = [
        {
            icon: <Building2 className="h-6 w-6" />,
            iconBg: "bg-blue-500 text-white",
            badgeText: `+${formatNumber(summary.newThisMonth)}`,
            badgeTone: "success",
            title: "Total Companies",
            value: formatNumber(total),
            subtitle: "this month",
        },
        {
            icon: <CircleCheckBig className="h-6 w-6" />,
            iconBg: "bg-green-500 text-white",
            badgeText: `${activeRate}%`,
            badgeTone: "success",
            title: "Active Companies",
            value: formatNumber(active),
            subtitle: "of total",
        },
        {
            icon: <Clock4 className="h-6 w-6" />,
            iconBg: "bg-orange-500 text-white",
            badgeText: "",
            badgeTone: "",
            title: "Pending Approval",
            value: formatNumber(summary.pending),
            subtitle: "needs review",
        },
        {
            icon: <Ban className="h-6 w-6" />,
            iconBg: "bg-red-500 text-white",
            badgeText: "",
            badgeTone: "",
            title: "Suspended",
            value: formatNumber(summary.suspended),
            subtitle: "inactive companies",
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
                    showTrendIcon={false}
                />
            ))}
        </div>
    );
}
