import TopCategories from "./TopCategories";
import OrderStatistics from "./OrderStatistics";
import TopCustomers from "./TopCustomers";

export default function InsightsRow({
    catsData,
    categoryTotals,
    heatmapData,
    customers,
    onTopCustomersViewAll,
}) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <TopCategories legend={catsData} totals={categoryTotals} />
            <OrderStatistics {...(heatmapData || {})} />
            <TopCustomers customers={customers || []} onViewAll={onTopCustomersViewAll} />
        </div>
    );
}
