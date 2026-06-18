import InsightsRow from "../ui/InsightsRow";
export default function CategoryView({
  data = {},
  categoryPeriod = "weekly",
  orderStatsPeriod = "weekly",
  onCategoryPeriodChange,
  onOrderStatsPeriodChange,
  onTopCustomersViewAll,
}) {
  const fallbackHeatmapData = {
    period: "Weekly",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    hours: ["2 am", "4 am", "6 am", "8 am", "10 am", "12 pm"],
    dataMap: {
      "0-0": 0.9,
      "1-2": 0.6,
      "2-1": 0.7,
      "2-3": 0.5,
      "4-5": 0.8,
      "6-4": 0.9,
    },
  };

  return (
    <InsightsRow
      catsData={data.topCategories}
      categoryTotals={data.categoryTotals}
      heatmapData={data.heatmap || fallbackHeatmapData}
      customers={data.topCustomers || []}
      categoryPeriod={categoryPeriod}
      orderStatsPeriod={orderStatsPeriod}
      onCategoryPeriodChange={onCategoryPeriodChange}
      onOrderStatsPeriodChange={onOrderStatsPeriodChange}
      onTopCustomersViewAll={onTopCustomersViewAll}
    />
  );
}
