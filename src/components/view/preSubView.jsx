import SubscriptionTierCard from "@/components/ui/superAdmin/Subscription/PremiumSubscriptionCard";
import { Zap, Medal, Package } from "lucide-react";

const icons = [
    { icon: <Zap className="h-6 w-6" />, iconBg: "bg-[#9654FF] text-white", barColor: "bg-[#9654FF]" },
    { icon: <Medal className="h-6 w-6" />, iconBg: "bg-[#2F7BFF] text-white", barColor: "bg-[#2F7BFF]" },
    { icon: <Package className="h-6 w-6" />, iconBg: "bg-[#5F6472] text-white", barColor: "bg-[#5F6472]" },
];

const formatCurrency = (value) => `$${Number(value || 0).toLocaleString()}`;

export default function SubscriptionTiersRow({ tiers = [] }) {
    const normalizedTiers = tiers.length
        ? tiers
        : [{ name: "No Plan", subscriptions: 0, price: 0, share: 0 }];

    return (
        <div className="mt-6 w-full grid grid-cols-1 gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
            {normalizedTiers.slice(0, 3).map((tier, index) => {
                const style = icons[index % icons.length];
                return (
                    <SubscriptionTierCard
                        key={`${tier.name}-${index}`}
                        icon={style.icon}
                        iconBg={style.iconBg}
                        name={tier.name}
                        subscriptions={Number(tier.subscriptions || 0).toLocaleString()}
                        price={formatCurrency(tier.price)}
                        period="total"
                        share={Number(tier.share || 0)}
                        barColor={style.barColor}
                    />
                );
            })}
        </div>
    );
}
