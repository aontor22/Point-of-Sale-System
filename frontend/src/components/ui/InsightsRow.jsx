import TopCategories from "./TopCategories";
import OrderStatistics from "./OrderStatistics";
import TopCustomers from "./TopCustomers";

export default function InsightsRow({
  catsData,
  categoryTotals,
  heatmapData,
  customers,
  categoryPeriod,
  orderStatsPeriod,
  onCategoryPeriodChange,
  onOrderStatsPeriodChange,
  onTopCustomersViewAll,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-stretch">
      <TopCategories
        legend={catsData}
        totals={categoryTotals}
        period={categoryPeriod}
        onPeriodChange={onCategoryPeriodChange}
      />
      <OrderStatistics
        {...(heatmapData || {})}
        period={orderStatsPeriod}
        onPeriodChange={onOrderStatsPeriodChange}
      />
      <TopCustomers customers={customers || []} onViewAll={onTopCustomersViewAll} />
    </div>
  );
}
