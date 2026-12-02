import SubscriptionTierCard from "@/components/ui/superAdmin/Subscription/PremiumSubscriptionCard";
import { Zap, Medal, Package } from "lucide-react";
import { formatCurrencyBreakdown } from "@/utils/superAdminFormat";

const icons = [
    { icon: <Zap className="h-6 w-6" />, iconBg: "bg-[#9654FF] text-white", barColor: "bg-[#9654FF]" },
    { icon: <Medal className="h-6 w-6" />, iconBg: "bg-[#2F7BFF] text-white", barColor: "bg-[#2F7BFF]" },
    { icon: <Package className="h-6 w-6" />, iconBg: "bg-[#5F6472] text-white", barColor: "bg-[#5F6472]" },
];

export default function SubscriptionTiersRow({ tiers = [] }) {
    const normalizedTiers = tiers.length
        ? tiers
        : [{ name: "No Plan", subscriptions: 0, price: 0, share: 0, revenueByCurrency: [] }];

    return (
        <div className="mt-6 grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {normalizedTiers.slice(0, 3).map((tier, index) => {
                const style = icons[index % icons.length];
                return (
                    <SubscriptionTierCard
                        key={`${tier.name}-${index}`}
                        icon={style.icon}
                        iconBg={style.iconBg}
                        name={tier.name}
                        subscriptions={Number(tier.subscriptions || 0).toLocaleString()}
                        price={formatCurrencyBreakdown(tier.revenueByCurrency, tier.currency)}
                        period="total revenue"
                        share={Number(tier.share || 0)}
                        barColor={style.barColor}
                    />
                );
            })}
        </div>
    );
}
