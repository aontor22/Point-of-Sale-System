import InsightsRow from "../ui/InsightsRow";

const emptyHeatmapData = {
  period: "Weekly",
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours: [
    "12 am",
    "2 am",
    "4 am",
    "6 am",
    "8 am",
    "10 am",
    "12 pm",
    "2 pm",
    "4 pm",
    "6 pm",
    "8 pm",
    "10 pm",
  ],
  dataMap: {},
  maxValue: 0,
  totalOrders: 0,
};

export default function CategoryView({
  data = {},
  categoryPeriod = "weekly",
  orderStatsPeriod = "weekly",
  onCategoryPeriodChange,
  onOrderStatsPeriodChange,
  onTopCustomersViewAll,
}) {
  return (
    <InsightsRow
      catsData={data.topCategories || []}
      categoryTotals={data.categoryTotals}
      heatmapData={data.heatmap || emptyHeatmapData}
      customers={data.topCustomers || []}
      categoryPeriod={categoryPeriod}
      orderStatsPeriod={orderStatsPeriod}
      onCategoryPeriodChange={onCategoryPeriodChange}
      onOrderStatsPeriodChange={onOrderStatsPeriodChange}
      onTopCustomersViewAll={onTopCustomersViewAll}
    />
  );
}
